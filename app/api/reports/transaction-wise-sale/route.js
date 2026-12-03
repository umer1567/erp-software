import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET(req) {
  const { searchParams } = new URL(req.url);

  try {
    // Customer dropdown ki list
    if (searchParams.get("list") === "customers") {
      const { rows } = await pool.query(
        `SELECT customer_id, customer_name FROM customers ORDER BY customer_name`
      );
      return NextResponse.json({ customers: rows });
    }

    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const customer = searchParams.get("customer") || null;

    if (!from || !to) {
      return NextResponse.json({ error: "from and to required" }, { status: 400 });
    }

    const { rows } = await pool.query(
      `SELECT * FROM (
         SELECT
           c.customer_name                    AS customer,
           si.invoice_number                  AS transaction_number,
           si.invoice_date                    AS trandate,
           si.status                          AS document_status,
           COALESCE(si.subtotal, 0)::float    AS exc_tax_amount,
           COALESCE(si.tax, 0)::float         AS tax_amount,
           COALESCE(si.discount, 0)::float    AS discount_amount,
           COALESCE(si.total_amount, 0)::float AS inc_tax_amount
         FROM sales_invoices si
         JOIN customers c ON c.customer_id = si.customer_id
         WHERE si.invoice_date::date BETWEEN $1 AND $2
           AND ($3::text IS NULL OR si.customer_id::text = $3::text)

         UNION ALL

         SELECT
           c.customer_name                         AS customer,
           sr.return_number                        AS transaction_number,
           sr.return_date                          AS trandate,
           NULL                                    AS document_status,
           (-COALESCE(sr.total_amount, 0))::float  AS exc_tax_amount,
           0::float                                AS tax_amount,
           0::float                                AS discount_amount,
           (-COALESCE(sr.total_amount, 0))::float  AS inc_tax_amount
         FROM sales_returns sr
         JOIN customers c ON c.customer_id = sr.customer_id
         WHERE sr.return_date::date BETWEEN $1 AND $2
           AND LOWER(sr.status) NOT IN ('cancelled', 'void')
           AND ($3::text IS NULL OR sr.customer_id::text = $3::text)
       ) t
       ORDER BY customer, trandate, transaction_number`,
      [from, to, customer]
    );
    return NextResponse.json({ rows });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}