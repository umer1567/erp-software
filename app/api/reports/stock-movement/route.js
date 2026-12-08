
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Stock Movement report (From Date -> To Date).
 *
 * Reads ONLY inventory_transactions (the ledger), grouped by product + location.
 *   Opening  = receive - issue for rows dated BEFORE the From Date
 *   Receive  = rows dated From Date .. To Date (both days included)
 *   Issue    = rows dated From Date .. To Date (both days included)
 *   Closing  = Opening + Receive - Issue   (quantity AND real ledger amounts)
 *
 * Inventory Amount = closing quantity x weighted average receive rate up to the
 * To Date (the same method as the Items Closing report), shown as a cross-check
 * against the ledger-based Closing Amount.
 *
 * GET /api/reports/stock-movement?from=YYYY-MM-DD&to=YYYY-MM-DD
 *   from optional = first day of the current month
 *   to   optional = today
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

    const params = new URL(request.url).searchParams;
    const fromParam = params.get("from");
    const toParam = params.get("to");

    if (fromParam && !DATE_RE.test(fromParam)) {
      return NextResponse.json(
        { success: false, message: "From Date must be in YYYY-MM-DD format." },
        { status: 400 }
      );
    }
    if (toParam && !DATE_RE.test(toParam)) {
      return NextResponse.json(
        { success: false, message: "To Date must be in YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    // Resolve defaults and validate the dates in PostgreSQL (rejects 2026-02-31).
    const rangeResult = await db.query(
      `SELECT
         to_char(COALESCE($1::date, date_trunc('month', CURRENT_DATE)::date), 'YYYY-MM-DD') AS from_date,
         to_char(COALESCE($2::date, CURRENT_DATE), 'YYYY-MM-DD') AS to_date`,
      [fromParam || null, toParam || null]
    );

    const from = rangeResult.rows[0].from_date;
    const to = rangeResult.rows[0].to_date;

    // ISO dates compare correctly as plain strings.
    if (from > to) {
      return NextResponse.json(
        { success: false, message: "From Date cannot be after To Date." },
        { status: 400 }
      );
    }

    const rowsResult = await db.query(
      `
      WITH ledger AS (
        SELECT
          t.product_id,
          t.location,
          MAX(t.uom) AS uom,
          SUM(CASE WHEN t.transaction_date < $1::date
                   THEN COALESCE(t.receive_quantity, 0) - COALESCE(t.issue_quantity, 0)
                   ELSE 0 END) AS opening_qty,
          SUM(CASE WHEN t.transaction_date < $1::date
                   THEN COALESCE(t.receive_amount, 0) - COALESCE(t.issue_amount, 0)
                   ELSE 0 END) AS opening_amt,
          SUM(CASE WHEN t.transaction_date >= $1::date
                   THEN COALESCE(t.receive_quantity, 0) ELSE 0 END) AS receive_qty,
          SUM(CASE WHEN t.transaction_date >= $1::date
                   THEN COALESCE(t.receive_amount, 0) ELSE 0 END) AS receive_amt,
          SUM(CASE WHEN t.transaction_date >= $1::date
                   THEN COALESCE(t.issue_quantity, 0) ELSE 0 END) AS issue_qty,
          SUM(CASE WHEN t.transaction_date >= $1::date
                   THEN COALESCE(t.issue_amount, 0) ELSE 0 END) AS issue_amt,
          SUM(COALESCE(t.receive_quantity, 0)) AS total_recv_qty,
          SUM(COALESCE(t.receive_amount, 0))   AS total_recv_amt
        FROM inventory_transactions t
        WHERE t.transaction_date <= $2::date
        GROUP BY t.product_id, t.location
      ),
      calc AS (
        SELECT
          l.*,
          (l.opening_qty + l.receive_qty - l.issue_qty) AS closing_qty,
          (l.opening_amt + l.receive_amt - l.issue_amt) AS closing_amt,
          CASE WHEN l.total_recv_qty > 0
               THEN l.total_recv_amt / l.total_recv_qty
               ELSE 0 END AS avg_rate
        FROM ledger l
      )
      SELECT
        c.product_id,
        COALESCE(c.location, 'Unassigned') AS location,
        p.sku,
        p.product_name,
        p.category,
        p.brand_name,
        p.model,
        p.item_color,
        COALESCE(NULLIF(c.uom, ''), p.unit) AS uom,
        c.opening_qty,
        ROUND(c.opening_amt, 2) AS opening_amt,
        c.receive_qty,
        ROUND(c.receive_amt, 2) AS receive_amt,
        c.issue_qty,
        ROUND(c.issue_amt, 2) AS issue_amt,
        c.closing_qty,
        ROUND(c.closing_amt, 2) AS closing_amt,
        ROUND(c.closing_qty * c.avg_rate, 2) AS inventory_amt
      FROM calc c
      LEFT JOIN products p ON p.product_id = c.product_id
      ORDER BY p.sku, c.location
      `,
      [from, to]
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
      SELECT DISTINCT category AS name FROM products
      WHERE category IS NOT NULL AND category <> '' ORDER BY 1
    `);
    const brandsResult = await db.query(`
      SELECT DISTINCT brand_name AS name FROM products
      WHERE brand_name IS NOT NULL AND brand_name <> '' ORDER BY 1
    `);
    const modelsResult = await db.query(`
      SELECT DISTINCT model AS name FROM products
      WHERE model IS NOT NULL AND model <> '' ORDER BY 1
    `);
    const colorsResult = await db.query(`
      SELECT DISTINCT item_color AS name FROM products
      WHERE item_color IS NOT NULL AND item_color <> '' ORDER BY 1
    `);

    return NextResponse.json({
      success: true,
      from,
      to,
      rows: rowsResult.rows,
      locations: locationsResult.rows.map((r) => r.name),
      categories: categoriesResult.rows.map((r) => r.name),
      brands: brandsResult.rows.map((r) => r.name),
      models: modelsResult.rows.map((r) => r.name),
      colors: colorsResult.rows.map((r) => r.name),
    });
  } catch (error) {
    console.error("STOCK MOVEMENT REPORT ERROR:", error);

    // 22007 / 22008 = invalid date value from PostgreSQL (e.g. 2026-02-31)
    if (error?.code === "22007" || error?.code === "22008") {
      return NextResponse.json(
        { success: false, message: "One of the dates is not a valid date." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load the Stock Movement report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
