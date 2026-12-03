import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const purchaseOrderId = searchParams.get("purchase_order_id");

    // Selected Purchase Order ke items
    if (purchaseOrderId) {
      const result = await pool.query(
        `SELECT
          poi.purchase_order_item_id,
          poi.product_id,
          p.product_name,
          poi.quantity,
          poi.received_quantity AS already_received,
          (poi.quantity - poi.received_quantity) AS pending_quantity
         FROM purchase_order_items poi
         LEFT JOIN products p ON p.product_id = poi.product_id
         WHERE poi.purchase_order_id = $1
           AND poi.quantity > poi.received_quantity
         ORDER BY poi.purchase_order_item_id`,
        [purchaseOrderId]
      );

      return NextResponse.json({
        success: true,
        items: result.rows,
      });
    }

    const [orders, receipts] = await Promise.all([
      pool.query(`
        SELECT po.purchase_order_id, po.po_number, s.supplier_name
        FROM purchase_orders po
        LEFT JOIN suppliers s ON s.supplier_id = po.supplier_id
        WHERE EXISTS (
          SELECT 1
          FROM purchase_order_items poi
          WHERE poi.purchase_order_id = po.purchase_order_id
            AND poi.quantity > poi.received_quantity
        )
        ORDER BY po.purchase_order_id DESC
      `),

      pool.query(`
        SELECT
          r.receipt_id,
          r.receipt_number,
          r.receipt_date,
          r.status,
          po.po_number
        FROM purchase_item_receipts r
        LEFT JOIN purchase_orders po
          ON po.purchase_order_id = r.purchase_order_id
        ORDER BY r.receipt_id DESC
      `),
    ]);

    return NextResponse.json({
      success: true,
      purchaseOrders: orders.rows,
      receipts: receipts.rows,
    });

  } catch (error) {
    console.error("Item Receipt GET Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch receipt data" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();

    const {
      purchase_order_id,
      receipt_date,
      warehouse_id,
      notes,
      items,
    } = body;

    if (!purchase_order_id || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Purchase Order and items are required" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    transactionStarted = true;

    const receiptNumber = `REC-${Date.now()}`;

    const receiptResult = await client.query(
      `INSERT INTO purchase_item_receipts
       (receipt_number, purchase_order_id, receipt_date, warehouse_id, status, notes)
       VALUES ($1, $2, $3, $4, 'RECEIVED', $5)
       RETURNING *`,
      [
        receiptNumber,
        purchase_order_id,
        receipt_date || new Date().toISOString().slice(0, 10),
        warehouse_id || null,
        notes || null,
      ]
    );

    const receipt = receiptResult.rows[0];

    for (const item of items) {
      const quantity = Number(item.received_quantity);

      if (
        !item.purchase_order_item_id ||
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {
        throw new Error("Invalid received quantity");
      }

      const orderItemResult = await client.query(
        `SELECT purchase_order_item_id, product_id, quantity, received_quantity
         FROM purchase_order_items
         WHERE purchase_order_item_id = $1
           AND purchase_order_id = $2
         FOR UPDATE`,
        [item.purchase_order_item_id, purchase_order_id]
      );

      if (orderItemResult.rows.length === 0) {
        throw new Error("Purchase Order item not found");
      }

      const orderItem = orderItemResult.rows[0];
      const pending =
        Number(orderItem.quantity) - Number(orderItem.received_quantity);

      if (quantity > pending) {
        throw new Error("Received quantity pending quantity se zyada nahi ho sakti");
      }

      await client.query(
        `INSERT INTO purchase_item_receipt_lines
         (receipt_id, purchase_order_item_id, product_id, received_quantity)
         VALUES ($1, $2, $3, $4)`,
        [
          receipt.receipt_id,
          orderItem.purchase_order_item_id,
          orderItem.product_id,
          quantity,
        ]
      );

      await client.query(
        `UPDATE purchase_order_items
         SET received_quantity = received_quantity + $1
         WHERE purchase_order_item_id = $2`,
        [quantity, orderItem.purchase_order_item_id]
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json({
      success: true,
      message: "Item Receipt created successfully",
      receipt,
    });

  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Item Receipt POST Error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to create Item Receipt",
      },
      { status: 400 }
    );

  } finally {
    client.release();
  }
}