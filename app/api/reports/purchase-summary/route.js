
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);

    // Dropdown filters
    if (searchParams.get("list") === "filters") {
      const [suppliers, items, categories, brands] = await Promise.all([
        pool.query(`
          SELECT supplier_id AS id, supplier_name AS name
          FROM suppliers
          WHERE is_active = true
          ORDER BY supplier_name
        `),
        pool.query(`
          SELECT product_id AS id, product_name AS name
          FROM products
          WHERE is_active = true
          ORDER BY product_name
        `),
        pool.query(`
          SELECT DISTINCT category AS name
          FROM products
          WHERE category IS NOT NULL AND category <> ''
          ORDER BY category
        `),
        pool.query(`
          SELECT DISTINCT brand_name AS name
          FROM products
          WHERE brand_name IS NOT NULL AND brand_name <> ''
          ORDER BY brand_name
        `),
      ]);

      return NextResponse.json({
        success: true,
        suppliers: suppliers.rows,
        items: items.rows,
        categories: categories.rows,
        brands: brands.rows,
      });
    }

    const from = searchParams.get("from") || null;
    const to = searchParams.get("to") || null;
    const supplier = searchParams.get("supplier") || null;
    const item = searchParams.get("item") || null;
    const category = searchParams.get("category") || null;
    const brand = searchParams.get("brand") || null;

    const result = await pool.query(
      `
      SELECT
        COALESCE(p.product_id::text, poi.description, '0') AS item_key,
        COALESCE(p.product_name, poi.description, '') AS item,
        COALESCE(p.description, poi.description, '') AS item_description,
        COALESCE(p.category, '') AS item_category,
        COALESCE(p.brand_name, '') AS item_brand,
        COALESCE(SUM(poi.quantity), 0) AS qty,

        CASE
          WHEN COALESCE(SUM(poi.quantity), 0) = 0 THEN 0
          ELSE ROUND(
            SUM(poi.amount) / NULLIF(SUM(poi.quantity), 0),
            2
          )
        END AS rate,

        COALESCE(SUM(poi.amount), 0) AS gross_amount

      FROM purchase_orders po

      LEFT JOIN purchase_order_items poi
        ON poi.purchase_order_id = po.purchase_order_id

      LEFT JOIN products p
        ON p.product_id = poi.product_id

      WHERE
        ($1::date IS NULL OR po.order_date >= $1::date)
        AND ($2::date IS NULL OR po.order_date <= $2::date)
        AND ($3::bigint IS NULL OR po.supplier_id = $3::bigint)
        AND ($4::bigint IS NULL OR p.product_id = $4::bigint)
        AND ($5::text IS NULL OR p.category = $5::text)
        AND ($6::text IS NULL OR p.brand_name = $6::text)

      GROUP BY
        p.product_id,
        p.product_name,
        p.description,
        p.category,
        p.brand_name,
        poi.description

      ORDER BY
        COALESCE(p.product_name, poi.description, '')
      `,
      [from, to, supplier, item, category, brand]
    );

    return NextResponse.json({
      success: true,
      rows: result.rows,
      total: result.rows.length,
    });

  } catch (error) {
    console.error("PURCHASE SUMMARY REPORT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate Purchase Summary Report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
