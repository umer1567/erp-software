
import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export const dynamic = 'force-dynamic';

function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '');
}

function getMonths(from, to) {
  const months = [];
  const start = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);

  let year = start.getUTCFullYear();
  let month = start.getUTCMonth();

  while (
    year < end.getUTCFullYear() ||
    (year === end.getUTCFullYear() && month <= end.getUTCMonth())
  ) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}`;

    months.push({
      key,
      label: new Date(`${key}-01T00:00:00Z`)
        .toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
        .toUpperCase(),
    });

    month++;

    if (month > 11) {
      month = 0;
      year++;
    }
  }

  return months;
}

export async function GET(request) {
  try {
    const sp = new URL(request.url).searchParams;
    const currentDate = new Date().toLocaleDateString('en-CA');

    const from = isDate(sp.get('from'))
      ? sp.get('from')
      : `${currentDate.slice(0, 7)}-01`;

    const to = isDate(sp.get('to'))
      ? sp.get('to')
      : currentDate;

    if (from > to) {
      return NextResponse.json(
        { error: 'From Date cannot be greater than To Date.' },
        { status: 400 }
      );
    }

    // Fetch ALL customers independently of the report date range.
    const customersResult = await pool.query(`
      SELECT
        customer_id,
        customer_name
      FROM customers
      ORDER BY customer_name ASC
    `);

    const customers = customersResult.rows;

    const months = getMonths(from, to);

    // Fetch sales within the selected date range.
    const result = await pool.query(
      `
      SELECT
        c.customer_id,
        COALESCE(c.customer_name, 'Unknown Customer') AS customer,
        TO_CHAR(i.invoice_date, 'YYYY-MM') AS month_key,
        COALESCE(SUM(ii.line_total), 0)::float8 AS gross_amount
      FROM sales_invoice_items ii
      INNER JOIN sales_invoices i
        ON i.invoice_id = ii.invoice_id
      LEFT JOIN customers c
        ON c.customer_id = i.customer_id
      WHERE i.invoice_date >= $1::date
        AND i.invoice_date < ($2::date + INTERVAL '1 day')
      GROUP BY
        c.customer_id,
        c.customer_name,
        TO_CHAR(i.invoice_date, 'YYYY-MM')
      ORDER BY
        c.customer_name,
        month_key
      `,
      [from, to]
    );

    const customerMap = new Map();

    for (const record of result.rows) {
      const id = record.customer_id ?? 'unknown';

      if (!customerMap.has(id)) {
        const values = {};

        months.forEach((month) => {
          values[month.key] = 0;
        });

        customerMap.set(id, {
          customer_id: record.customer_id,
          customer: record.customer,
          months: values,
        });
      }

      customerMap.get(id).months[record.month_key] =
        Number(record.gross_amount) || 0;
    }

    const rows = Array.from(customerMap.values());

    const monthTotals = {};

    months.forEach((month) => {
      monthTotals[month.key] = rows.reduce(
        (sum, row) => sum + row.months[month.key],
        0
      );
    });

    const grandTotal = Object.values(monthTotals).reduce(
      (sum, amount) => sum + amount,
      0
    );

    return NextResponse.json({
      success: true,
      customers,
      months,
      rows,
      monthTotals,
      grandTotal,
    });
  } catch (error) {
    console.error('MONTH WISE SALE REPORT ERROR:', error);

    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 }
    );
  }
}
