
import { NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);

    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const item = searchParams.get("item");
    const brand = searchParams.get("brand");
    const category = searchParams.get("category");
    const customer = searchParams.get("customer");

    const params = [];
    const conditions = [];

    if (from) {
      params.push(from);
      conditions.push(`si.invoice_date >= $${params.length}`);
    }

    if (to) {
      params.push(to);
      conditions.push(`si.invoice_date < ($${params.length}::date + INTERVAL '1 day')`);
    }

    if (item) {
      params.push(Number(item));
      conditions.push(`sii.product_id = $${params.length}`);
    }

    if (brand) {
      params.push(brand);
      conditions.push(`p.brand_name = $${params.length}`);
    }

    if (category) {
      params.push(category);
      conditions.push(`p.category = $${params.length}`);
    }

    if (customer) {
      params.push(Number(customer));
      conditions.push(`si.customer_id = $${params.length}`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const result = await pool.query(
      `
      WITH sale_rows AS (
        SELECT
          sii.product_id,
          sii.sub_product_id,

          COALESCE(
            sp.sub_product_name,
            p.product_name
          ) AS item_name,

          COALESCE(
            sp.description,
            p.description,
            p.product_name
          ) AS item_description,

          COALESCE(
            sp.unit,
            p.unit,
            'PCS'
          ) AS unit_of_measure,

          SUM(sii.quantity)::numeric AS qty,

          CASE
            WHEN SUM(sii.quantity) = 0 THEN 0
            ELSE SUM(sii.quantity * sii.unit_price)
                 / SUM(sii.quantity)
          END AS rate,

          SUM(sii.line_total)::numeric AS gross_amount

        FROM sales_invoice_items sii

        INNER JOIN sales_invoices si
          ON si.invoice_id = sii.invoice_id

        LEFT JOIN products p
          ON p.product_id = sii.product_id

        LEFT JOIN sub_products sp
          ON sp.sub_product_id = sii.sub_product_id

        ${whereClause}

        GROUP BY
          sii.product_id,
          sii.sub_product_id,
          p.product_name,
          p.description,
          p.unit,
          sp.sub_product_name,
          sp.description,
          sp.unit
      )

      SELECT
        ROW_NUMBER() OVER (
          ORDER BY item_name
        ) AS sequence_number,

        product_id,
        sub_product_id,
        item_name,
        item_description,
        unit_of_measure,

        ROUND(qty, 2) AS qty,
        ROUND(rate, 2) AS rate,

        CASE
          WHEN SUM(gross_amount) OVER () = 0 THEN 0
          ELSE ROUND(
            gross_amount * 100.0 /
            SUM(gross_amount) OVER (),
            2
          )
        END AS sale_percentage,

        ROUND(gross_amount, 2) AS gross_amount,

        ROUND(
          SUM(gross_amount) OVER (),
          2
        ) AS total_gross_amount

      FROM sale_rows
      ORDER BY item_name
      `,
      params
    );

    const filterParams = [];
    const filterConditions = [];

    if (from) {
      filterParams.push(from);
      filterConditions.push(`si.invoice_date >= $${filterParams.length}`);
    }

    if (to) {
      filterParams.push(to);
      filterConditions.push(`si.invoice_date < ($${filterParams.length}::date + INTERVAL '1 day')`);
    }

    const filterWhere = filterConditions.length
      ? `WHERE ${filterConditions.join(" AND ")}`
      : "";

    const [itemsResult, brandsResult, categoriesResult, customersResult] =
      await Promise.all([
        pool.query(
          `
          SELECT product_id AS id, product_name AS label
          FROM products
          WHERE is_active = TRUE
          ORDER BY product_name
          `
        ),

        pool.query(
          `
          SELECT DISTINCT brand_name AS label
          FROM products
          WHERE brand_name IS NOT NULL
            AND brand_name <> ''
          ORDER BY brand_name
          `
        ),

        pool.query(
          `
          SELECT DISTINCT category AS label
          FROM products
          WHERE category IS NOT NULL
            AND category <> ''
          ORDER BY category
          `
        ),

        pool.query(
          `
          SELECT customer_id AS id, customer_name AS label
          FROM customers
          WHERE is_active = TRUE
          ORDER BY customer_name
          `
        ),
      ]);

    return NextResponse.json({
      success: true,
      rows: result.rows,
      filters: {
        items: itemsResult.rows,
        brands: brandsResult.rows,
        categories: categoriesResult.rows,
        customers: customersResult.rows,
      },
    });
  } catch (error) {
    console.error("SALE SUMMARY REPORT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load Sale Summary report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
