import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";
import { archiveAndSoftDelete } from "@/lib/recycle-bin";

export const runtime = "nodejs";

function normalizeBarcode(value) {
  return value == null ? "" : String(value).trim();
}

/* =========================================================
   PRODUCT USAGE CHECK (used before a product is deleted)

   A product counts as "in use" when it appears on any existing
   transaction line. Lines that belong to a header that is already
   in the Recycle Bin (deleted_at IS NOT NULL) are ignored, so a
   product is not locked by a record that has been deleted.

   Sub-products of the product are checked as well.
========================================================= */

const IN_USE_MESSAGE =
  "This item cannot be deleted because it is being used in existing transactions. Please resolve the related records first.";

// Sub-products that belong to the product being deleted ($1 = product id)
const SUB_PRODUCTS =
  "SELECT sub_product_id FROM sub_products WHERE product_id = $1";

// Line tables whose header can be soft-deleted:
// [line table, line key column, header table, header key column, product columns]
const LINES_WITH_SOFT_DELETE_HEADER = [
  [
    "sales_quotation_items",
    "quotation_id",
    "sales_quotations",
    "quotation_id",
    ["product_id"],
  ],
  ["sales_order_items", "order_id", "sales_orders", "order_id", ["product_id"]],
  [
    "delivery_challan_items",
    "delivery_challan_id",
    "delivery_challans",
    "delivery_challan_id",
    ["product_id"],
  ],
  [
    "sales_return_items",
    "return_id",
    "sales_returns",
    "return_id",
    ["product_id", "sub_product_id"],
  ],
  [
    "purchase_requisition_items",
    "requisition_id",
    "purchase_requisitions",
    "requisition_id",
    ["product_id"],
  ],
  [
    "purchase_quotation_items",
    "purchase_quotation_id",
    "purchase_quotations",
    "purchase_quotation_id",
    ["product_id"],
  ],
  [
    "purchase_order_items",
    "purchase_order_id",
    "purchase_orders",
    "purchase_order_id",
    ["product_id"],
  ],
  [
    "pending_item_receipt_items",
    "pending_item_receipt_id",
    "pending_item_receipts",
    "pending_item_receipt_id",
    ["product_id"],
  ],
  [
    "item_receipt_items",
    "item_receipt_id",
    "item_receipts",
    "item_receipt_id",
    ["product_id"],
  ],
];

// Tables that cannot be soft-deleted, so any row counts:
// [table, product columns]
const ALWAYS_COUNTED_TABLES = [
  ["sales_invoice_items", ["product_id", "sub_product_id"]],
  ["purchase_items", ["product_id"]],
  ["purchase_return_items", ["product_id"]],
  ["procurement_requisition_items", ["product_id"]],
  ["rfq_items", ["product_id"]],
  ["stock_adjustment_items", ["product_id"]],
  ["stock_adjustments", ["product_id"]],
  ["inventory_transactions", ["product_id", "sub_product_id"]],
  ["assembly_build_components", ["product_id", "sub_product_id"]],
  ["assembly_build_byproducts", ["product_id", "sub_product_id"]],
  ["assembly_unbuild_components", ["product_id", "sub_product_id"]],
  ["bom_revision_components", ["product_id", "sub_product_id"]],
  ["assembly_builds", ["assembly_product_id", "assembly_sub_product_id"]],
  ["assembly_unbuilds", ["assembly_product_id", "assembly_sub_product_id"]],
  ["bill_of_materials", ["assembly_product_id", "assembly_sub_product_id"]],
];

function productCondition(columns, alias = "i") {
  return columns
    .map((column) =>
      column.includes("sub_product")
        ? `${alias}.${column} IN (${SUB_PRODUCTS})`
        : `${alias}.${column} = $1`,
    )
    .join(" OR ");
}

// Table and column names above are fixed constants, never user input.
const PRODUCT_IN_USE_SQL = `
  SELECT (
    ${[
      ...LINES_WITH_SOFT_DELETE_HEADER.map(
        ([line, lineKey, header, headerKey, columns]) => `
    EXISTS (
      SELECT 1 FROM ${line} i
      JOIN ${header} h
        ON h.${headerKey} = i.${lineKey}
       AND h.deleted_at IS NULL
      WHERE ${productCondition(columns)}
    )`,
      ),
      ...ALWAYS_COUNTED_TABLES.map(
        ([table, columns]) => `
    EXISTS (
      SELECT 1 FROM ${table} i
      WHERE ${productCondition(columns)}
    )`,
      ),
      `
    EXISTS (
      SELECT 1 FROM stock s
      WHERE s.product_id = $1
        AND s.quantity <> 0
    )`,
      `
    EXISTS (
      SELECT 1 FROM sub_product_stock ss
      WHERE (${productCondition(["product_id", "sub_product_id"], "ss")})
        AND ss.quantity <> 0
    )`,
    ].join("\n    OR ")}
  ) AS in_use
`;

async function isProductInUse(db, productId) {
  const result = await db.query(PRODUCT_IN_USE_SQL, [productId]);
  return result.rows[0]?.in_use === true;
}

export async function PUT(request, { params }) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;

    const { id } = await params;
    const productId = Number(id);

    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID." },
        { status: 400 },
      );
    }

    const body = await request.json();

    const {
      sku,
      barcode,
      productName,
      description,
      category,
      unit,
      itemType,
      brandName,
      model,
      itemColor,
      itemSize,
      itemDesign,
      salesUnit,
      salePrice,
      salesDescription,
      salesAccount,
      receivableAccount,
      image,
      bannerSequence,
      purchaseUnit,
      costPrice,
      purchaseDescription,
      purchaseAccount,
      inventoryAccount,
      cogsAccount,
      minimumStock,
      isActive,
    } = body;

    if (
      typeof sku !== "string" ||
      !sku.trim() ||
      typeof productName !== "string" ||
      !productName.trim()
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "SKU and product name are required.",
        },
        { status: 400 },
      );
    }

    const result = await db.query(
      `
      UPDATE products SET
        sku = $1,
        barcode = $2,
        product_name = $3,
        description = $4,
        category = $5,
        unit = $6,
        item_type = $7,
        brand_name = $8,
        model = $9,
        item_color = $10,
        item_size = $11,
        item_design = $12,
        sales_unit = $13,
        sale_price = $14,
        sales_description = $15,
        sales_account_id = $16,
        receivable_account_id = $17,
        image = $18,
        banner_sequence = $19,
        purchase_unit = $20,
        cost_price = $21,
        purchase_description = $22,
        purchase_account_id = $23,
        inventory_account_id = $24,
        cogs_account_id = $25,
        minimum_stock = $26,
        is_active = $27,
        updated_at = CURRENT_TIMESTAMP
      WHERE product_id = $28
      AND deleted_at IS NULL
      RETURNING *
      `,
      [
        sku.trim(),
        normalizeBarcode(barcode) || null,
        productName.trim(),
        description || null,
        category || null,
        unit || "PCS",
        itemType || "Stock Item",
        brandName || null,
        model || null,
        itemColor || null,
        itemSize || null,
        itemDesign || null,
        salesUnit || unit || "PCS",
        Number(salePrice) || 0,
        salesDescription || null,
        salesAccount ? Number(salesAccount) : null,
        receivableAccount ? Number(receivableAccount) : null,
        image || null,
        Math.max(0, parseInt(bannerSequence, 10) || 0),
        purchaseUnit || unit || "PCS",
        Number(costPrice) || 0,
        purchaseDescription || null,
        purchaseAccount ? Number(purchaseAccount) : null,
        inventoryAccount ? Number(inventoryAccount) : null,
        cogsAccount ? Number(cogsAccount) : null,
        Number(minimumStock) || 0,
        isActive !== false,
        productId,
      ],
    );

    if (result.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Product not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Product updated successfully.",
      product: {
        ...result.rows[0],
        barcode: normalizeBarcode(result.rows[0].barcode),
      },
    });
  } catch (error) {
    console.error("PRODUCT UPDATE ERROR:", error);

    if (error.code === "23505") {
      return NextResponse.json(
        {
          success: false,
          message: "This SKU or barcode already exists.",
        },
        { status: 409 },
      );
    }

    if (error.code === "23503") {
      return NextResponse.json(
        {
          success: false,
          message: "Select valid accounting accounts.",
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update product.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request, { params }) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();

    const { id } = await params;
    const productId = Number(id);

    if (!Number.isInteger(productId) || productId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid product ID." },
        { status: 400 },
      );
    }

    // Block deletion when the product is used in an existing transaction.
    // If the check itself fails, nothing is deleted.
    let inUse;

    try {
      inUse = await isProductInUse(tenant.db, productId);
    } catch (checkError) {
      console.error("PRODUCT USAGE CHECK ERROR:", checkError);

      return NextResponse.json(
        {
          success: false,
          message:
            "Could not verify whether this item is in use, so it was not deleted. Please try again.",
        },
        { status: 500 },
      );
    }

    if (inUse) {
      return NextResponse.json(
        { success: false, message: IN_USE_MESSAGE },
        { status: 409 },
      );
    }

    const result = await archiveAndSoftDelete(tenant, {
      moduleKey: "products",
      recordId: id,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, message: result.message },
        { status: result.status },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Product moved to Recycle Bin successfully.",
      recycleBinId: result.archiveId,
      product: result.record,
    });
  } catch (error) {
    console.error("PRODUCT DELETE ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to archive product." },
      { status: 500 },
    );
  }
}
