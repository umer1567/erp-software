
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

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

    if (searchParams.get("list") === "filters") {
      const [suppliers, items, brands, statuses] = await Promise.all([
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
          SELECT DISTINCT brand_name AS name
          FROM products
          WHERE brand_name IS NOT NULL AND brand_name <> ''
          ORDER BY brand_name
        `),
        pool.query(`
          SELECT DISTINCT status AS name
          FROM purchase_orders
          WHERE status IS NOT NULL
          ORDER BY status
        `)
      ]);

      return NextResponse.json({
        success: true,
        suppliers: suppliers.rows,
        items: items.rows,
        brands: brands.rows,
        statuses: statuses.rows
      });
    }

    const from = searchParams.get("from") || null;
    const to = searchParams.get("to") || null;
    const supplier = searchParams.get("supplier") || null;
    const item = searchParams.get("item") || null;
    const brand = searchParams.get("brand") || null;
    const status = searchParams.get("status") || null;

    const result = await pool.query(
      `
      SELECT
        COALESCE(s.supplier_name, '') AS entity_name,
        COALESCE(po.po_number, '') AS transaction_number,
        po.order_date AS trandate,
        COALESCE(p.brand_name, '') AS item_brand,
        COALESCE(p.product_name, poi.description, '') AS item,
        COALESCE(p.description, poi.description, '') AS item_description,
        COALESCE(poi.quantity, 0) AS quantity,
        COALESCE(p.purchase_unit, p.unit, 'PCS') AS uom,
        COALESCE(poi.rate, 0) AS unit_price,
        COALESCE(poi.amount, 0) AS gross_amount,
        COALESCE(po.status, '') AS document_status

      FROM purchase_orders po

      LEFT JOIN suppliers s
        ON s.supplier_id = po.supplier_id

      LEFT JOIN purchase_order_items poi
        ON poi.purchase_order_id = po.purchase_order_id

      LEFT JOIN products p
        ON p.product_id = poi.product_id

      WHERE
        ($1::date IS NULL OR po.order_date >= $1::date)
        AND ($2::date IS NULL OR po.order_date <= $2::date)
        AND ($3::bigint IS NULL OR po.supplier_id = $3::bigint)
        AND ($4::bigint IS NULL OR p.product_id = $4::bigint)
        AND ($5::text IS NULL OR p.brand_name = $5::text)
        AND ($6::text IS NULL OR po.status = $6::text)

      ORDER BY
        s.supplier_name,
        po.order_date,
        po.po_number
      `,
      [from, to, supplier, item, brand, status]
    );

    return NextResponse.json({
      success: true,
      rows: result.rows,
      totalRows: result.rows.length
    });

  } catch (error) {
    console.error("DAILY PURCHASE REPORT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message
      },
      { status: 500 }
    );
  }
}
