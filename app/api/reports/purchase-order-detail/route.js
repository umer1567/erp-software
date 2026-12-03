
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";

export async function GET(request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    // const permission = await requirePermission(
//   "purchase_orders",
//   "view"
// );

// if (permission) return permission;

    const { searchParams } = new URL(request.url);

    // Supplier dropdown
    if (searchParams.get("list") === "suppliers") {
      const suppliers = await pool.query(`
        SELECT
          supplier_id AS id,
          supplier_name AS name
        FROM suppliers
        WHERE is_active = true
        ORDER BY supplier_name
      `);

      return NextResponse.json({
        success: true,
        suppliers: suppliers.rows,
      });
    }

    // Report filters
    const from = searchParams.get("from") || null;
    const to = searchParams.get("to") || null;
    const supplier = searchParams.get("supplier") || null;

    const result = await pool.query(
      `
      SELECT
        po.po_number AS transaction_number,
        po.order_date AS trandate,
        s.supplier_name AS entity_name,
        COALESCE(po.notes, '') AS memo,

        COALESCE(p.product_name, poi.description, '') AS item_name,
        COALESCE(poi.description, '') AS description,

        COALESCE(p.purchase_unit, p.unit, '') AS uom_name,

        poi.quantity AS quantity,
        poi.rate AS unit_price,
        poi.amount AS gross_amount,

        po.status AS document_status

      FROM purchase_orders po

      LEFT JOIN suppliers s
        ON s.supplier_id = po.supplier_id

      LEFT JOIN purchase_order_items poi
        ON poi.purchase_order_id = po.purchase_order_id

      LEFT JOIN products p
        ON p.product_id = poi.product_id

      WHERE
        ($1::date IS NULL OR po.order_date >= $1::date)
        AND
        ($2::date IS NULL OR po.order_date <= $2::date)
        AND
        ($3::bigint IS NULL OR po.supplier_id = $3::bigint)

      ORDER BY
        po.order_date DESC,
        po.purchase_order_id DESC,
        poi.purchase_order_item_id ASC
      `,
      [from, to, supplier]
    );

    return NextResponse.json({
      success: true,
      rows: result.rows,
    });

  } catch (error) {
    console.error("PURCHASE ORDER DETAIL REPORT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate purchase order detail report.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}
