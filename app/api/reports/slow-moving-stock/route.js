import { NextResponse } from "next/server";
import {
  getTenantContext,
  getCompanyProfile,
  unauthorizedResponse,
} from "@/lib/tenant";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const INT_RE = /^\d+$/;
const MAX_DAYS = 36500;

// The name column of the central "companies" table was not verified, so a few
// likely names are tried. If none matches, company is null and the page says so.
const COMPANY_NAME_KEYS = ["company_name", "name", "company_title", "business_name"];

// Real calendar check (rejects 2026-02-31 with 400, not 500).
function isRealDate(value) {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function bad(message) {
  return NextResponse.json({ success: false, message }, { status: 400 });
}

async function loadCompanyName(companyId) {
  try {
    const profile = await getCompanyProfile(companyId);
    if (!profile) return null;
    for (const key of COMPANY_NAME_KEYS) {
      const value = profile[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
    console.warn(
      "SLOW MOVING STOCK: company name column not found. Columns are:",
      Object.keys(profile)
    );
    return null;
  } catch (error) {
    console.error("SLOW MOVING STOCK: could not load company profile:", error);
    return null;
  }
}

/**
 * Slow Moving Stock report (As On Date).
 *
 * One row per item per warehouse that has stock on hand (> 0) as on the date.
 *
 * Qty on hand  = SUM(receive_quantity - issue_quantity) up to the As On Date
 *                (same method as Items Closing).
 * Avg rate     = total receive_amount / total receive_quantity (same as Items
 *                Closing); Stock Value = Qty on hand x Avg rate.
 * Movement     = an OUTGOING ledger row (issue_quantity > 0) whose type does NOT
 *                start with "STOCK TRANSFER". Returns and receipts are never
 *                movement.
 * Last Movement = newest such row on or before the As On Date (null = "Never").
 * Days Idle    = As On Date - Last Movement, calculated in SQL (date - date).
 *                If the item never moved, days are counted from the first
 *                incoming ledger row of that item in that warehouse, so brand
 *                new stock is not called dead.
 * Status       = Dead Stock when days idle >= deadDays,
 *                Slow Moving when days idle >= slowDays.
 *                Rows below slowDays are not returned.
 *
 * The report reads ONLY inventory_transactions. A sale that never writes a
 * ledger row (for example a delivery challan) is not seen by this report.
 *
 * GET /api/reports/slow-moving-stock
 *     ?asOn=YYYY-MM-DD&warehouse=<name>&slowDays=90&deadDays=180
 * No params at all => { success: true, company, warehouses: [...] }.
 */
export async function GET(request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db, companyId } = tenant;

    const params = new URL(request.url).searchParams;

    // Page just opened: no data, only the company name and warehouse list.
    if ([...params.keys()].length === 0) {
      const wh = await db.query(
        `SELECT warehouse_name AS name
         FROM warehouses
         WHERE deleted_at IS NULL
         ORDER BY warehouse_name`
      );
      return NextResponse.json({
        success: true,
        company: await loadCompanyName(companyId),
        warehouses: wh.rows.map((r) => r.name),
      });
    }

    // ---- Validate input (fail loudly) ----
    const asOnParam = params.get("asOn");
    if (asOnParam && !isRealDate(asOnParam)) {
      return bad("As On Date must be a real date in YYYY-MM-DD format.");
    }

    const slowParam = params.get("slowDays") ?? "90";
    const deadParam = params.get("deadDays") ?? "180";
    if (!INT_RE.test(slowParam) || !INT_RE.test(deadParam)) {
      return bad("Slow Moving and Dead Stock days must be whole numbers.");
    }
    const slowDays = Number(slowParam);
    const deadDays = Number(deadParam);
    if (slowDays < 1 || deadDays < 1 || slowDays > MAX_DAYS || deadDays > MAX_DAYS) {
      return bad(`Days must be between 1 and ${MAX_DAYS}.`);
    }
    if (deadDays < slowDays) {
      return bad("Dead Stock days cannot be less than Slow Moving days.");
    }

    const warehouseParam = (params.get("warehouse") || "").trim();
    const warehouse = warehouseParam === "" ? null : warehouseParam;
    if (warehouse) {
      const found = await db.query(
        `SELECT 1 FROM warehouses
         WHERE warehouse_name = $1 AND deleted_at IS NULL
         LIMIT 1`,
        [warehouse]
      );
      if (found.rowCount === 0) return bad("That warehouse does not exist.");
    }

    // Resolve the As On Date (default today) as a plain string.
    const dateResult = await db.query(
      `SELECT to_char(COALESCE($1::date, CURRENT_DATE), 'YYYY-MM-DD') AS as_on`,
      [asOnParam || null]
    );
    const asOn = dateResult.rows[0].as_on;

    // ---- One query for the whole report ----
    const result = await db.query(
      `
      WITH stock AS (
        SELECT
          t.product_id,
          t.location,
          MAX(t.uom) AS uom,
          SUM(COALESCE(t.receive_quantity, 0) - COALESCE(t.issue_quantity, 0)) AS qty,
          SUM(COALESCE(t.receive_quantity, 0)) AS recv_qty,
          SUM(COALESCE(t.receive_amount, 0))   AS recv_amt,
          MIN(t.transaction_date) FILTER (WHERE COALESCE(t.receive_quantity, 0) > 0) AS first_in
        FROM inventory_transactions t
        WHERE t.transaction_date <= $1::date
          AND ($2::text IS NULL OR t.location = $2::text)
        GROUP BY t.product_id, t.location
      ),
      last_out AS (
        SELECT t.product_id, t.location, MAX(t.transaction_date) AS last_date
        FROM inventory_transactions t
        WHERE t.transaction_date <= $1::date
          AND COALESCE(t.issue_quantity, 0) > 0
          AND t.transaction_type NOT ILIKE 'STOCK TRANSFER%'
          AND ($2::text IS NULL OR t.location = $2::text)
        GROUP BY t.product_id, t.location
      ),
      calc AS (
        SELECT
          s.*,
          o.last_date,
          COALESCE(o.last_date, s.first_in) AS idle_since
        FROM stock s
        LEFT JOIN last_out o
          ON o.product_id = s.product_id
         AND o.location IS NOT DISTINCT FROM s.location
        WHERE s.qty > 0
      ),
      final AS (
        SELECT
          c.*,
          CASE WHEN c.idle_since IS NULL THEN NULL
               ELSE ($1::date - c.idle_since) END AS days_idle
        FROM calc c
      )
      SELECT
        f.product_id,
        p.sku,
        p.product_name,
        COALESCE(f.location, 'Unassigned') AS location,
        COALESCE(NULLIF(f.uom, ''), p.unit) AS uom,
        f.qty AS quantity,
        ROUND(f.qty * CASE WHEN f.recv_qty > 0 THEN f.recv_amt / f.recv_qty ELSE 0 END, 2) AS stock_value,
        to_char(f.last_date, 'YYYY-MM-DD') AS last_movement,
        f.days_idle,
        CASE WHEN f.days_idle >= $4::int THEN 'Dead Stock'
             ELSE 'Slow Moving' END AS status
      FROM final f
      JOIN products p ON p.product_id = f.product_id AND p.deleted_at IS NULL
      WHERE f.days_idle >= $3::int
      ORDER BY f.days_idle DESC, stock_value DESC, p.sku, f.location
      `,
      [asOn, warehouse, slowDays, deadDays]
    );

    const rows = result.rows;
    const totalValue = rows.reduce((s, r) => s + Number(r.stock_value || 0), 0);

    return NextResponse.json({
      success: true,
      company: await loadCompanyName(companyId),
      as_on: asOn,
      warehouse,
      slow_days: slowDays,
      dead_days: deadDays,
      summary: {
        total_rows: rows.length,
        slow_count: rows.filter((r) => r.status === "Slow Moving").length,
        dead_count: rows.filter((r) => r.status === "Dead Stock").length,
        total_value: Math.round(totalValue * 100) / 100,
      },
      rows,
    });
  } catch (error) {
    console.error("SLOW MOVING STOCK REPORT ERROR:", error);

    // 22007 / 22008 = invalid date value from PostgreSQL
    if (error?.code === "22007" || error?.code === "22008") {
      return NextResponse.json(
        { success: false, message: "That As On Date is not a valid date." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load the Slow Moving Stock report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}