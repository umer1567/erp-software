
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

const PERMISSION_KEY = "date_wise_sale_order_planning";

function errorResponse(error) {
  console.error("DATE WISE SALE ORDER PLANNING API ERROR:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      {
        success: false,
        message: "Please sign in to continue.",
      },
      { status: 401 }
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      {
        success: false,
        message: "You do not have permission to perform this action.",
      },
      { status: 403 }
    );
  }

  return NextResponse.json(
    {
      success: false,
      message:
        error.message ||
        "Unable to load Sale Order Planning report.",
    },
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

    // 2. Independent report permission check
    const allowed = await hasPermission(
      roleId,
      PERMISSION_KEY,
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

    // Product IDs
    const products = sp
      .getAll("product")
      .map(Number)
      .filter(
        (value) =>
          Number.isInteger(value) && value > 0
      );

    // Categories
    const cats = sp
      .getAll("category")
      .filter(Boolean);

    // Warehouse IDs
    const locs = sp
      .getAll("location")
      .map(Number)
      .filter(
        (value) =>
          Number.isInteger(value) && value > 0
      );

    if (from > to) {
      return NextResponse.json(
        {
          success: false,
          message:
            "From Date cannot be greater than To Date.",
        },
        { status: 400 }
      );
    }

    // 4. Company and date condition for report rows
    const dateWhere = `
      WHERE so.company_id = $1
        AND so.transaction_date::date
            BETWEEN $2::date AND $3::date
    `;

    // 5. Apply selected report filters
    const params = [companyId, from, to];
    let rowWhere = dateWhere;

    if (products.length) {
      params.push(products);

      rowWhere += `
        AND soi.product_id = ANY($${params.length}::int[])
      `;
    }

    if (cats.length) {
      params.push(cats);

      rowWhere += `
        AND p.category = ANY($${params.length}::text[])
      `;
    }

    if (locs.length) {
      params.push(locs);

      rowWhere += `
        AND so.warehouse_id = ANY($${params.length}::int[])
      `;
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

        COALESCE(
          soi.quantity,
          0
        )::float8 AS quantity,

        COALESCE(
          soi.item_balance,
          0
        )::float8 AS store_balance

      ${BASE_FROM}
      ${rowWhere}

      ORDER BY
        so.transaction_date,
        so.order_number,
        c.customer_name,
        item
    `;

    // 7. Product dropdown
    // Uses the product master, not the report date range.
    const productsSql = `
      SELECT
        p.product_id AS id,
        p.product_name AS label,
        COUNT(DISTINCT soi.order_id)::int AS count

      FROM products p

      LEFT JOIN sales_order_items soi
        ON soi.product_id = p.product_id

      GROUP BY
        p.product_id,
        p.product_name

      ORDER BY
        p.product_name
    `;

    // 8. Category dropdown
    const categoriesSql = `
      SELECT
        p.category AS id,
        p.category AS label,
        COUNT(DISTINCT soi.order_id)::int AS count

      FROM products p

      LEFT JOIN sales_order_items soi
        ON soi.product_id = p.product_id

      WHERE
        p.category IS NOT NULL
        AND TRIM(p.category) <> ''

      GROUP BY
        p.category

      ORDER BY
        p.category
    `;

    // 9. Location dropdown
    // Uses the warehouse master.
    const locationsSql = `
      SELECT
        w.warehouse_id AS id,
        w.warehouse_name AS label,
        COUNT(DISTINCT so.order_id)::int AS count

      FROM warehouses w

      LEFT JOIN sales_orders so
        ON so.warehouse_id = w.warehouse_id

      GROUP BY
        w.warehouse_id,
        w.warehouse_name

      ORDER BY
        w.warehouse_name
    `;

    // 10. Fetch report and dropdown data
    const [
      rows,
      fProducts,
      fCategories,
      fLocations,
    ] = await Promise.all([
      pool.query(rowsSql, params),

      pool.query(productsSql),

      pool.query(categoriesSql),

      pool.query(locationsSql),
    ]);

    // 11. Return response
    return NextResponse.json({
      success: true,

      rows: rows.rows,

      facets: {
        products: fProducts.rows,
        categories: fCategories.rows,
        locations: fLocations.rows,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
