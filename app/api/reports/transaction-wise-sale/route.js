
import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getTenantContext } from "@/lib/tenant";

export async function GET(req) {
  const { searchParams } = new URL(req.url);

  try {
    // CENTRAL DATABASE: CUSTOMER DROPDOWN
    if (searchParams.get("list") === "customers") {
      const { rows } = await pool.query(`
        SELECT
          customer_id,
          customer_code,
          customer_name
        FROM public.customers
        ORDER BY customer_name
      `);

      return NextResponse.json({ customers: rows });
    }

    // TENANT DATABASE: SALES REPORT
    const { db } = await getTenantContext();

    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const customerCode = searchParams.get("customer") || null;

    if (!from || !to) {
      return NextResponse.json(
        { error: "From date and To date are required." },
        { status: 400 }
      );
    }

    const { rows } = await db.query(
      `SELECT * FROM (
         SELECT
           c.customer_name AS customer,
           si.invoice_number AS transaction_number,
           si.invoice_date AS trandate,
           si.status AS document_status,
           COALESCE(si.subtotal, 0)::float AS exc_tax_amount,
           COALESCE(si.tax, 0)::float AS tax_amount,
           COALESCE(si.discount, 0)::float AS discount_amount,
           COALESCE(si.total_amount, 0)::float AS inc_tax_amount
         FROM sales_invoices si
         JOIN customers c
           ON c.customer_id = si.customer_id
         WHERE si.invoice_date::date BETWEEN $1 AND $2
           AND (
             $3::text IS NULL
             OR c.customer_code::text = $3::text
           )

         UNION ALL

         SELECT
           c.customer_name AS customer,
           sr.return_number AS transaction_number,
           sr.return_date AS trandate,
           NULL AS document_status,
           (-COALESCE(sr.total_amount, 0))::float AS exc_tax_amount,
           0::float AS tax_amount,
           0::float AS discount_amount,
           (-COALESCE(sr.total_amount, 0))::float AS inc_tax_amount
         FROM sales_returns sr
         JOIN customers c
           ON c.customer_id = sr.customer_id
         WHERE sr.return_date::date BETWEEN $1 AND $2
           AND LOWER(COALESCE(sr.status, '')) NOT IN ('cancelled', 'void')
           AND (
             $3::text IS NULL
             OR c.customer_code::text = $3::text
           )
       ) t
       ORDER BY customer, trandate, transaction_number`,
      [from, to, customerCode]
    );

    return NextResponse.json({ rows });
  } catch (error) {
    console.error("Transaction Wise Sale Report API Error:", error);

    return NextResponse.json(
      { error: error.message || "Failed to load report." },
      { status: 500 }
    );
  }
}
