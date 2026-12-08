
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Items Closing As On Date report.
 *
 * Reads ONLY inventory_transactions (the ledger), so it can answer for any
 * past date. Closing qty = SUM(receive_quantity - issue_quantity) for rows
 * with transaction_date <= asOn, grouped by product + location.
 * Avg rate = total receive_amount / total receive_quantity (weighted average).
 *
 * GET /api/reports/items-closing?asOn=YYYY-MM-DD   (asOn optional = today)
 */
export async function GET(request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Authentication required. Please log in." },
        { status: 401 }
      );
    }

    const db = pool;

    const asOnParam = new URL(request.url).searchParams.get("asOn");

    if (asOnParam && !DATE_RE.test(asOnParam)) {
      return NextResponse.json(
        { success: false, message: "As On Date must be in YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    const asOn = asOnParam || null;

    const dateResult = await db.query(
      `SELECT to_char(COALESCE($1::date, CURRENT_DATE), 'YYYY-MM-DD') AS as_on`,
      [asOn]
    );

    const rowsResult = await db.query(
      `
      WITH ledger AS (
        SELECT
          t.product_id,
          t.location,
          MAX(t.uom) AS uom,
          SUM(COALESCE(t.receive_quantity, 0) - COALESCE(t.issue_quantity, 0)) AS closing_qty,
          SUM(COALESCE(t.receive_quantity, 0)) AS received_qty,
          SUM(COALESCE(t.receive_amount, 0)) AS received_amount
        FROM inventory_transactions t
        WHERE t.transaction_date <= COALESCE($1::date, CURRENT_DATE)
        GROUP BY t.product_id, t.location
      )
      SELECT
        l.product_id,
        COALESCE(l.location, 'Unassigned') AS location,
        p.sku,
        p.product_name,
        p.category,
        COALESCE(NULLIF(l.uom, ''), p.unit) AS uom,
        l.closing_qty,
        CASE WHEN l.received_qty > 0
             THEN ROUND(l.received_amount / l.received_qty, 2)
             ELSE 0 END AS avg_rate,
        ROUND(
          l.closing_qty * CASE WHEN l.received_qty > 0
                               THEN l.received_amount / l.received_qty
                               ELSE 0 END,
          2
        ) AS total_amount
      FROM ledger l
      LEFT JOIN products p ON p.product_id = l.product_id
      ORDER BY p.sku, l.location
      `,
      [asOn]
    );

    const locationsResult = await db.query(`
      SELECT warehouse_name AS name
      FROM warehouses
      WHERE deleted_at IS NULL
      UNION
      SELECT location
      FROM inventory_transactions
      WHERE location IS NOT NULL AND location <> ''
      ORDER BY 1
    `);

    const categoriesResult = await db.query(`
      SELECT DISTINCT category
      FROM products
      WHERE category IS NOT NULL AND category <> ''
      ORDER BY 1
    `);

    return NextResponse.json({
      success: true,
      as_on: dateResult.rows[0].as_on,
      rows: rowsResult.rows,
      locations: locationsResult.rows.map((r) => r.name),
      categories: categoriesResult.rows.map((r) => r.category),
    });
  } catch (error) {
    console.error("ITEMS CLOSING REPORT ERROR:", error);

    // 22007 / 22008 = invalid date value from PostgreSQL (e.g. 2026-02-31)
    if (error?.code === "22007" || error?.code === "22008") {
      return NextResponse.json(
        { success: false, message: "That As On Date is not a valid date." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load the Items Closing report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
