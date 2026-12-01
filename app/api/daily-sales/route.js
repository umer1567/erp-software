import { NextResponse } from 'next/server';
import pool from '@/lib/db';

const BASE_FROM = `
  FROM sales_invoice_items ii
  JOIN sales_invoices i          ON i.invoice_id    = ii.invoice_id
  LEFT JOIN customers c          ON c.customer_id   = i.customer_id
  LEFT JOIN products p           ON p.product_id    = ii.product_id
  LEFT JOIN warehouses w         ON w.warehouse_id  = i.warehouse_id
`;

const today = () => new Date().toLocaleDateString('en-CA');

export async function GET(req) {
  try {
    const sp = new URL(req.url).searchParams;
       const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
    const from = isDate(sp.get('from')) ? sp.get('from') : today();
    const to = isDate(sp.get('to')) ? sp.get('to') : from;
    const items = sp.getAll('item').map(Number).filter(Boolean);
    const cats = sp.getAll('category').filter(Boolean);
    const locs = sp.getAll('location').map(Number).filter(Boolean);

    const params = [from, to];
    let dateWhere = `WHERE i.invoice_date BETWEEN $1 AND $2`;
    let rowWhere = dateWhere;
    if (items.length) { params.push(items); rowWhere += ` AND ii.product_id = ANY($${params.length}::int[])`; }
    if (cats.length)  { params.push(cats);  rowWhere += ` AND p.category = ANY($${params.length}::text[])`; }
    if (locs.length)  { params.push(locs);  rowWhere += ` AND i.warehouse_id = ANY($${params.length}::int[])`; }

    const rowsSql = `
      SELECT
        c.customer_name                         AS customer,
        i.invoice_id,
        i.invoice_number                        AS transaction_number,
        i.invoice_date                          AS trandate,
        p.product_name                          AS item,
        COALESCE(p.description, p.product_name) AS item_description,
        ii.quantity::float8                     AS quantity,
        p.unit                                  AS uom,
        ii.unit_price::float8                   AS unit_price,
        ii.line_total::float8                   AS gross_amount,
        CASE
          WHEN i.balance_amount <= 0 THEN 'Fully Paid'
          WHEN i.paid_amount > 0     THEN 'Partially Paid'
          ELSE 'Pending Payment'
        END                                     AS document_status
      ${BASE_FROM}
      ${rowWhere}
      ORDER BY c.customer_name, i.invoice_date, i.invoice_number`;

    const facet = (id, label, extraWhere = '') => `
      SELECT ${id} AS id, ${label} AS label, COUNT(DISTINCT i.invoice_id)::int AS count
      ${BASE_FROM} ${dateWhere} ${extraWhere}
      GROUP BY ${id}, ${label} ORDER BY count DESC, label`;

    const dateParams = [from, to];
    const [rows, fItems, fCats, fLocs] = await Promise.all([
      pool.query(rowsSql, params),
      pool.query(facet('ii.product_id', 'p.product_name', 'AND ii.product_id IS NOT NULL'), dateParams),
      pool.query(facet('p.category', 'p.category', "AND p.category IS NOT NULL AND p.category <> ''"), dateParams),
      pool.query(facet('i.warehouse_id', 'w.warehouse_name', 'AND i.warehouse_id IS NOT NULL'), dateParams),
    ]);

    return NextResponse.json({
      rows: rows.rows,
      facets: { items: fItems.rows, categories: fCats.rows, locations: fLocs.rows },
    });
  } catch (err) {
    console.error('daily-sales report error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
   