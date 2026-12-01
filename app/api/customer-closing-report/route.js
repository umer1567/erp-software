
import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";
import { hasPermission } from "@/lib/permissions";
import pool from "@/lib/db";

const PERMISSION_KEY = "customer_closing_report";

async function getReportPermissions(roleId) {
  const [canView, canCreate, canUpdate, canDelete] =
    await Promise.all([
      hasPermission(roleId, PERMISSION_KEY, "view"),
      hasPermission(roleId, PERMISSION_KEY, "create"),
      hasPermission(roleId, PERMISSION_KEY, "update"),
      hasPermission(roleId, PERMISSION_KEY, "delete"),
    ]);

  return {
    canView: Boolean(canView),
    canCreate: Boolean(canCreate),
    canUpdate: Boolean(canUpdate),
    canDelete: Boolean(canDelete),
  };
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export async function GET(req) {
  try {
    // Authentication and permission context.
    const context = await getTenantContext();

    if (!context) {
      return unauthorizedResponse();
    }

    const { user } = context;

    const roleId = user.roleId ?? user.role_id;
    const companyId = Number(
      context.companyId ?? user.companyId ?? user.company_id
    );

    const permissions = await getReportPermissions(roleId);

    if (!permissions.canView) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You do not have permission to view Customer Closing Report.",
          permissions,
        },
        { status: 403 }
      );
    }

    if (!Number.isInteger(companyId) || companyId <= 0) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid company is required.",
        },
        { status: 400 }
      );
    }

    const sp = new URL(req.url).searchParams;

    // --------------------------------------------------
    // LOCATION DROPDOWN
    // Read locations from central erp_system database.
    // --------------------------------------------------

    if (sp.get("facets") === "1") {
      const result = await pool.query(`
        SELECT DISTINCT
          BTRIM(location) AS id,
          BTRIM(location) AS name
        FROM public.warehouses
        WHERE COALESCE(is_active, TRUE) = TRUE
          AND NULLIF(BTRIM(location), '') IS NOT NULL
        ORDER BY name ASC
      `);

      return NextResponse.json({
        success: true,
        locations: result.rows,
        permissions,
      });
    }

    // --------------------------------------------------
    // REPORT FILTERS
    // --------------------------------------------------

    const date = sp.get("date");
    const location = sp.get("location")?.trim() || null;
    const zeroAllow = sp.get("zeroAllow") === "true";

    if (!isValidDate(date)) {
      return NextResponse.json(
        {
          success: false,
          error: "Please select a valid report date.",
          permissions,
        },
        { status: 400 }
      );
    }

    // --------------------------------------------------
    // CUSTOMER CLOSING REPORT
    // Read report data from central erp_system database.
    // Restrict invoices to the logged-in company.
    // --------------------------------------------------

    const sql = `
      
SELECT
  c.customer_id,
  c.customer_code,
  c.customer_name,
  c.address,

  (
    COALESCE(c.opening_balance, 0)
    + COALESCE(b.invoice_balance, 0)
  )::numeric AS closing_balance

FROM public.customers c

LEFT JOIN LATERAL (
  SELECT
    COALESCE(SUM(i.balance_amount), 0) AS invoice_balance

  FROM public.sales_invoices i

  INNER JOIN public.warehouses w
    ON w.warehouse_id = i.warehouse_id

  WHERE i.customer_id = c.customer_id
    AND i.invoice_date <= $1::date
    AND (
      $2::text IS NULL
      OR BTRIM(w.location) = $2
    )
) b ON TRUE

WHERE
  (
    $3::boolean = TRUE
    OR (
      COALESCE(c.opening_balance, 0)
      + COALESCE(b.invoice_balance, 0)
    ) <> 0
  )

  AND (
    $2::text IS NULL
    OR EXISTS (
      SELECT 1
      FROM public.sales_invoices si

      INNER JOIN public.warehouses sw
        ON sw.warehouse_id = si.warehouse_id

      WHERE si.customer_id = c.customer_id
        AND si.invoice_date <= $1::date
        AND BTRIM(sw.location) = $2
    )
  )

ORDER BY c.customer_name ASC

    `;

    const result = await pool.query(sql, [
  date,
  location,
  zeroAllow,
]);

    return NextResponse.json({
      success: true,
      rows: result.rows,
      permissions,
    });

  } catch (error) {
    console.error(
      "CUSTOMER CLOSING REPORT ERROR:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        error: "Unable to generate Customer Closing Report.",
        details:
          process.env.NODE_ENV === "development"
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}
