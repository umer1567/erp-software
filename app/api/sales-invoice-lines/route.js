import { NextResponse } from "next/server";
import pool from "@/lib/db";

// GET /api/sales-invoice-lines
export async function GET() {
  try {
    const { rows } = await pool.query(
      `SELECT
         ii.invoice_item_id,
         i.invoice_id,
         i.invoice_number,
         i.warehouse_id,
         i.invoice_date,
         i.customer_id,
         c.customer_name,
         ii.product_id,
         p.product_name,
         COALESCE(p.sales_unit, p.unit) AS uom,
         ii.quantity,
         ii.unit_price,
         ii.discount,
         ii.tax,
         ii.line_total
       FROM sales_invoice_items ii
       JOIN sales_invoices i ON i.invoice_id = ii.invoice_id
       LEFT JOIN customers c ON c.customer_id = i.customer_id
       LEFT JOIN products p ON p.product_id = ii.product_id
       ORDER BY i.invoice_date DESC, i.invoice_id DESC, ii.invoice_item_id
       LIMIT 500`
    );
    return NextResponse.json(rows);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}