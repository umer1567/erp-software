
import { NextResponse } from "next/server";
import {
  getTenantContext,
  unauthorizedResponse,
} from "@/lib/tenant";
import { hasPermission } from "@/lib/permissions";
import pool from "@/lib/db";

const PERMISSION_KEY = "customer_receivable_summary";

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

export async function GET(request) {
  try {
    const context = await getTenantContext();

    if (!context) {
      return unauthorizedResponse();
    }

    const { user } = context;
    const roleId = user.roleId ?? user.role_id;

    if (!roleId) {
      return NextResponse.json(
        {
          success: false,
          message: "A valid user role is required.",
        },
        { status: 403 }
      );
    }

    const permissions = await getReportPermissions(roleId);

    if (!permissions.canView) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You do not have permission to view Customer Receivable Summary.",
          permissions,
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const fromDate = searchParams.get("fromDate");
    const toDate = searchParams.get("toDate");
    const customerIdValue = searchParams.get("customerId");

    const customerId = customerIdValue
      ? Number(customerIdValue)
      : null;

    if (!isValidDate(fromDate) || !isValidDate(toDate)) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide valid From Date and To Date.",
          permissions,
        },
        { status: 400 }
      );
    }

    if (fromDate > toDate) {
      return NextResponse.json(
        {
          success: false,
          message: "From Date cannot be greater than To Date.",
          permissions,
        },
        { status: 400 }
      );
    }

    if (
      customerId !== null &&
      (!Number.isSafeInteger(customerId) || customerId <= 0)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Customer.",
          permissions,
        },
        { status: 400 }
      );
    }

    const customersResult = await pool.query(`
      SELECT
        customer_id,
        customer_name
      FROM public.customers
      ORDER BY customer_name ASC
    `);

    const result = await pool.query(
      `
      SELECT
        c.customer_id,
        c.customer_code,
        c.customer_name,

        COALESCE(c.opening_balance, 0)
        + COALESCE((
          SELECT SUM(si.total_amount)
          FROM public.sales_invoices si
          WHERE si.customer_id = c.customer_id
            AND si.invoice_date < $1
        ), 0)
        - COALESCE((
          SELECT SUM(sp.amount)
          FROM public.sales_payments sp
          WHERE sp.customer_id = c.customer_id
            AND sp.payment_date < $1
        ), 0) AS opening_balance,

        COALESCE((
          SELECT SUM(si.total_amount)
          FROM public.sales_invoices si
          WHERE si.customer_id = c.customer_id
            AND si.invoice_date >= $1
            AND si.invoice_date <= $2
        ), 0) AS invoice,

        COALESCE((
          SELECT SUM(sp.amount)
          FROM public.sales_payments sp
          WHERE sp.customer_id = c.customer_id
            AND sp.payment_date >= $1
            AND sp.payment_date <= $2
        ), 0) AS receipts

      FROM public.customers c

      WHERE (
        $3::int IS NULL
        OR c.customer_id = $3
      )

      ORDER BY c.customer_name ASC
      `,
      [fromDate, toDate, customerId]
    );

    const rows = result.rows.map((customer) => {
      const opening = Number(customer.opening_balance || 0);
      const invoice = Number(customer.invoice || 0);
      const receipts = Number(customer.receipts || 0);

      return {
        customer_id: customer.customer_id,
        customer_code: customer.customer_code,
        customer_name: customer.customer_name,
        opening_balance: opening,
        invoice,
        receipts,
        credit_notes: 0,
        journal_entry: 0,
        others: 0,
        closing_balance: opening + invoice - receipts,
      };
    });

    const totals = rows.reduce(
      (sum, row) => {
        sum.opening_balance += row.opening_balance;
        sum.invoice += row.invoice;
        sum.receipts += row.receipts;
        sum.credit_notes += row.credit_notes;
        sum.journal_entry += row.journal_entry;
        sum.others += row.others;
        sum.closing_balance += row.closing_balance;

        return sum;
      },
      {
        opening_balance: 0,
        invoice: 0,
        receipts: 0,
        credit_notes: 0,
        journal_entry: 0,
        others: 0,
        closing_balance: 0,
      }
    );

    return NextResponse.json({
      success: true,
      from_date: fromDate,
      to_date: toDate,
      customers: customersResult.rows,
      rows,
      totals,
      permissions,
    });
  } catch (error) {
    console.error(
      "CUSTOMER RECEIVABLE SUMMARY ERROR:",
      error
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate Customer Receivable Summary.",
        error:
          process.env.NODE_ENV === "development"
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}
