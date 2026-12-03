import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(req) {
  try {
    const sp = new URL(req.url).searchParams;

    // Dropdown lists
    if (sp.get('facets')) {
      const [reps, routes, locs] = await Promise.all([
        pool.query(`SELECT DISTINCT sales_rep AS id, sales_rep AS name FROM customers WHERE COALESCE(sales_rep,'') <> '' ORDER BY 1`),
        pool.query(`SELECT DISTINCT route AS id, route AS name FROM customers WHERE COALESCE(route,'') <> '' ORDER BY 1`),
        pool.query(`SELECT warehouse_id AS id, warehouse_name AS name FROM warehouses ORDER BY warehouse_name`),
      ]);
      return NextResponse.json({ salesReps: reps.rows, routes: routes.rows, locations: locs.rows });
    }

    const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
    const date = isDate(sp.get('date')) ? sp.get('date') : new Date().toLocaleDateString('en-CA');
    const salesRep = sp.get('salesRep') || null;
    const route = sp.get('route') || null;
    const location = Number(sp.get('location')) || null;
    const zeroAllow = sp.get('zeroAllow') === 'true';

    const sql = `
      SELECT
        c.customer_id,
        c.customer_type,
        c.sales_rep,
        c.customer_name,
        c.city,
        (COALESCE(c.opening_balance, 0) + b.bal)::float8 AS closing_balance
      FROM customers c
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(i.balance_amount), 0) AS bal
        FROM sales_invoices i
        WHERE i.customer_id = c.customer_id
          AND i.invoice_date <= $1
          AND ($2::int IS NULL OR i.warehouse_id = $2)
      ) b ON true
      WHERE ($3::boolean OR (COALESCE(c.opening_balance, 0) + b.bal) <> 0)
        AND ($4::text IS NULL OR c.sales_rep = $4)
        AND ($5::text IS NULL OR c.route = $5)
      ORDER BY c.customer_name`;

    const { rows } = await pool.query(sql, [date, location, zeroAllow, salesRep, route]);
    return NextResponse.json({ rows });
  } catch (err) {
    console.error('customer-closing-report error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}