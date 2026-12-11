
import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

class UserError extends Error {}

// ---------------------------------------------------------------
// GET /api/stock-transfers/:id
// One transfer with its lines, for the Edit page.
// "available" for each line = current stock in the source warehouse
// + the quantity this same transfer already took out of it
// (that quantity is put back first when the edit is saved).
// ---------------------------------------------------------------
export async function GET(request, { params }) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;

    const { id } = await params;
    const transferId = Number(id);
    if (!transferId) {
      return NextResponse.json(
        { success: false, message: "Invalid transfer id." },
        { status: 400 }
      );
    }

    const hdr = await db.query(
      `SELECT t.transfer_id,
              t.reference_number,
              to_char(t.transfer_date, 'YYYY-MM-DD') AS transfer_date,
              t.status,
              t.from_warehouse_id,
              fw.warehouse_name AS source_warehouse
         FROM stock_transfers t
         JOIN warehouses fw ON fw.warehouse_id = t.from_warehouse_id
        WHERE t.transfer_id = $1`,
      [transferId]
    );
    if (!hdr.rows.length) {
      return NextResponse.json(
        { success: false, message: "Stock transfer not found." },
        { status: 404 }
      );
    }
    const header = hdr.rows[0];

    const items = await db.query(
      `SELECT i.product_id,
              p.product_name,
              i.to_warehouse_id,
              dw.warehouse_name AS to_warehouse_name,
              i.quantity,
              i.packing,
              i.boxes,
              COALESCE((SELECT SUM(s.quantity)
                          FROM stock s
                         WHERE s.product_id = i.product_id
                           AND s.warehouse_id = $2), 0)
              + COALESCE((SELECT SUM(i2.quantity)
                            FROM stock_transfer_items i2
                           WHERE i2.transfer_id = i.transfer_id
                             AND i2.product_id = i.product_id), 0) AS available
         FROM stock_transfer_items i
         JOIN products p    ON p.product_id = i.product_id
         JOIN warehouses dw ON dw.warehouse_id = i.to_warehouse_id
        WHERE i.transfer_id = $1
        ORDER BY i.product_id, i.to_warehouse_id`,
      [transferId, header.from_warehouse_id]
    );

    return NextResponse.json({
      success: true,
      transfer: header,
      lines: items.rows,
    });
  } catch (error) {
    console.error("STOCK TRANSFER GET ONE ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load the stock transfer." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------
// PUT /api/stock-transfers/:id
// Edit = reverse the old posting, then post the new one.
// Old ledger rows are never changed or deleted. Everything runs
// in one transaction, so a failure leaves nothing half-done.
// ---------------------------------------------------------------
export async function PUT(request, { params }) {
  const tenant = await getTenantContext();
  if (!tenant) return unauthorizedResponse();
  const { db } = tenant;

  const { id } = await params;
  const transferId = Number(id);
  if (!transferId) {
    return NextResponse.json(
      { success: false, message: "Invalid transfer id." },
      { status: 400 }
    );
  }

  const client = await db.connect();

  try {
    const body = await request.json();
    const reference = String(body.reference_number || "").trim();
    const fromId = Number(body.from_warehouse_id);
    const transferDate = String(body.transfer_date || "");
    const lines = Array.isArray(body.lines) ? body.lines : [];

    if (!reference) throw new UserError("Reference No is required.");
    if (!fromId) throw new UserError("Source warehouse is required.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(transferDate))
      throw new UserError("Transfer date is invalid.");
    if (!lines.length) throw new UserError("At least one line is required.");

    for (const l of lines) {
      if (!Number(l.product_id)) throw new UserError("Every line needs a product.");
      if (!Number(l.to_warehouse_id))
        throw new UserError("Every line needs a destination warehouse.");
      if (Number(l.to_warehouse_id) === fromId)
        throw new UserError("Destination must differ from the source warehouse.");
                 if (!Number.isInteger(Number(l.quantity)) || Number(l.quantity) <= 0)
        throw new UserError("Quantity must be a whole number greater than zero.");
    }

    const sorted = [...lines].sort(
      (a, b) =>
        Number(a.product_id) - Number(b.product_id) ||
        Number(a.to_warehouse_id) - Number(b.to_warehouse_id)
    );

    await client.query("BEGIN");

    // 1. lock the header; only posted transfers can be edited
    const hdr = await client.query(
      `SELECT transfer_id, reference_number, from_warehouse_id, status
         FROM stock_transfers
        WHERE transfer_id = $1
        FOR UPDATE`,
      [transferId]
    );
    if (!hdr.rows.length) throw new UserError("Stock transfer not found.");

    const header = hdr.rows[0];
    if (header.status !== "posted") {
      throw new UserError(
        `This transfer is ${header.status}. Only posted transfers can be edited.`
      );
    }
    const oldRef = header.reference_number;
    const oldFromId = Number(header.from_warehouse_id);

    // 2. the old lines
    const oldResult = await client.query(
      `SELECT product_id, to_warehouse_id, quantity
         FROM stock_transfer_items
        WHERE transfer_id = $1
        ORDER BY product_id, to_warehouse_id`,
      [transferId]
    );
    const oldItems = oldResult.rows;

    // 3. warehouse names (old and new)
    const whIds = [
      ...new Set([
        oldFromId,
        fromId,
        ...oldItems.map((i) => Number(i.to_warehouse_id)),
        ...sorted.map((l) => Number(l.to_warehouse_id)),
      ]),
    ];
    const whResult = await client.query(
      `SELECT warehouse_id, warehouse_name FROM warehouses
        WHERE warehouse_id = ANY($1::int[])`,
      [whIds]
    );
    const whName = new Map(
      whResult.rows.map((w) => [Number(w.warehouse_id), w.warehouse_name])
    );
    for (const wid of whIds) {
      if (!whName.has(wid)) throw new UserError(`Warehouse ${wid} does not exist.`);
    }

    // helper: one ledger row. date = null means today.
    const writeLedger = async ({
      productId, type, number, date, location, uom, memo, direction, qty, rate,
    }) => {
      const running = await client.query(
        `SELECT COALESCE(SUM(COALESCE(receive_quantity,0) - COALESCE(issue_quantity,0)), 0) AS q
           FROM inventory_transactions
          WHERE product_id = $1 AND location = $2`,
        [productId, location]
      );
      const oldQty = Number(running.rows[0].q) || 0;
      const newQty = direction === "IN" ? oldQty + qty : oldQty - qty;
      const amount = qty * rate;

      await client.query(
        `INSERT INTO inventory_transactions (
           product_id, transaction_date, transaction_type, transaction_number,
           location, uom, memo,
           transaction_rate, old_rate, actual_rate, new_rate,
           receive_quantity, receive_rate, receive_amount,
           issue_quantity, issue_rate, issue_amount,
           running_quantity
         ) VALUES (
           $1, COALESCE($2::DATE, CURRENT_DATE), $3, $4,
           $5, $6, $7,
           $8, $8, $8, $8,
           $9, $10, $11,
           $12, $13, $14,
           $15
         )`,
        [
          productId, date, type, number,
          location, uom, memo,
          rate,
          direction === "IN" ? qty : 0,
          direction === "IN" ? rate : 0,
          direction === "IN" ? amount : 0,
          direction === "OUT" ? qty : 0,
          direction === "OUT" ? rate : 0,
          direction === "OUT" ? amount : 0,
          newQty,
        ]
      );
    };

    // 4. REVERSE the old posting
    for (const it of oldItems) {
      const productId = Number(it.product_id);
      const toId = Number(it.to_warehouse_id);
      const qty = Number(it.quantity);
      const fromName = whName.get(oldFromId);
      const toName = whName.get(toId);

      const prod = await client.query(
        `SELECT product_name, unit FROM products WHERE product_id = $1`,
        [productId]
      );
      const productName = prod.rows[0]?.product_name || `Product ${productId}`;
      const unit = prod.rows[0]?.unit || null;

      const src = await client.query(
        `SELECT stock_id FROM stock
          WHERE product_id = $1 AND warehouse_id = $2
          FOR UPDATE`,
        [productId, oldFromId]
      );
      const dst = await client.query(
        `SELECT stock_id, quantity FROM stock
          WHERE product_id = $1 AND warehouse_id = $2
          FOR UPDATE`,
        [productId, toId]
      );

      // negative-stock check on the old destination
      const haveAtDest = dst.rows[0] ? Number(dst.rows[0].quantity) : 0;
      if (haveAtDest < qty) {
        throw new UserError(
          `Cannot edit: "${productName}" has only ${haveAtDest} left in ${toName}, but ${qty} must be taken back first. Some of it was already used.`
        );
      }

      // same rate the original transfer used
      const rateRes = await client.query(
        `SELECT COALESCE(transaction_rate, 0) AS rate
           FROM inventory_transactions
          WHERE transaction_number = $1
            AND transaction_type = 'STOCK TRANSFER OUT'
            AND product_id = $2
            AND location = $3
          ORDER BY inventory_transaction_id DESC
          LIMIT 1`,
        [oldRef, productId, fromName]
      );
      const rate = Number(rateRes.rows[0]?.rate) || 0;

      await client.query(
        `UPDATE stock SET quantity = quantity - $1, updated_at = CURRENT_TIMESTAMP
          WHERE stock_id = $2`,
        [qty, dst.rows[0].stock_id]
      );

      if (src.rows.length) {
        await client.query(
          `UPDATE stock SET quantity = quantity + $1, updated_at = CURRENT_TIMESTAMP
            WHERE stock_id = $2`,
          [qty, src.rows[0].stock_id]
        );
      } else {
        await client.query(
          `INSERT INTO stock (product_id, warehouse_id, quantity, updated_at)
           VALUES ($1, $2, $3, CURRENT_TIMESTAMP)`,
          [productId, oldFromId, qty]
        );
      }

      const memo = `Reversed for edit of transfer ${oldRef}`;
      await writeLedger({
        productId, type: "STOCK TRANSFER REVERSE OUT", number: oldRef, date: null,
        location: toName, uom: unit, memo, direction: "OUT", qty, rate,
      });
      await writeLedger({
        productId, type: "STOCK TRANSFER REVERSE IN", number: oldRef, date: null,
        location: fromName, uom: unit, memo, direction: "IN", qty, rate,
      });
    }

    // 5. update the header and replace the lines
    await client.query(
      `UPDATE stock_transfers
          SET reference_number = $1,
              transfer_date    = $2::DATE,
              from_warehouse_id = $3
        WHERE transfer_id = $4`,
      [reference, transferDate, fromId, transferId]
    );
    await client.query(`DELETE FROM stock_transfer_items WHERE transfer_id = $1`, [
      transferId,
    ]);

    // 6. POST the new lines (same logic as a new transfer)
    for (const l of sorted) {
      const productId = Number(l.product_id);
      const toId = Number(l.to_warehouse_id);
      const qty = Number(l.quantity);
      const packing = l.packing === "Packing" ? "Packing" : "Loose";
      const boxes = packing === "Packing" && Number(l.boxes) > 0 ? Number(l.boxes) : null;

      const prod = await client.query(
        `SELECT product_name, unit FROM products WHERE product_id = $1`,
        [productId]
      );
      if (!prod.rows.length) throw new UserError(`Product ${productId} does not exist.`);
      const { product_name: productName, unit } = prod.rows[0];

      const src = await client.query(
        `SELECT stock_id, quantity FROM stock
          WHERE product_id = $1 AND warehouse_id = $2
          FOR UPDATE`,
        [productId, fromId]
      );
      const have = src.rows[0] ? Number(src.rows[0].quantity) : 0;
      if (have < qty) {
        throw new UserError(
          `Insufficient stock for "${productName}" in ${whName.get(fromId)}. Available: ${have}, requested: ${qty}.`
        );
      }

      const cost = await client.query(
        `SELECT COALESCE(SUM(receive_amount) / NULLIF(SUM(receive_quantity), 0), 0) AS rate
           FROM inventory_transactions
          WHERE product_id = $1 AND location = $2 AND COALESCE(receive_quantity,0) > 0`,
        [productId, whName.get(fromId)]
      );
      const rate = Number(cost.rows[0].rate) || 0;

      await client.query(
        `UPDATE stock SET quantity = quantity - $1, updated_at = CURRENT_TIMESTAMP
          WHERE stock_id = $2`,
        [qty, src.rows[0].stock_id]
      );

      const dst = await client.query(
        `SELECT stock_id FROM stock
          WHERE product_id = $1 AND warehouse_id = $2
          FOR UPDATE`,
        [productId, toId]
      );
      if (dst.rows.length) {
        await client.query(
          `UPDATE stock SET quantity = quantity + $1, updated_at = CURRENT_TIMESTAMP
            WHERE stock_id = $2`,
          [qty, dst.rows[0].stock_id]
        );
      } else {
        await client.query(
          `INSERT INTO stock (product_id, warehouse_id, quantity, updated_at)
           VALUES ($1, $2, $3, CURRENT_TIMESTAMP)`,
          [productId, toId, qty]
        );
      }

      const memo = `Stock transfer ${reference}`;
      await writeLedger({
        productId, type: "STOCK TRANSFER OUT", number: reference, date: transferDate,
        location: whName.get(fromId), uom: unit || null, memo,
        direction: "OUT", qty, rate,
      });
      await writeLedger({
        productId, type: "STOCK TRANSFER IN", number: reference, date: transferDate,
        location: whName.get(toId), uom: unit || null, memo,
        direction: "IN", qty, rate,
      });

      await client.query(
        `INSERT INTO stock_transfer_items
           (transfer_id, product_id, to_warehouse_id, quantity, packing, boxes)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [transferId, productId, toId, qty, packing, boxes]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Stock transfer updated.",
      transferId,
      reference,
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});

    if (error instanceof UserError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }
    if (error.code === "23505") {
      return NextResponse.json(
        { success: false, message: "This Reference No already exists. Use a different one." },
        { status: 409 }
      );
    }

    console.error("STOCK TRANSFER EDIT ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to update stock transfer." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}