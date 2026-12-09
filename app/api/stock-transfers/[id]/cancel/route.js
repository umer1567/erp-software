import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

class UserError extends Error {}

// ---------------------------------------------------------------
// POST /api/stock-transfers/:id/cancel
// Reverses a posted transfer: stock goes back, reversal rows are
// added to the ledger (old rows are never changed or deleted),
// and the header is marked cancelled. All in one transaction.
// ---------------------------------------------------------------
export async function POST(request, { params }) {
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
    await client.query("BEGIN");

    // 1. lock the header so two people can't cancel the same transfer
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
        `This transfer is already ${header.status}. Only posted transfers can be cancelled.`
      );
    }

    const reference = header.reference_number;
    const fromId = Number(header.from_warehouse_id);

    // 2. lines of the transfer (fixed order, same as POST)
    const itemsResult = await client.query(
      `SELECT product_id, to_warehouse_id, quantity
         FROM stock_transfer_items
        WHERE transfer_id = $1
        ORDER BY product_id, to_warehouse_id`,
      [transferId]
    );
    const items = itemsResult.rows;
    if (!items.length) throw new UserError("This transfer has no lines.");

    // 3. warehouse names (the ledger stores the name)
    const whIds = [...new Set([fromId, ...items.map((i) => Number(i.to_warehouse_id))])];
    const whResult = await client.query(
      `SELECT warehouse_id, warehouse_name FROM warehouses
        WHERE warehouse_id = ANY($1::int[])`,
      [whIds]
    );
    const whName = new Map(
      whResult.rows.map((w) => [Number(w.warehouse_id), w.warehouse_name])
    );

    // helper: write one reversal ledger row (today's date)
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
           $1, CURRENT_DATE, $2, $3,
           $4, $5, $6,
           $7, $7, $7, $7,
           $8, $9, $10,
           $11, $12, $13,
           $14
         )`,
        [
          productId, type, reference,
          location, uom, `Cancelled stock transfer ${reference}`,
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

    // 4. reverse each line
    for (const it of items) {
      const productId = Number(it.product_id);
      const toId = Number(it.to_warehouse_id);
      const qty = Number(it.quantity);
      const fromName = whName.get(fromId);
      const toName = whName.get(toId);

      const prod = await client.query(
        `SELECT product_name, unit FROM products WHERE product_id = $1`,
        [productId]
      );
      const productName = prod.rows[0]?.product_name || `Product ${productId}`;
      const unit = prod.rows[0]?.unit || null;

      // lock source row, then destination row (same order as POST)
      const src = await client.query(
        `SELECT stock_id FROM stock
          WHERE product_id = $1 AND warehouse_id = $2
          FOR UPDATE`,
        [productId, fromId]
      );
      const dst = await client.query(
        `SELECT stock_id, quantity FROM stock
          WHERE product_id = $1 AND warehouse_id = $2
          FOR UPDATE`,
        [productId, toId]
      );

      // negative-stock check on the destination
      const haveAtDest = dst.rows[0] ? Number(dst.rows[0].quantity) : 0;
      if (haveAtDest < qty) {
        throw new UserError(
          `Cannot cancel: "${productName}" has only ${haveAtDest} left in ${toName}, but ${qty} must be taken back. Some of it was already used.`
        );
      }

      // use the same rate that the original transfer used
      const rateRes = await client.query(
        `SELECT COALESCE(transaction_rate, 0) AS rate
           FROM inventory_transactions
          WHERE transaction_number = $1
            AND transaction_type = 'STOCK TRANSFER OUT'
            AND product_id = $2
            AND location = $3
          ORDER BY inventory_transaction_id DESC
          LIMIT 1`,
        [reference, productId, fromName]
      );
      const rate = Number(rateRes.rows[0]?.rate) || 0;

      // take back from destination
      await client.query(
        `UPDATE stock SET quantity = quantity - $1, updated_at = CURRENT_TIMESTAMP
          WHERE stock_id = $2`,
        [qty, dst.rows[0].stock_id]
      );

      // give back to source (create the row if it was removed)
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
          [productId, fromId, qty]
        );
      }

      // ledger: OUT of destination, IN back to source
      await writeLedger({
        productId, type: "STOCK TRANSFER CANCEL OUT", location: toName,
        uom: unit, direction: "OUT", qty, rate,
      });
      await writeLedger({
        productId, type: "STOCK TRANSFER CANCEL IN", location: fromName,
        uom: unit, direction: "IN", qty, rate,
      });
    }

    // 5. mark the header cancelled
    await client.query(
      `UPDATE stock_transfers SET status = 'cancelled' WHERE transfer_id = $1`,
      [transferId]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Stock transfer cancelled.",
      transferId,
      reference,
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});

    if (error instanceof UserError) {
      return NextResponse.json({ success: false, message: error.message }, { status: 400 });
    }

    console.error("STOCK TRANSFER CANCEL ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to cancel stock transfer." },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}