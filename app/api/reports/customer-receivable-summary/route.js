import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);

    const fromDate = searchParams.get("fromDate");
    const toDate = searchParams.get("toDate");
    const customerIdValue = searchParams.get("customerId");

    const customerId = customerIdValue
      ? Number(customerIdValue)
      : null;

    if (!fromDate || !toDate) {
      return NextResponse.json(
        { success: false, message: "From Date and To Date are required." },
        { status: 400 }
      );
    }

    if (fromDate > toDate) {
      return NextResponse.json(
        { success: false, message: "From Date cannot be greater than To Date." },
        { status: 400 }
      );
    }

    if (
      customerId !== null &&
      (!Number.isSafeInteger(customerId) || customerId <= 0)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid Customer." },
        { status: 400 }
      );
    }

    const customersResult = await pool.query(`
      SELECT customer_id, customer_name
      FROM customers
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
          FROM sales_invoices si
          WHERE si.customer_id = c.customer_id
            AND si.invoice_date < $1
        ), 0)
        - COALESCE((
          SELECT SUM(sp.amount)
          FROM sales_payments sp
          WHERE sp.customer_id = c.customer_id
            AND sp.payment_date < $1
        ), 0) AS opening_balance,

        COALESCE((
          SELECT SUM(si.total_amount)
          FROM sales_invoices si
          WHERE si.customer_id = c.customer_id
            AND si.invoice_date >= $1
            AND si.invoice_date <= $2
        ), 0) AS invoice,

        COALESCE((
          SELECT SUM(sp.amount)
          FROM sales_payments sp
          WHERE sp.customer_id = c.customer_id
            AND sp.payment_date >= $1
            AND sp.payment_date <= $2
        ), 0) AS receipts

      FROM customers c
      WHERE ($3::int IS NULL OR c.customer_id = $3)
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
    });
  } catch (error) {
    console.error("CUSTOMER RECEIVABLE SUMMARY ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate Customer Receivable Summary.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}