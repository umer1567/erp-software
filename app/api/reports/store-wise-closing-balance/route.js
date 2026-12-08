
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Store Wise Closing Balance report (quantities only).
 *
 * Source of truth: inventory_transactions (the ledger), same as Items Closing.
 *   balance(item, store) = SUM(receive_quantity - issue_quantity)
 *                          for rows with transaction_date <= As On Date.
 *
 * The `stock` table is NOT used by this report.
 *
 * Stores (columns) = every non-deleted warehouse, plus any ledger location that
 * has a non-zero balance but is not an active warehouse (so Total Quantity always
 * equals the sum of the store columns).
 *
 * Items (rows) = active, non-deleted products, plus deleted/inactive products
 * that still have a non-zero balance.
 *
 * Only NON-ZERO balances are sent. A missing cell means "no balance".
 *
 * GET /api/reports/store-wise-closing-balance?asOn=YYYY-MM-DD   (asOn optional = today)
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

    // Resolve the default and validate the date in PostgreSQL (rejects 2026-02-31).
    const dateResult = await db.query(
      `SELECT to_char(COALESCE($1::date, CURRENT_DATE), 'YYYY-MM-DD') AS as_on`,
      [asOnParam || null]
    );
    const asOn = dateResult.rows[0].as_on;

    // 1) Balances per item + store, only non-zero.
    const balanceResult = await db.query(
      `
      WITH b AS (
        SELECT
          t.product_id,
          COALESCE(NULLIF(t.location, ''), 'Unassigned') AS location,
          ROUND(SUM(COALESCE(t.receive_quantity, 0) - COALESCE(t.issue_quantity, 0)), 3) AS qty
        FROM inventory_transactions t
        WHERE t.transaction_date <= $1::date
          AND t.product_id IS NOT NULL
        GROUP BY t.product_id, COALESCE(NULLIF(t.location, ''), 'Unassigned')
      )
      SELECT product_id, location, qty FROM b WHERE qty <> 0
      `,
      [asOn]
    );

    // 2) All products (filtered below in JS).
    const productResult = await db.query(
      `
      SELECT
        p.product_id,
        p.sku,
        p.product_name,
        p.category,
        COALESCE(p.is_active, TRUE) AS is_active,
        (p.deleted_at IS NOT NULL) AS is_deleted
      FROM products p
      ORDER BY p.sku, p.product_name
      `
    );

    // 3) Store list = active warehouses.
    const warehouseResult = await db.query(
      `SELECT warehouse_name FROM warehouses WHERE deleted_at IS NULL ORDER BY warehouse_name`
    );

    const productIdsWithBalance = new Set(
      balanceResult.rows.map((r) => String(r.product_id))
    );

    const items = productResult.rows
      .filter(
        (p) =>
          (!p.is_deleted && p.is_active) ||
          productIdsWithBalance.has(String(p.product_id))
      )
      .map((p) => ({
        product_id: p.product_id,
        sku: p.sku,
        product_name: p.product_name,
        category: p.category,
        is_active: p.is_active,
        is_deleted: p.is_deleted,
      }));

    const knownProductIds = new Set(productResult.rows.map((p) => String(p.product_id)));

    // Ledger rows whose product no longer exists in products (should not happen).
    const orphanProducts = new Set(
      balanceResult.rows
        .filter((r) => !knownProductIds.has(String(r.product_id)))
        .map((r) => String(r.product_id))
    ).size;

    const balances = balanceResult.rows
      .filter((r) => knownProductIds.has(String(r.product_id)))
      .map((r) => ({
        product_id: r.product_id,
        location: r.location,
        qty: Number(r.qty),
      }));

    const storeSet = new Set(warehouseResult.rows.map((w) => w.warehouse_name));
    for (const b of balances) storeSet.add(b.location);
    const stores = [...storeSet].sort((a, b) => String(a).localeCompare(String(b)));

    return NextResponse.json({
      success: true,
      as_on: asOn,
      stores,
      items,
      balances,
      orphan_products: orphanProducts,
    });
  } catch (error) {
    console.error("STORE WISE CLOSING BALANCE REPORT ERROR:", error);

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
        message: "Failed to load the Store Wise Closing Balance report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
