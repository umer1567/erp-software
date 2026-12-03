import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const receiptId = searchParams.get("receipt_id");

    // Selected Receipt ke items (rate Purchase Order se auto-fill)
    if (receiptId) {
      const result = await pool.query(
        `SELECT
          l.receipt_line_id,
          l.product_id,
          p.product_name,
          l.received_quantity AS quantity,
          poi.rate
         FROM purchase_item_receipt_lines l
         LEFT JOIN products p ON p.product_id = l.product_id
         LEFT JOIN purchase_order_items poi
           ON poi.purchase_order_item_id = l.purchase_order_item_id
         WHERE l.receipt_id = $1
         ORDER BY l.receipt_line_id`,
        [receiptId]
      );

      return NextResponse.json({ success: true, items: result.rows });
    }

    const [receipts, invoices] = await Promise.all([
      // Sirf wo receipts jin ka invoice abhi nahi bana
      pool.query(`
        SELECT r.receipt_id, r.receipt_number, po.po_number
        FROM purchase_item_receipts r
        LEFT JOIN purchase_orders po
          ON po.purchase_order_id = r.purchase_order_id
        WHERE NOT EXISTS (
          SELECT 1 FROM purchase_invoices i
          WHERE i.receipt_id = r.receipt_id
        )
        ORDER BY r.receipt_id DESC
      `),

      pool.query(`
        SELECT i.purchase_invoice_id, i.invoice_number, i.invoice_date,
               i.total_amount, i.status, s.supplier_name
        FROM purchase_invoices i
        LEFT JOIN suppliers s ON s.supplier_id = i.supplier_id
        ORDER BY i.purchase_invoice_id DESC
      `),
    ]);

    return NextResponse.json({
      success: true,
      receipts: receipts.rows,
      invoices: invoices.rows,
    });
  } catch (error) {
    console.error("Purchase Invoice GET Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch invoice data" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      receipt_id,
      invoice_number,
      supplier_invoice_number,
      invoice_date,
      due_date,
      notes,
      items,
    } = body;

    if (!receipt_id || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Receipt aur items zaroori hain" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    transactionStarted = true;

    // Receipt se supplier nikalo, aur lock lagao taake double invoice na bane
    const receiptResult = await client.query(
      `SELECT r.receipt_id, po.supplier_id
       FROM purchase_item_receipts r
       JOIN purchase_orders po ON po.purchase_order_id = r.purchase_order_id
       WHERE r.receipt_id = $1
       FOR UPDATE OF r`,
      [receipt_id]
    );

    if (receiptResult.rows.length === 0) {
      throw new Error("Receipt nahi mili");
    }

    const existing = await client.query(
      `SELECT 1 FROM purchase_invoices WHERE receipt_id = $1`,
      [receipt_id]
    );

    if (existing.rows.length > 0) {
      throw new Error("Is Receipt ka invoice pehle se ban chuka hai");
    }

    const supplierId = receiptResult.rows[0].supplier_id;

    // Quantity database ki receipt lines se lo, sirf rate form se
    const linesResult = await client.query(
      `SELECT receipt_line_id, product_id, received_quantity
       FROM purchase_item_receipt_lines
       WHERE receipt_id = $1`,
      [receipt_id]
    );

    const lineMap = new Map(
      linesResult.rows.map((l) => [String(l.receipt_line_id), l])
    );

    const cleanItems = items.map((item) => {
      const line = lineMap.get(String(item.receipt_line_id));
      const rate = Number(item.rate);

      if (!line) {
        throw new Error("Receipt line sahi nahi hai");
      }
      if (!Number.isFinite(rate) || rate < 0) {
        throw new Error("Rate negative nahi ho sakta");
      }

      const quantity = Number(line.received_quantity);

      return {
        receipt_line_id: line.receipt_line_id,
        product_id: line.product_id,
        quantity,
        rate,
        amount: quantity * rate,
      };
    });

    const subtotal = cleanItems.reduce((sum, i) => sum + i.amount, 0);
    const finalInvoiceNumber = invoice_number || `INV-${Date.now()}`;

    const invoiceResult = await client.query(
      `INSERT INTO purchase_invoices
       (invoice_number, supplier_invoice_number, receipt_id, supplier_id,
        invoice_date, due_date, status, subtotal, tax_amount,
        discount_amount, total_amount, notes)
       VALUES ($1, $2, $3, $4, $5, $6, 'UNPAID', $7, 0, 0, $7, $8)
       RETURNING *`,
      [
        finalInvoiceNumber,
        supplier_invoice_number || null,
        receipt_id,
        supplierId,
        invoice_date || new Date().toISOString().slice(0, 10),
        due_date || null,
        subtotal,
        notes || null,
      ]
    );

    const invoice = invoiceResult.rows[0];

    for (const item of cleanItems) {
      await client.query(
        `INSERT INTO purchase_invoice_items
         (purchase_invoice_id, receipt_line_id, product_id,
          quantity, rate, amount)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          invoice.purchase_invoice_id,
          item.receipt_line_id,
          item.product_id,
          item.quantity,
          item.rate,
          item.amount,
        ]
      );
    }

    await client.query(
      `UPDATE purchase_item_receipts SET status = 'INVOICED'
       WHERE receipt_id = $1`,
      [receipt_id]
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json({
      success: true,
      message: "Purchase Invoice created successfully",
      invoice,
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    console.error("Purchase Invoice POST Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to create Purchase Invoice",
      },
      { status: 400 }
    );
  } finally {
    client.release();
  }
}