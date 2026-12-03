import { NextResponse } from "next/server";
import pool from "@/lib/db"; // wahi import jo daily-purchase route mein hai

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);

    if (searchParams.get("list") === "filters") {
      return NextResponse.json({ success: true, locations: [] });
    }

    const asOn = searchParams.get("asOn") || new Date().toISOString().slice(0, 10);
    const zeroAllow = searchParams.get("zeroAllow") === "true";

    const sql = `
      WITH bills AS (
        SELECT supplier_id, SUM(total_amount) AS amt
        FROM purchases
        WHERE purchase_date::date <= $1::date
          AND LOWER(COALESCE(status, '')) NOT IN ('cancelled', 'canceled', 'draft')
        GROUP BY supplier_id
      ),
      pays AS (
        SELECT supplier_id, SUM(amount) AS amt
        FROM purchase_payments
        WHERE payment_date::date <= $1::date
        GROUP BY supplier_id
      )
      SELECT
        ''                              AS vendor_type,
        COALESCE(s.supplier_code, '')   AS account_number,
        s.supplier_name                 AS vendor_name,
        COALESCE(s.address, '')         AS city,
        -(COALESCE(s.opening_balance, 0)
          + COALESCE(b.amt, 0)
          - COALESCE(p.amt, 0))         AS closing_balance,
        s.supplier_id                   AS entity_id
      FROM suppliers s
      LEFT JOIN bills b ON b.supplier_id = s.supplier_id
      LEFT JOIN pays  p ON p.supplier_id = s.supplier_id
      WHERE s.is_active = true
        ${
          zeroAllow
            ? ""
            : `AND (COALESCE(s.opening_balance, 0) + COALESCE(b.amt, 0) - COALESCE(p.amt, 0)) <> 0`
        }
      ORDER BY s.supplier_name
    `;
    const { rows } = await pool.query(sql, [asOn]);
    return NextResponse.json({ success: true, rows });
  } catch (e) {
    return NextResponse.json({ success: false, error: e.message }, { status: 500 });
  }
}