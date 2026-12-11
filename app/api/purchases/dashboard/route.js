import { NextResponse } from "next/server";
import {
  getTenantContext,
  unauthorizedResponse,
  attachUserNames,
} from "@/lib/tenant";

export async function GET() {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;

    // Card: Open orders (real)
    const openOrdersResult = await db.query(`
      SELECT COUNT(*) AS count,
             COALESCE(SUM(grand_total), 0) AS value
      FROM purchase_orders
      WHERE status = 'APPROVED'
        AND deleted_at IS NULL
    `);
    const openOrders = {
      count: Number(openOrdersResult.rows[0].count),
      value: Number(openOrdersResult.rows[0].value),
    };

    // Card: Below reorder level (real)
    const belowReorderResult = await db.query(`
      SELECT COUNT(*) AS count
      FROM (
        SELECT p.product_id
        FROM products p
        LEFT JOIN stock s ON s.product_id = p.product_id
        WHERE p.is_active = true
        GROUP BY p.product_id, p.minimum_stock
        HAVING COALESCE(SUM(s.quantity), 0) < p.minimum_stock
      ) AS low_products
    `);
    const belowReorder = {
      count: Number(belowReorderResult.rows[0].count),
    };

       // Card: Current month (real) - purchase invoices, APPROVED only
    const currentMonthResult = await db.query(`
      SELECT
        to_char(CURRENT_DATE, 'Mon YYYY') AS label,
        COALESCE(SUM(total_amount) FILTER (
          WHERE purchase_date >= date_trunc('month', CURRENT_DATE)
            AND purchase_date <  date_trunc('month', CURRENT_DATE) + INTERVAL '1 month'
        ), 0) AS this_month,
        COALESCE(SUM(total_amount) FILTER (
          WHERE purchase_date >= date_trunc('month', CURRENT_DATE) - INTERVAL '1 month'
            AND purchase_date <  date_trunc('month', CURRENT_DATE)
        ), 0) AS last_month
      FROM purchases
      WHERE document_status = 'APPROVED'
    `);
    const currentMonth = {
      label: currentMonthResult.rows[0].label,
      value: Number(currentMonthResult.rows[0].this_month),
      lastMonth: Number(currentMonthResult.rows[0].last_month),
    };

    // Card: Late deliveries (real)
    const lateDeliveriesCardResult = await db.query(`
      SELECT COUNT(*) AS count,
             COALESCE(SUM(grand_total), 0) AS value
      FROM purchase_orders
      WHERE status = 'APPROVED'
        AND deleted_at IS NULL
        AND expected_delivery_date < CURRENT_DATE
    `);
    const lateDeliveriesCard = {
      count: Number(lateDeliveriesCardResult.rows[0].count),
      value: Number(lateDeliveriesCardResult.rows[0].value),
    };

    // Table: Late deliveries (real)
    const lateDeliveriesResult = await db.query(`
      SELECT po.purchase_order_number AS "order",
             s.supplier_name AS supplier,
             to_char(po.expected_delivery_date, 'YYYY-MM-DD') AS due,
             po.grand_total AS open_value
      FROM purchase_orders po
      LEFT JOIN suppliers s ON s.supplier_id = po.supplier_id
      WHERE po.status = 'APPROVED'
        AND po.deleted_at IS NULL
        AND po.expected_delivery_date < CURRENT_DATE
      ORDER BY po.expected_delivery_date ASC, po.purchase_order_id ASC
      LIMIT 10
    `);
    const lateDeliveries = lateDeliveriesResult.rows.map((row) => ({
      order: row.order,
      supplier: row.supplier || "-",
      due: row.due,
      openValue: Number(row.open_value),
    }));

    // Card: Waiting for approval (real)
    const waitingApprovalCardResult = await db.query(`
      SELECT COUNT(*) AS count,
             COALESCE(SUM(grand_total), 0) AS value
      FROM purchase_orders
      WHERE status = 'PENDING'
        AND deleted_at IS NULL
    `);
    const waitingApprovalCard = {
      count: Number(waitingApprovalCardResult.rows[0].count),
      value: Number(waitingApprovalCardResult.rows[0].value),
    };

    // Table: Waiting for approval (real)
    const waitingApprovalResult = await db.query(`
      SELECT po.purchase_order_number AS "order",
             s.supplier_name AS supplier,
             po.created_by,
             po.grand_total AS net_amount
      FROM purchase_orders po
      LEFT JOIN suppliers s ON s.supplier_id = po.supplier_id
      WHERE po.status = 'PENDING'
        AND po.deleted_at IS NULL
      ORDER BY po.order_date DESC, po.purchase_order_id DESC
      LIMIT 10
    `);
    await attachUserNames(waitingApprovalResult.rows, {
      created_by: "raised_by_name",
    });
    const waitingApproval = waitingApprovalResult.rows.map((row) => ({
      order: row.order,
      supplier: row.supplier || "-",
      raisedBy: row.raised_by_name || "-",
      netAmount: Number(row.net_amount),
    }));

       // Chart: Purchase invoices, last 12 months
    const purchasesByMonthResult = await db.query(`
      SELECT to_char(m.month_start, 'Mon') AS month,
             COALESCE(SUM(p.total_amount), 0) AS total
      FROM generate_series(
             date_trunc('month', CURRENT_DATE::timestamp) - INTERVAL '11 months',
             date_trunc('month', CURRENT_DATE::timestamp),
             INTERVAL '1 month'
           ) AS m(month_start)
      LEFT JOIN purchases p
        ON date_trunc('month', p.purchase_date::timestamp) = m.month_start
       AND p.document_status = 'APPROVED'
      GROUP BY m.month_start
      ORDER BY m.month_start
    `);
    const purchasesByMonth = purchasesByMonthResult.rows.map((row) => ({
      month: row.month,
      total: Number(row.total),
    }));

    // Chart: Top suppliers, last 12 months
    const topSuppliersResult = await db.query(`
      SELECT s.supplier_name AS name,
             SUM(p.total_amount) AS total
      FROM purchases p
      JOIN suppliers s ON s.supplier_id = p.supplier_id
      WHERE p.document_status = 'APPROVED'
        AND p.purchase_date >= date_trunc('month', CURRENT_DATE) - INTERVAL '11 months'
      GROUP BY s.supplier_id, s.supplier_name
      ORDER BY total DESC
      LIMIT 5
    `);
    const topSuppliers = topSuppliersResult.rows.map((row) => ({
      name: row.name,
      total: Number(row.total),
    }));

    // Card + Table: Received, not billed (real)
    let receivedNotBilledCard = { count: 0, value: 0 };
    let receivedNotBilled = [];
    try {
      const receivedNotBilledResult = await db.query(`
        SELECT po.purchase_order_number AS "order",
               s.supplier_name AS supplier,
               COUNT(iri.item_receipt_item_id) AS lines,
               COALESCE(SUM(iri.line_total), 0) AS amount
        FROM item_receipts ir
        JOIN purchase_orders po
          ON po.purchase_order_id = ir.purchase_order_id
        LEFT JOIN suppliers s
          ON s.supplier_id = po.supplier_id
        JOIN item_receipt_items iri
          ON iri.item_receipt_id = ir.item_receipt_id
        WHERE ir.status = 'APPROVED'
          AND ir.deleted_at IS NULL
          AND ir.purchase_order_id IS NOT NULL
          AND NOT EXISTS (
            SELECT 1
            FROM purchases pu
            WHERE pu.item_receipt_id = ir.item_receipt_id
          )
        GROUP BY po.purchase_order_id, po.purchase_order_number, s.supplier_name
        ORDER BY amount DESC
      `);
      const allRows = receivedNotBilledResult.rows.map((row) => ({
        order: row.order,
        supplier: row.supplier || "-",
        lines: Number(row.lines),
        amount: Number(row.amount),
      }));
      receivedNotBilledCard = {
        count: allRows.length,
        value: allRows.reduce((sum, r) => sum + r.amount, 0),
      };
      receivedNotBilled = allRows.slice(0, 10);
    } catch (err) {
      console.error("RECEIVED NOT BILLED ERROR:", err.message);
    }

    // Card + Table: Unpaid supplier invoices and ageing (real)
    // Sirf APPROVED invoices jin ka balance baaqi hai. Age purchase_date se.
    let unpaidInvoices = { count: 0, value: 0 };
    let unpaidByAge = [
      { age: "0-30", invoices: 0, owed: 0 },
      { age: "31-60", invoices: 0, owed: 0 },
      { age: "61-90", invoices: 0, owed: 0 },
      { age: "Over 90", invoices: 0, owed: 0 },
    ];
    try {
      const unpaidResult = await db.query(`
        SELECT
          COUNT(*) AS total_count,
          COALESCE(SUM(owed), 0) AS total_owed,
          COUNT(*) FILTER (WHERE age_days <= 30) AS c1,
          COALESCE(SUM(owed) FILTER (WHERE age_days <= 30), 0) AS o1,
          COUNT(*) FILTER (WHERE age_days BETWEEN 31 AND 60) AS c2,
          COALESCE(SUM(owed) FILTER (WHERE age_days BETWEEN 31 AND 60), 0) AS o2,
          COUNT(*) FILTER (WHERE age_days BETWEEN 61 AND 90) AS c3,
          COALESCE(SUM(owed) FILTER (WHERE age_days BETWEEN 61 AND 90), 0) AS o3,
          COUNT(*) FILTER (WHERE age_days > 90) AS c4,
          COALESCE(SUM(owed) FILTER (WHERE age_days > 90), 0) AS o4
        FROM (
          SELECT (total_amount - COALESCE(paid_amount, 0)) AS owed,
                 (CURRENT_DATE - purchase_date) AS age_days
          FROM purchases
          WHERE document_status = 'APPROVED'
            AND (total_amount - COALESCE(paid_amount, 0)) > 0
        ) AS unpaid
      `);
      const u = unpaidResult.rows[0];
      unpaidInvoices = {
        count: Number(u.total_count),
        value: Number(u.total_owed),
      };
      unpaidByAge = [
        { age: "0-30", invoices: Number(u.c1), owed: Number(u.o1) },
        { age: "31-60", invoices: Number(u.c2), owed: Number(u.o2) },
        { age: "61-90", invoices: Number(u.c3), owed: Number(u.o3) },
        { age: "Over 90", invoices: Number(u.c4), owed: Number(u.o4) },
      ];
    } catch (err) {
      console.error("UNPAID INVOICES ERROR:", err.message);
    }

    const data = {
      success: true,
      cards: {
        openOrders,
        lateDeliveries: lateDeliveriesCard,
        waitingApproval: waitingApprovalCard,
        receivedNotBilled: receivedNotBilledCard,
        unpaidInvoices,
        currentMonth,
        belowReorder,
      },
      purchasesByMonth,
      topSuppliers,
      lateDeliveries,
      receivedNotBilled,
      waitingApproval,
      unpaidByAge,
    };

    return NextResponse.json(data);
  } catch (error) {
    console.error("PURCHASE DASHBOARD ERROR:", error);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}