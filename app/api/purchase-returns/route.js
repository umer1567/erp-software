import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const PERMISSION_KEY = "purchase_returns";

function positiveId(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function returnNumber() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `PR-${date}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

function errorResponse(error) {
  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { message: "Authentication required." },
      { status: 401 },
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      { message: "You do not have permission to perform this action." },
      { status: 403 },
    );
  }

  if (error.code === "42P01") {
    return NextResponse.json(
      {
        message:
          "Purchase return tables are not created yet. Run the purchase returns SQL script first.",
      },
      { status: 500 },
    );
  }

  console.error("PURCHASE RETURN API ERROR:", error);

  return NextResponse.json(
    { message: error.message || "Internal server error." },
    { status: error.code ? 500 : 400 },
  );
}

async function getAuthorizedUser(action = "view") {
  const user = await getCurrentUser();

  if (!user) throw new Error("UNAUTHORIZED");
  if (!user.companyId) throw new Error("User is not assigned to a company.");

  await requirePermission(user, PERMISSION_KEY, action);

  return user;
}

function isStockItem(itemType) {
  const value = String(itemType || "")
    .trim()
    .toLowerCase();

  return (
    value !== "service" &&
    value !== "non-stock item" &&
    value !== "non stock item" &&
    value !== "non-stock" &&
    value !== "non stock"
  );
}

// Quantity already returned per purchase line.
const RETURNED_QTY_SQL = `
    COALESCE((
        SELECT SUM(pri.return_quantity)
        FROM purchase_return_items pri
        INNER JOIN purchase_returns r
            ON r.purchase_return_id = pri.purchase_return_id
        WHERE pri.purchase_item_id = pi.purchase_item_id
          AND r.company_id = $2
          AND r.status <> 'CANCELLED'
    ), 0)
`;

// ============================================================
// DEDUCT STOCK AND CREATE INVENTORY TRANSACTION
// ============================================================

async function deductStockAndRecordTransaction(
  client,
  {
    productId,
    warehouseId,
    warehouseName,
    quantity,
    unitCost,
    returnNumber,
    returnDate,
    companyId,
    productName,
  },
) {
  const stockResult = await client.query(
    `
    SELECT stock_id, quantity
    FROM stock
    WHERE product_id = $1
      AND warehouse_id = $2
    FOR UPDATE
    `,
    [productId, warehouseId],
  );

  if (!stockResult.rows.length) {
    throw new Error(
      `No stock record exists for "${productName}" in the selected warehouse.`,
    );
  }

  const currentQuantity = Number(stockResult.rows[0].quantity);

  if (currentQuantity < quantity - 1e-9) {
    throw new Error(
      `Insufficient stock for "${productName}". Available: ${currentQuantity}, requested return: ${quantity}.`,
    );
  }

  const updatedStock = await client.query(
    `
    UPDATE stock
    SET
      quantity = quantity - $1,
      updated_at = CURRENT_TIMESTAMP
    WHERE stock_id = $2
    RETURNING quantity
    `,
    [quantity, stockResult.rows[0].stock_id],
  );

  const runningQuantity = Number(updatedStock.rows[0].quantity);
  const issueAmount = round2(quantity * unitCost);

  await client.query(
    `
    INSERT INTO inventory_transactions (
      transaction_date,
      product_id,
      transaction_type,
      transaction_number,
      location,
      issue_quantity,
      issue_rate,
      issue_amount,
      running_quantity,
      company_id
    )
    VALUES (
      COALESCE($1::DATE, CURRENT_DATE),
      $2,
      'PURCHASE RETURN',
      $3,
      $4,
      $5,
      $6,
      $7,
      $8,
      $9
    )
    `,
    [
      returnDate || null,
      productId,
      returnNumber,
      warehouseName,
      quantity,
      unitCost,
      issueAmount,
      runningQuantity,
      companyId,
    ],
  );
}

// ============================================================
// GET
// ============================================================

export async function GET(request) {
  try {
    const user = await getAuthorizedUser("view");
    const db = await getTenantDb(user);
    const { searchParams } = new URL(request.url);
    const purchaseId = positiveId(searchParams.get("id"));

    if (searchParams.get("list") === "1") {
      const history = await db.query(
        `
        SELECT
          r.purchase_return_id,
          r.return_number,
          r.return_date,
          r.is_manual,
          r.return_type,
          r.reference_no,
          r.net_amount,
          r.status,
          s.supplier_name,
          p.purchase_number,
          w.warehouse_name
        FROM purchase_returns r
        LEFT JOIN suppliers s ON s.supplier_id = r.supplier_id
        LEFT JOIN purchases p ON p.purchase_id = r.purchase_id
        LEFT JOIN warehouses w ON w.warehouse_id = r.warehouse_id
        WHERE r.company_id = $1
        ORDER BY r.purchase_return_id DESC
        LIMIT 200
        `,
        [user.companyId],
      );

      return NextResponse.json({ returns: history.rows });
    }

    if (!purchaseId) {
      const result = await db.query(
        `
        SELECT
          p.purchase_id,
          p.purchase_number,
          p.purchase_date,
          p.supplier_id,
          s.supplier_name,
          p.total_amount
        FROM purchases p
        LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id
        WHERE p.company_id = $1
          AND p.document_status = 'APPROVED'
        ORDER BY p.purchase_id DESC
        `,
        [user.companyId],
      );

      return NextResponse.json({ invoices: result.rows });
    }

    const invoiceResult = await db.query(
      `
      SELECT
        p.purchase_id,
        p.purchase_number,
        p.purchase_date,
        p.supplier_id,
        s.supplier_name,
        p.warehouse_id,
        w.warehouse_name,
        p.subtotal,
        p.discount,
        p.tax,
        p.total_amount,
        p.document_status
      FROM purchases p
      LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id
      LEFT JOIN warehouses w ON w.warehouse_id = p.warehouse_id
      WHERE p.purchase_id = $1
        AND p.company_id = $2
      `,
      [purchaseId, user.companyId],
    );

    if (!invoiceResult.rows.length) {
      return NextResponse.json(
        { message: "Purchase Invoice not found." },
        { status: 404 },
      );
    }

    if (invoiceResult.rows[0].document_status !== "APPROVED") {
      return NextResponse.json(
        { message: "Only approved purchase invoices can be returned." },
        { status: 400 },
      );
    }

    const itemsResult = await db.query(
      `
      SELECT
        pi.purchase_item_id,
        pi.product_id,
        COALESCE(NULLIF(pi.item_description, ''), pr.product_name) AS product_name,
        pr.sku,
        pi.uom,
        pi.quantity,
        pi.unit_cost,
        pi.discount,
        pi.tax,
        pi.line_total,
        ${RETURNED_QTY_SQL} AS returned_quantity
      FROM purchase_items pi
      LEFT JOIN products pr ON pr.product_id = pi.product_id
      WHERE pi.purchase_id = $1
      ORDER BY pi.purchase_item_id
      `,
      [purchaseId, user.companyId],
    );

    return NextResponse.json({
      invoice: invoiceResult.rows[0],
      items: itemsResult.rows,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

// ============================================================
// MANUAL RETURN
// ============================================================

async function saveManualReturn(user, body) {
  const supplierId = positiveId(body.supplierId);
  const warehouseId = positiveId(body.warehouseId);
  const returnType = String(body.returnType || "CREDIT").toUpperCase();

  if (!supplierId) throw new Error("Select a vendor.");
  if (!warehouseId) throw new Error("Select a location.");

  if (!["CASH", "CREDIT"].includes(returnType)) {
    throw new Error("Invalid return type.");
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    throw new Error("Add at least one item line.");
  }

  let gross = 0;
  let discount = 0;
  let tax = 0;
  let net = 0;

  const lines = [];

  for (const row of body.items) {
    const productId = positiveId(row.productId);
    const quantity = Number(row.quantity);
    const unitCost = Number(row.unitCost);
    const discountPct = Number(row.discountPct || 0);
    const taxPct = Number(row.taxPct || 0);

    if (!productId) throw new Error("Select an item on every line.");

    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error("Quantity must be greater than zero.");
    }

    if (!Number.isFinite(unitCost) || unitCost < 0) {
      throw new Error("Invalid unit price.");
    }

    if (!Number.isFinite(discountPct) || discountPct < 0 || discountPct > 100) {
      throw new Error("Discount % must be between 0 and 100.");
    }

    if (!Number.isFinite(taxPct) || taxPct < 0 || taxPct > 100) {
      throw new Error("Tax % must be between 0 and 100.");
    }

    const lineGross = round2(quantity * unitCost);
    const lineDiscount = round2((lineGross * discountPct) / 100);
    const taxable = lineGross - lineDiscount;
    const lineTax = round2((taxable * taxPct) / 100);
    const lineNet = round2(taxable + lineTax);

    gross += lineGross;
    discount += lineDiscount;
    tax += lineTax;
    net += lineNet;

    lines.push({
      productId,
      description: row.description
        ? String(row.description).slice(0, 500)
        : null,
      uom: row.uom ? String(row.uom).slice(0, 50) : null,
      quantity,
      unitCost,
      discount: lineDiscount,
      tax: lineTax,
      lineNet,
    });
  }

  if (net <= 0) {
    throw new Error("Return total must be greater than zero.");
  }

  const db = await getTenantDb(user);
  const client = await db.connect();

  try {
    await client.query("BEGIN");

    const supplier = await client.query(
      "SELECT supplier_id FROM suppliers WHERE supplier_id = $1",
      [supplierId],
    );

    if (!supplier.rows.length) {
      throw new Error("Vendor not found.");
    }

    const warehouse = await client.query(
      `
      SELECT warehouse_id, warehouse_name
      FROM warehouses
      WHERE warehouse_id = $1
      `,
      [warehouseId],
    );

    if (!warehouse.rows.length) {
      throw new Error("Location not found.");
    }

    const productIds = [...new Set(lines.map((line) => line.productId))];

    const products = await client.query(
      `
      SELECT product_id, product_name, item_type
      FROM products
      WHERE product_id = ANY($1::int[])
      `,
      [productIds],
    );

    if (products.rows.length !== productIds.length) {
      throw new Error("One or more items were not found.");
    }

    const productMap = new Map(
      products.rows.map((product) => [Number(product.product_id), product]),
    );

    const header = await client.query(
      `
      INSERT INTO purchase_returns (
        company_id,
        return_number,
        purchase_id,
        supplier_id,
        return_date,
        gross_amount,
        discount_amount,
        tax_amount,
        net_amount,
        notes,
        warehouse_id,
        return_type,
        reference_no,
        is_manual
      )
      VALUES (
        $1, $2, NULL, $3,
        COALESCE($4::DATE, CURRENT_DATE),
        $5, $6, $7, $8, $9, $10, $11, $12, TRUE
      )
      RETURNING *
      `,
      [
        user.companyId,
        returnNumber(),
        supplierId,
        body.returnDate || null,
        round2(gross),
        round2(discount),
        round2(tax),
        round2(net),
        body.notes || null,
        warehouseId,
        returnType,
        body.referenceNo ? String(body.referenceNo).slice(0, 100) : null,
      ],
    );

    const savedReturn = header.rows[0];

    for (const line of lines) {
      await client.query(
        `
        INSERT INTO purchase_return_items (
          purchase_return_id,
          purchase_item_id,
          product_id,
          return_quantity,
          unit_cost,
          discount,
          tax,
          line_total,
          item_description,
          uom
        )
        VALUES ($1, NULL, $2, $3, $4, $5, $6, $7, $8, $9)
        `,
        [
          savedReturn.purchase_return_id,
          line.productId,
          line.quantity,
          line.unitCost,
          line.discount,
          line.tax,
          line.lineNet,
          line.description,
          line.uom,
        ],
      );

      const product = productMap.get(line.productId);

      if (isStockItem(product.item_type)) {
        await deductStockAndRecordTransaction(client, {
          productId: line.productId,
          warehouseId,
          warehouseName: warehouse.rows[0].warehouse_name,
          quantity: line.quantity,
          unitCost: line.unitCost,
          returnNumber: savedReturn.return_number,
          returnDate: savedReturn.return_date,
          companyId: user.companyId,
          productName: product.product_name,
        });
      }
    }

    await client.query("COMMIT");

    return NextResponse.json(
      {
        message: "Manual purchase return saved and stock updated successfully.",
        purchaseReturn: savedReturn,
      },
      { status: 201 },
    );
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// ============================================================
// POST - SAVE INVOICE-BASED OR MANUAL PURCHASE RETURN
// ============================================================

export async function POST(request) {
  let client;

  try {
    const user = await getAuthorizedUser("create");
    const body = await request.json();

    if (body.manual === true) {
      return await saveManualReturn(user, body);
    }

    const purchaseId = positiveId(body.purchaseId);

    if (!purchaseId) {
      throw new Error("Select a purchase no.");
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      throw new Error("Enter a return quantity for at least one product.");
    }

    const requested = new Map();

    for (const row of body.items) {
      const itemId = positiveId(row.purchaseItemId);
      const quantity = Number(row.returnQuantity);

      if (!itemId || !Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Invalid return line.");
      }

      requested.set(itemId, (requested.get(itemId) || 0) + quantity);
    }

    const db = await getTenantDb(user);
    client = await db.connect();

    await client.query("BEGIN");

    const invoice = await client.query(
      `
      SELECT
        p.purchase_id,
        p.supplier_id,
        p.document_status,
        p.warehouse_id,
        w.warehouse_name
      FROM purchases p
      INNER JOIN warehouses w
        ON w.warehouse_id = p.warehouse_id
      WHERE p.purchase_id = $1
        AND p.company_id = $2
      FOR UPDATE OF p
      `,
      [purchaseId, user.companyId],
    );

    if (!invoice.rows.length) {
      throw new Error("Purchase Invoice not found.");
    }

    const purchase = invoice.rows[0];

    if (purchase.document_status !== "APPROVED") {
      throw new Error("Only approved purchase invoices can be returned.");
    }

    const lines = await client.query(
      `
      SELECT
        pi.purchase_item_id,
        pi.product_id,
        pi.quantity,
        pi.unit_cost,
        pi.discount,
        pi.tax,
        COALESCE(NULLIF(pi.item_description, ''), pr.product_name) AS product_name,
        pr.item_type,
        ${RETURNED_QTY_SQL} AS returned_quantity
      FROM purchase_items pi
      LEFT JOIN products pr ON pr.product_id = pi.product_id
      WHERE pi.purchase_id = $1
      `,
      [purchaseId, user.companyId],
    );

    const byId = new Map(
      lines.rows.map((line) => [Number(line.purchase_item_id), line]),
    );

    let gross = 0;
    let discount = 0;
    let tax = 0;
    let net = 0;

    const toInsert = [];

    for (const [itemId, quantity] of requested) {
      const line = byId.get(itemId);

      if (!line) {
        throw new Error(
          "A return line does not belong to this purchase invoice.",
        );
      }

      const bought = Number(line.quantity);
      const returned = Number(line.returned_quantity);
      const available = bought - returned;

      if (quantity > available + 1e-9) {
        throw new Error(
          `Return quantity for "${line.product_name}" cannot exceed ${available} (bought ${bought}, already returned ${returned}).`,
        );
      }

      const ratio = quantity / bought;
      const lineGross = round2(quantity * Number(line.unit_cost));
      const lineDiscount = round2(Number(line.discount) * ratio);
      const lineTax = round2(Number(line.tax) * ratio);
      const lineNet = round2(lineGross - lineDiscount + lineTax);

      gross += lineGross;
      discount += lineDiscount;
      tax += lineTax;
      net += lineNet;

      toInsert.push({
        itemId,
        productId: line.product_id,
        productName: line.product_name,
        itemType: line.item_type,
        quantity,
        unitCost: Number(line.unit_cost),
        discount: lineDiscount,
        tax: lineTax,
        lineNet,
      });
    }

    if (net <= 0) {
      throw new Error("Return total must be greater than zero.");
    }

    const header = await client.query(
      `
      INSERT INTO purchase_returns (
        company_id,
        return_number,
        purchase_id,
        supplier_id,
        return_date,
        gross_amount,
        discount_amount,
        tax_amount,
        net_amount,
        notes
      )
      VALUES (
        $1, $2, $3, $4,
        COALESCE($5::DATE, CURRENT_DATE),
        $6, $7, $8, $9, $10
      )
      RETURNING *
      `,
      [
        user.companyId,
        returnNumber(),
        purchaseId,
        purchase.supplier_id,
        body.returnDate || null,
        round2(gross),
        round2(discount),
        round2(tax),
        round2(net),
        body.notes || null,
      ],
    );

    const savedReturn = header.rows[0];

    for (const line of toInsert) {
      await client.query(
        `
        INSERT INTO purchase_return_items (
          purchase_return_id,
          purchase_item_id,
          product_id,
          return_quantity,
          unit_cost,
          discount,
          tax,
          line_total
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `,
        [
          savedReturn.purchase_return_id,
          line.itemId,
          line.productId,
          line.quantity,
          line.unitCost,
          line.discount,
          line.tax,
          line.lineNet,
        ],
      );

      if (isStockItem(line.itemType)) {
        await deductStockAndRecordTransaction(client, {
          productId: line.productId,
          warehouseId: purchase.warehouse_id,
          warehouseName: purchase.warehouse_name,
          quantity: line.quantity,
          unitCost: line.unitCost,
          returnNumber: savedReturn.return_number,
          returnDate: savedReturn.return_date,
          companyId: user.companyId,
          productName: line.productName,
        });
      }
    }

    await client.query("COMMIT");

    return NextResponse.json(
      {
        message: "Purchase return saved and stock updated successfully.",
        purchaseReturn: savedReturn,
      },
      { status: 201 },
    );
  } catch (error) {
    await client?.query("ROLLBACK").catch(() => {});
    return errorResponse(error);
  } finally {
    client?.release();
  }
}
