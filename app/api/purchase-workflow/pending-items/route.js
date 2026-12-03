import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const result = await pool.query(`
      SELECT
        poi.purchase_order_item_id,
        po.po_number,
        s.supplier_name,
        p.product_name,
        poi.quantity,
        poi.received_quantity,
        (poi.quantity - poi.received_quantity) AS pending_quantity
      FROM purchase_order_items poi
      JOIN purchase_orders po
        ON po.purchase_order_id = poi.purchase_order_id
      LEFT JOIN suppliers s
        ON s.supplier_id = po.supplier_id
      LEFT JOIN products p
        ON p.product_id = poi.product_id
      WHERE poi.quantity > poi.received_quantity
      ORDER BY po.order_date DESC, po.purchase_order_id DESC
    `);

    return NextResponse.json({
      success: true,
      pendingItems: result.rows,
    });

  } catch (error) {
    console.error("Pending Items GET Error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch pending items" },
      { status: 500 }
    );
  }
}