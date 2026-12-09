import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

class UserError extends Error {}

// ---------------------------------------------------------------
// GET: list of transfers for the summary page
// ---------------------------------------------------------------
export async function GET() {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;
     const result = await db.query(
      `
      SELECT
        t.transfer_id,
        t.reference_number,
        to_char(t.transfer_date, 'YYYY-MM-DD') AS transfer_date,
        t.status,
        fw.warehouse_name AS source_warehouse,
        dw.warehouse_name AS destination_warehouse,
        dw.warehouse_id   AS destination_id
      FROM stock_transfers t
      JOIN warehouses fw ON fw.warehouse_id = t.from_warehouse_id
      JOIN (
        SELECT DISTINCT transfer_id, to_warehouse_id
          FROM stock_transfer_items
      ) d ON d.transfer_id = t.transfer_id
      JOIN warehouses dw ON dw.warehouse_id = d.to_warehouse_id
      ORDER BY t.transfer_id DESC, dw.warehouse_name
      LIMIT 500
      `
    );
    
    return NextResponse.json({ success: true, transfers: result.rows });
  } catch (error) {
    console.error("STOCK TRANSFER LIST ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load stock transfers." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------
// POST: save a transfer (one transaction)
// ---------------------------------------------------------------
export async function POST(request) {
  const tenant = await getTenantContext();
  if (!tenant) return unauthorizedResponse();
  const { db, user } = tenant;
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

    // process in a fixed order so two users can't lock rows in opposite order
    const sorted = [...lines].sort(
      (a, b) =>
        Number(a.product_id) - Number(b.product_id) ||
        Number(a.to_warehouse_id) - Number(b.to_warehouse_id)
    );

    await client.query("BEGIN");

    // warehouses (names are needed because the ledger stores the name)
    const whIds = [...new Set([fromId, ...sorted.map((l) => Number(l.to_warehouse_id))])];
    const whResult = await client.query(
      `SELECT warehouse_id, warehouse_name FROM warehouses
        WHERE warehouse_id = ANY($1::int[])`,
      [whIds]
    );
    const whName = new Map(
      whResult.rows.map((w) => [Number(w.warehouse_id), w.warehouse_name])
    );
    for (const id of whIds) {
      if (!whName.has(id)) throw new UserError(`Warehouse ${id} does not exist.`);
    }

    // 1. header
    const createdBy =
      user?.userId ?? user?.user_id ?? user?.id ?? null;

    const header = await client.query(
      `INSERT INTO stock_transfers
         (reference_number, transfer_date, from_warehouse_id, status, created_by)
       VALUES ($1, $2::DATE, $3, 'posted', $4)
       RETURNING transfer_id`,
      [reference, transferDate, fromId, createdBy]
    );
    const transferId = header.rows[0].transfer_id;

    // helper: write one ledger row (running balance per product + warehouse name)
    const writeLedger = async ({
      productId, type, location, uom, direction, qty, rate,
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
           $1, $2::DATE, $3, $4,
           $5, $6, $7,
           $8, $8, $8, $8,
           $9, $10, $11,
           $12, $13, $14,
           $15
         )`,
        [
          productId, transferDate, type, reference,
          location, uom, `Stock transfer ${reference}`,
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

    // 2. each line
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

      // lock + check source stock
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

      // cost = average receive rate of this product in the source warehouse
      const cost = await client.query(
        `SELECT COALESCE(SUM(receive_amount) / NULLIF(SUM(receive_quantity), 0), 0) AS rate
           FROM inventory_transactions
          WHERE product_id = $1 AND location = $2 AND COALESCE(receive_quantity,0) > 0`,
        [productId, whName.get(fromId)]
      );
      const rate = Number(cost.rows[0].rate) || 0;

      // subtract from source
      await client.query(
        `UPDATE stock SET quantity = quantity - $1, updated_at = CURRENT_TIMESTAMP
          WHERE stock_id = $2`,
        [qty, src.rows[0].stock_id]
      );

      // add to destination (create the row if missing)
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

      // ledger: OUT of source, IN to destination
      await writeLedger({
        productId, type: "STOCK TRANSFER OUT", location: whName.get(fromId),
        uom: unit || null, direction: "OUT", qty, rate,
      });
      await writeLedger({
        productId, type: "STOCK TRANSFER IN", location: whName.get(toId),
        uom: unit || null, direction: "IN", qty, rate,
      });

      // transfer line
      await client.query(
        `INSERT INTO stock_transfer_items
           (transfer_id, product_id, to_warehouse_id, quantity, packing, boxes)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [transferId, productId, toId, qty, packing, boxes]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json(
      { success: true, message: "Stock transfer saved.", transferId, reference },
      { status: 201 }
    );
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

    console.error("STOCK TRANSFER ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to save stock transfer." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}