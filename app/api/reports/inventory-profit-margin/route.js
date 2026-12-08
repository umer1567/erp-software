
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { NextResponse } from "next/server";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Documents with these statuses are ignored (assumption: statuses start with these words).
const BAD_STATUS = "^(cancel|void|draft|reject)";

/**
 * Inventory Profit Margin report (From Date -> To Date).
 *
 * Sale lines come from three places:
 *   Invoice : sales_invoice_items  (+ sales_invoices)
 *   Challan : delivery_challan_items (+ delivery_challans) ONLY when the challan
 *             has no (non-cancelled) invoice, so one sale is never counted twice.
 *   Return  : sales_return_items (+ sales_returns), shown as NEGATIVE lines.
 *
 * Cost rate = weighted average receive rate of the item in inventory_transactions
 * up to the To Date (same method as Items Closing). If the ledger has no receipts
 * for the item, products.cost_price is used. If neither exists the line is flagged
 * cost_missing and is left out of profit and margin (never shown as 100% profit).
 * Profit and margin are ALWAYS calculated from this cost rate and the real invoice
 * amount. The two "last" rates below are for information only.
 *
 * Last Receive Rate = rate of the newest ITEM RECEIPT / VENDOR BILL row of the item
 * (rate > 0, quantity > 0) on or before the line's own date. Transfers are ignored.
 *
 * Last Sale Rate = rate the SAME customer paid for the SAME item on an EARLIER date
 * than the line's own date (all history, not only the report dates). Returns are
 * ignored. Null when there is no earlier sale.
 *
 * Invoice Amount = quantity x unit price (discount and tax are NOT applied).
 *
 * GET /api/reports/inventory-profit-margin?from=YYYY-MM-DD&to=YYYY-MM-DD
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

    if (from > to) {
      return NextResponse.json(
        { success: false, message: "From Date cannot be after To Date." },
        { status: 400 }
      );
    }

    // The primary-key column name of sales_orders is not known for sure, so find it
    // from a fixed whitelist (never from user input).
    const orderCols = await db.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'sales_orders'`
    );
    const colSet = new Set(orderCols.rows.map((r) => r.column_name));
    const orderKey = ["sales_order_id", "order_id", "id"].find((c) =>
      colSet.has(c)
    );
    const repAvailable = Boolean(orderKey && colSet.has("sales_rep"));

    const repJoin = repAvailable
      ? `LEFT JOIN sales_orders so ON so.${orderKey} = l.source_order_id`
      : "";
    const repSelect = repAvailable ? "so.sales_rep::text" : "NULL::text";

    const result = await db.query(
      `
      WITH rates AS (
        SELECT product_id,
               SUM(COALESCE(receive_amount, 0)) / NULLIF(SUM(COALESCE(receive_quantity, 0)), 0) AS avg_rate
        FROM inventory_transactions
        WHERE transaction_date <= $2::date AND COALESCE(receive_quantity, 0) > 0
        GROUP BY product_id
      ),
      -- Every sale line of all time (no date filter). The report lines are cut
      -- from this list below; "Last Sale Rate" looks back into it.
      all_lines AS (
        SELECT
          'Invoice'::text AS doc_type,
          si.invoice_number::text AS transaction_number,
          si.invoice_date AS tdate,
          si.customer_id,
          si.warehouse_id,
          sii.product_id,
          NULL::text AS line_name,
          NULL::text AS line_desc,
          NULL::text AS line_uom,
          sii.quantity AS qty,
          sii.unit_price AS rate,
          sii.quantity * sii.unit_price AS amt,
          1 AS sign,
          dc.department::text AS department,
          dc.challan_class::text AS class_name,
          dc.source_order_id
        FROM sales_invoice_items sii
        JOIN sales_invoices si ON si.invoice_id = sii.invoice_id
        LEFT JOIN delivery_challans dc ON dc.delivery_challan_id = si.delivery_challan_id
        WHERE LOWER(COALESCE(si.status, '')) !~ '${BAD_STATUS}'

        UNION ALL

        SELECT
          'Challan', dc.transaction_number::text, dc.transaction_date,
          dc.customer_id, dc.warehouse_id, dci.product_id,
          dci.item_name::text, dci.item_description::text, dci.uom::text,
          dci.quantity, dci.unit_price, dci.amount,
          1, dc.department::text, dc.challan_class::text, dc.source_order_id
        FROM delivery_challan_items dci
        JOIN delivery_challans dc ON dc.delivery_challan_id = dci.delivery_challan_id
        WHERE dc.deleted_at IS NULL
          AND LOWER(COALESCE(dc.status, '')) !~ '${BAD_STATUS}'
          AND NOT EXISTS (
            SELECT 1 FROM sales_invoices x
            WHERE x.delivery_challan_id = dc.delivery_challan_id
              AND LOWER(COALESCE(x.status, '')) !~ '${BAD_STATUS}'
          )

        UNION ALL

        SELECT
          'Return', sr.return_number::text, sr.return_date,
          sr.customer_id, sr.warehouse_id, sri.product_id,
          NULL::text, sri.description::text, NULL::text,
          sri.quantity, sri.unit_price, sri.quantity * sri.unit_price,
          -1, dc2.department::text, dc2.challan_class::text, dc2.source_order_id
        FROM sales_return_items sri
        JOIN sales_returns sr ON sr.return_id = sri.return_id
        LEFT JOIN sales_invoices si2 ON si2.invoice_id = sr.invoice_id
        LEFT JOIN delivery_challans dc2 ON dc2.delivery_challan_id = si2.delivery_challan_id
        WHERE sr.deleted_at IS NULL
          AND LOWER(COALESCE(sr.status, '')) !~ '${BAD_STATUS}'
      ),
      lines AS (
        SELECT * FROM all_lines
        WHERE tdate BETWEEN $1::date AND $2::date
      ),
      priced AS (
        SELECT
          l.*,
          p.product_id AS pid,
          p.sku, p.product_name, p.category, p.unit,
          CASE
            WHEN r.avg_rate > 0 THEN r.avg_rate
            WHEN p.cost_price > 0 THEN p.cost_price
          END AS cost_rate,
          lr.receive_rate AS last_receive_rate,
          ls.rate AS last_sale_rate
        FROM lines l
        LEFT JOIN LATERAL (
          SELECT p0.*
          FROM products p0
          WHERE p0.product_id = l.product_id
             OR (l.product_id IS NULL AND l.line_name IS NOT NULL
                 AND (LOWER(p0.product_name) = LOWER(l.line_name)
                      OR LOWER(p0.sku) = LOWER(l.line_name)))
          ORDER BY (p0.product_id = l.product_id) DESC NULLS LAST, p0.product_id
          LIMIT 1
        ) p ON TRUE
        LEFT JOIN rates r ON r.product_id = p.product_id
        LEFT JOIN LATERAL (
          SELECT it.receive_rate
          FROM inventory_transactions it
          WHERE it.product_id = p.product_id
            AND it.transaction_type IN ('ITEM RECEIPT', 'VENDOR BILL')
            AND COALESCE(it.receive_quantity, 0) > 0
            AND COALESCE(it.receive_rate, 0) > 0
            AND it.transaction_date <= l.tdate
          ORDER BY it.transaction_date DESC, it.inventory_transaction_id DESC
          LIMIT 1
        ) lr ON TRUE
        LEFT JOIN LATERAL (
          SELECT h.rate
          FROM all_lines h
          WHERE h.doc_type <> 'Return'
            AND h.customer_id = l.customer_id
            AND h.product_id = p.product_id
            AND h.tdate < l.tdate
          ORDER BY h.tdate DESC, h.transaction_number DESC
          LIMIT 1
        ) ls ON TRUE
      )
      SELECT
        l.doc_type,
        l.transaction_number,
        to_char(l.tdate, 'YYYY-MM-DD') AS transaction_date,
        COALESCE(c.customer_name, 'Unknown customer') AS customer,
        COALESCE(w.warehouse_name, 'Unassigned') AS location,
        COALESCE(l.sku, l.line_name, l.product_name, '-') AS item_name,
        COALESCE(l.product_name, l.line_desc, l.line_name) AS description,
        COALESCE(NULLIF(l.line_uom, ''), l.unit) AS uom,
        l.category,
        COALESCE(l.department, '') AS department,
        COALESCE(l.class_name, '') AS class_name,
        COALESCE(${repSelect}, '') AS sales_rep,
        l.sign * l.qty AS quantity,
        ROUND(l.cost_rate, 2) AS cost_rate,
        ROUND(l.sign * l.qty * l.cost_rate, 2) AS cost_amount,
        ROUND(l.last_receive_rate, 2) AS last_receive_rate,
        l.rate AS invoice_rate,
        l.last_sale_rate AS last_sale_rate,
        ROUND(l.sign * l.amt, 2) AS invoice_amount
      FROM priced l
      LEFT JOIN customers c ON c.customer_id = l.customer_id
      LEFT JOIN warehouses w ON w.warehouse_id = l.warehouse_id
      ${repJoin}
      ORDER BY customer, l.tdate, l.transaction_number
      `,
      [from, to]
    );

    return NextResponse.json({
      success: true,
      from,
      to,
      rep_available: repAvailable,
      rows: result.rows,
    });
  } catch (error) {
    console.error("INVENTORY PROFIT MARGIN REPORT ERROR:", error);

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
        message: "Failed to load the Inventory Profit Margin report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
