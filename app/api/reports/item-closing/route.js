
import { NextResponse } from "next/server";
import pool from "@/lib/db";

const today = () => new Date().toLocaleDateString("en-CA");

export async function GET(req) {
  try {
    const sp = new URL(req.url).searchParams;

    const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || "");
    const asOn = isDate(sp.get("asOn")) ? sp.get("asOn") : today();

    const items = sp.getAll("item").map(Number).filter(Boolean);
    const categories = sp.getAll("category").filter(Boolean);
    const locations = sp.getAll("location").filter(Boolean);

    const params = [asOn];
    let filters = "";

    if (items.length) {
      params.push(items);
      filters += ` AND p.product_id = ANY($${params.length}::int[])`;
    }

    if (categories.length) {
      params.push(categories);
      filters += ` AND p.category = ANY($${params.length}::text[])`;
    }

    if (locations.length) {
      params.push(locations);
      filters += ` AND TRIM(s.location) = ANY($${params.length}::text[])`;
    }

    const rowsSql = `
      WITH stock AS (
        SELECT
          it.product_id,
          TRIM(it.location) AS location,
          SUM(
            COALESCE(it.receive_quantity, 0)
            - COALESCE(it.issue_quantity, 0)
          ) AS closing_stock,
          SUM(COALESCE(it.receive_quantity, 0)) AS received_qty,
          SUM(COALESCE(it.receive_amount, 0)) AS received_amount
        FROM inventory_transactions it
        WHERE it.transaction_date < ($1::date + INTERVAL '1 day')
        GROUP BY it.product_id, TRIM(it.location)
      ),
      latest_rate AS (
        SELECT DISTINCT ON (product_id, TRIM(location))
          product_id,
          TRIM(location) AS location,
          COALESCE(
            NULLIF(new_rate, 0),
            NULLIF(transaction_rate, 0),
            NULLIF(receive_rate, 0),
            NULLIF(issue_rate, 0),
            0
          ) AS rate
        FROM inventory_transactions
        WHERE transaction_date < ($1::date + INTERVAL '1 day')
        ORDER BY
          product_id,
          TRIM(location),
          transaction_date DESC,
          inventory_transaction_id DESC
      )
      SELECT
        p.product_id,
        s.location,
        p.product_name AS item,
        COALESCE(p.description, p.product_name) AS item_description,
        p.unit AS uom,
        s.closing_stock::float8 AS closing_stock,
        COALESCE(
          s.received_amount / NULLIF(s.received_qty, 0),
          lr.rate,
          p.cost_price,
          0
        )::float8 AS item_avg_rate,
        (
          s.closing_stock * COALESCE(
            s.received_amount / NULLIF(s.received_qty, 0),
            lr.rate,
            p.cost_price,
            0
          )
        )::float8 AS total_amount
      FROM stock s
      JOIN products p ON p.product_id = s.product_id
      LEFT JOIN latest_rate lr
        ON lr.product_id = s.product_id
        AND lr.location = s.location
      WHERE s.closing_stock <> 0
      ${filters}
      ORDER BY s.location, p.product_name
    `;

    const facetSql = `
      SELECT DISTINCT
        p.product_id AS id,
        p.product_name AS label
      FROM inventory_transactions it
      JOIN products p ON p.product_id = it.product_id
      WHERE it.transaction_date < ($1::date + INTERVAL '1 day')
      ORDER BY p.product_name
    `;

    const categorySql = `
      SELECT DISTINCT
        p.category AS id,
        p.category AS label
      FROM inventory_transactions it
      JOIN products p ON p.product_id = it.product_id
      WHERE it.transaction_date < ($1::date + INTERVAL '1 day')
        AND p.category IS NOT NULL
        AND TRIM(p.category) <> ''
      ORDER BY p.category
    `;

    const locationSql = `
      SELECT DISTINCT
        TRIM(location) AS id,
        TRIM(location) AS label
      FROM inventory_transactions
      WHERE transaction_date < ($1::date + INTERVAL '1 day')
        AND location IS NOT NULL
        AND TRIM(location) <> ''
      ORDER BY TRIM(location)
    `;

    const [rows, fItems, fCategories, fLocations] = await Promise.all([
      pool.query(rowsSql, params),
      pool.query(facetSql, [asOn]),
      pool.query(categorySql, [asOn]),
      pool.query(locationSql, [asOn]),
    ]);

    const totals = rows.rows.reduce(
      (sum, row) => {
        sum.closing_stock += Number(row.closing_stock) || 0;
        sum.total_amount += Number(row.total_amount) || 0;
        return sum;
      },
      { closing_stock: 0, total_amount: 0 }
    );

    return NextResponse.json({
      success: true,
      as_on_date: asOn,
      rows: rows.rows,
      totals,
      facets: {
        items: fItems.rows,
        categories: fCategories.rows,
        locations: fLocations.rows,
      },
    }, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (err) {
    console.error("ITEM CLOSING REPORT ERROR:", err);
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}
