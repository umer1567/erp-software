
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const BASE_FROM = `
  FROM sales_orders so
  JOIN sales_order_items soi
    ON soi.order_id = so.order_id
  LEFT JOIN customers c
    ON c.customer_id = so.customer_id
  LEFT JOIN products p
    ON p.product_id = soi.product_id
  LEFT JOIN warehouses w
    ON w.warehouse_id = so.warehouse_id
`;

function errorResponse(error) {
  console.error("DATE WISE SALE ORDER PLANNING API ERROR:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Please sign in to continue." },
      { status: 401 }
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      { success: false, message: "You do not have permission to perform this action." },
      { status: 403 }
    );
  }

  return NextResponse.json(
    { success: false, message: error.message || "Unable to load Sale Order Planning report." },
    { status: 500 }
  );
}

const today = () => new Date().toLocaleDateString("en-CA");

export async function GET(req) {
  try {
    // 1. Login check
    const user = await getCurrentUser();

    if (!user) {
      throw new Error("UNAUTHORIZED");
    }

    const companyId = Number(user.companyId);
    const roleId = Number(user.roleId);

    if (!companyId || !roleId) {
      throw new Error("UNAUTHORIZED");
    }

    // 2. Permission check
    const allowed = await hasPermission(
      roleId,
      "sales_orders",
      "view"
    );

    if (!allowed) {
      throw new Error("FORBIDDEN");
    }

    // 3. Read filters
    const sp = new URL(req.url).searchParams;

    const isDate = (value) =>
      /^\d{4}-\d{2}-\d{2}$/.test(value || "");

    const from = isDate(sp.get("from"))
      ? sp.get("from")
      : today();

    const to = isDate(sp.get("to"))
      ? sp.get("to")
      : from;

    const items = sp
      .getAll("item")
      .map(Number)
      .filter((value) => Number.isInteger(value) && value > 0);

    const cats = sp
      .getAll("category")
      .filter(Boolean);

    const locs = sp
      .getAll("location")
      .map(Number)
      .filter((value) => Number.isInteger(value) && value > 0);

    if (from > to) {
      return NextResponse.json(
        { success: false, message: "From Date cannot be greater than To Date." },
        { status: 400 }
      );
    }

    // 4. Base date and company condition
    const dateWhere = `
      WHERE so.company_id = $1
        AND so.transaction_date::date BETWEEN $2::date AND $3::date
    `;

    // 5. Apply selected filters
    const params = [companyId, from, to];
    let rowWhere = dateWhere;

    if (items.length) {
      params.push(items);
      rowWhere += ` AND soi.product_id = ANY($${params.length}::int[])`;
    }

    if (cats.length) {
      params.push(cats);
      rowWhere += ` AND p.category = ANY($${params.length}::text[])`;
    }

    if (locs.length) {
      params.push(locs);
      rowWhere += ` AND so.warehouse_id = ANY($${params.length}::int[])`;
    }

    // 6. Main report rows
    const rowsSql = `
      SELECT
        so.order_id,
        so.order_number,
        so.transaction_date AS so_date,
        so.status,
        so.document_status,

        so.customer_id,
        c.customer_name AS customer,

        so.warehouse_id,
        w.warehouse_name AS location,

        soi.product_id,
        COALESCE(
          NULLIF(soi.item_name, ''),
          p.product_name
        ) AS item,

        COALESCE(
          NULLIF(soi.item_description, ''),
          p.description,
          p.product_name
        ) AS item_description,

        COALESCE(soi.uom, p.unit) AS uom,

        COALESCE(soi.quantity, 0)::float8 AS quantity,

        COALESCE(soi.item_balance, 0)::float8 AS store_balance

      ${BASE_FROM}
      ${rowWhere}

      ORDER BY
        so.transaction_date,
        so.order_number,
        c.customer_name,
        item
    `;

    // 7. Dropdown facet query
    const facet = (id, label, extraWhere = "") => `
      SELECT
        ${id} AS id,
        ${label} AS label,
        COUNT(DISTINCT so.order_id)::int AS count

      ${BASE_FROM}
      ${dateWhere}
      ${extraWhere}

      GROUP BY ${id}, ${label}
      ORDER BY count DESC, label
    `;

    const facetParams = [companyId, from, to];

    // 8. Fetch report and dropdown data
    const [rows, fItems, fCats, fLocs] = await Promise.all([
      pool.query(rowsSql, params),

      pool.query(
        facet(
          "soi.product_id",
          "COALESCE(NULLIF(soi.item_name, ''), p.product_name)",
          "AND soi.product_id IS NOT NULL"
        ),
        facetParams
      ),

      pool.query(
        facet(
          "p.category",
          "p.category",
          "AND p.category IS NOT NULL AND p.category <> ''"
        ),
        facetParams
      ),

      pool.query(
        facet(
          "so.warehouse_id",
          "w.warehouse_name",
          "AND so.warehouse_id IS NOT NULL"
        ),
        facetParams
      )
    ]);

    // 9. Return response
    return NextResponse.json({
      rows: rows.rows,
      facets: {
        items: fItems.rows,
        categories: fCats.rows,
        locations: fLocs.rows
      }
    });

  } catch (error) {
    return errorResponse(error);
  }
}
