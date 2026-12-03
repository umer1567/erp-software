
import { NextResponse } from "next/server";
import pool from "@/lib/db";

// POST: Create Credit Memo
export async function POST(req) {
  const client = await pool.connect();

  try {
    const body = await req.json();
    const { invoiceId, creditAccountId, lines, notes = "" } = body;

    if (!invoiceId || !creditAccountId || !Array.isArray(lines) || !lines.length) {
      return NextResponse.json(
        { error: "Invoice, credit account aur return lines required hain." },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    const invoiceResult = await client.query(
      `SELECT invoice_id, invoice_number, customer_id, warehouse_id
       FROM sales_invoices
       WHERE invoice_id = $1
       FOR UPDATE`,
      [invoiceId]
    );

    if (!invoiceResult.rows.length) throw new Error("Invoice nahi mili.");

    const invoice = invoiceResult.rows[0];

    const creditResult = await client.query(
      `SELECT account_id FROM chart_of_accounts
       WHERE account_id = $1 AND is_active = true`,
      [creditAccountId]
    );

    if (!creditResult.rows.length) throw new Error("Invalid credit account.");

    let totalAmount = 0;
    const prepared = [];

    for (const line of lines) {
      const qty = Number(line.quantity);
      const invoiceItemId = Number(line.invoiceItemId);

      if (!Number.isFinite(qty) || qty <= 0 || !invoiceItemId) {
        throw new Error("Invalid return quantity or invoice item.");
      }

      const itemResult = await client.query(
        `SELECT
           ii.invoice_item_id,
           ii.product_id,
           ii.sub_product_id,
           ii.quantity AS invoice_quantity,
           ii.unit_price,
           p.product_name,
           p.cost_price,
           p.unit AS inventory_unit,
           sp.units_per_parent
         FROM sales_invoice_items ii
         JOIN products p ON p.product_id = ii.product_id
         LEFT JOIN sub_products sp ON sp.sub_product_id = ii.sub_product_id
         WHERE ii.invoice_item_id = $1 AND ii.invoice_id = $2
         FOR UPDATE OF ii`,
        [invoiceItemId, invoiceId]
      );

      if (!itemResult.rows.length) throw new Error("Invoice item nahi mila.");

      const item = itemResult.rows[0];

      const returnedResult = await client.query(
        `SELECT COALESCE(SUM(sri.quantity), 0) AS returned_quantity
         FROM sales_return_items sri
         JOIN sales_returns sr ON sr.return_id = sri.return_id
         WHERE sri.invoice_item_id = $1
           AND LOWER(sr.status) NOT IN ('cancelled', 'void')`,
        [invoiceItemId]
      );

      const availableQty =
        Number(item.invoice_quantity) -
        Number(returnedResult.rows[0].returned_quantity);

      if (qty > availableQty + 0.000001) {
        throw new Error(
          `${item.product_name}: available return quantity ${availableQty} hai.`
        );
      }

      const debitAccountId = Number(line.debitAccountId);

      const accountResult = await client.query(
        `SELECT account_id FROM chart_of_accounts
         WHERE account_id = $1 AND account_code = '4200'
           AND is_active = true`,
        [debitAccountId]
      );

      if (!accountResult.rows.length) {
        throw new Error("Return debit account 4200 select karein.");
      }

      const unitsPerParent = Number(item.units_per_parent) || 1;
      const stockQty = item.sub_product_id ? qty / unitsPerParent : qty;
      const unitPrice = Number(item.unit_price);
      const amount = qty * unitPrice;
      const costPrice = Number(item.cost_price) || 0;
      const costAmount = stockQty * costPrice;

      prepared.push({
        invoiceItemId,
        productId: item.product_id,
        subProductId: item.sub_product_id,
        quantity: qty,
        unitPrice,
        amount,
        debitAccountId,
        stockQty,
        costPrice,
        costAmount,
        inventoryUnit: item.inventory_unit || "PCS"
      });

      totalAmount += amount;
    }

    const returnNumber = `CM-${Date.now()}`;

    const returnResult = await client.query(
      `INSERT INTO sales_returns (
         return_number, return_date, invoice_id, customer_id,
         warehouse_id, credit_account_id, total_amount, status, notes
       )
       VALUES ($1, CURRENT_DATE, $2, $3, $4, $5, $6, 'posted', $7)
       RETURNING return_id, return_number`,
      [
        returnNumber,
        invoice.invoice_id,
        invoice.customer_id,
        invoice.warehouse_id,
        creditAccountId,
        totalAmount,
        notes
      ]
    );

    const savedReturn = returnResult.rows[0];

    for (const item of prepared) {
      await client.query(
        `INSERT INTO sales_return_items (
           return_id, invoice_item_id, product_id,
           quantity, unit_price, amount, debit_account_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          savedReturn.return_id,
          item.invoiceItemId,
          item.productId,
          item.quantity,
          item.unitPrice,
          item.amount,
          item.debitAccountId
        ]
      );
    }

    const journalNumber = `JV-${returnNumber}`;

    const journalResult = await client.query(
      `INSERT INTO journal_entries (
         journal_number, journal_date, reference_type,
         reference_id, reference_number, description, status
       )
       VALUES ($1, CURRENT_DATE, 'SALES_RETURN', $2, $3, $4, 'POSTED')
       RETURNING journal_id`,
      [
        journalNumber,
        savedReturn.return_id,
        returnNumber,
        `Credit Memo against Invoice ${invoice.invoice_number}`
      ]
    );

    const journalId = journalResult.rows[0].journal_id;

    const debitGroups = {};

    for (const item of prepared) {
      debitGroups[item.debitAccountId] =
        (debitGroups[item.debitAccountId] || 0) + item.amount;
    }

    for (const [accountId, amount] of Object.entries(debitGroups)) {
      await client.query(
        `INSERT INTO journal_entry_lines (
           journal_id, account_id, description, debit, credit
         )
         VALUES ($1, $2, $3, $4, 0)`,
        [journalId, accountId, `Sales Return ${returnNumber}`, amount]
      );
    }

    await client.query(
      `INSERT INTO journal_entry_lines (
         journal_id, account_id, description,
         debit, credit, party_type, party_id
       )
       VALUES ($1, $2, $3, 0, $4, 'CUSTOMER', $5)`,
      [
        journalId,
        creditAccountId,
        `Credit Memo ${returnNumber}`,
        totalAmount,
        invoice.customer_id
      ]
    );

    await client.query(
      `UPDATE sales_returns SET journal_id = $1 WHERE return_id = $2`,
      [journalId, savedReturn.return_id]
    );

    for (const item of prepared) {
      const stockResult = await client.query(
        `UPDATE stock
         SET quantity = quantity + $1, updated_at = CURRENT_TIMESTAMP
         WHERE product_id = $2 AND warehouse_id = $3
         RETURNING quantity`,
        [item.stockQty, item.productId, invoice.warehouse_id]
      );

      let runningQuantity;

      if (stockResult.rows.length) {
        runningQuantity = Number(stockResult.rows[0].quantity);
      } else {
        const insertedStock = await client.query(
          `INSERT INTO stock (product_id, warehouse_id, quantity)
           VALUES ($1, $2, $3) RETURNING quantity`,
          [item.productId, invoice.warehouse_id, item.stockQty]
        );

        runningQuantity = Number(insertedStock.rows[0].quantity);
      }

      await client.query(
        `INSERT INTO inventory_transactions (
           product_id, sub_product_id, transaction_date,
           transaction_type, transaction_number, location, uom,
           memo, transaction_rate, old_rate, actual_rate, new_rate,
           receive_quantity, receive_rate, receive_amount,
           issue_quantity, issue_rate, issue_amount, running_quantity
         )
         VALUES (
           $1, $2, CURRENT_DATE, 'SALES RETURN', $3, $4, $5,
           $6, $7, $7, $7, $7, $8, $7, $9, 0, 0, 0, $10
         )`,
        [
          item.productId,
          item.subProductId,
          returnNumber,
          String(invoice.warehouse_id),
          item.inventoryUnit,
          `Credit Memo ${returnNumber}`,
          item.costPrice,
          item.stockQty,
          item.costAmount,
          runningQuantity
        ]
      );
    }

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Credit Memo successfully created.",
      returnId: savedReturn.return_id,
      returnNumber: savedReturn.return_number,
      journalId,
      totalAmount
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return NextResponse.json({ error: error.message }, { status: 500 });
  } finally {
    client.release();
  }
}

// GET: Fetch saved Credit Memo details
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));

    if (!id || !Number.isInteger(id)) {
      return NextResponse.json(
        { error: "Valid Credit Memo ID required." },
        { status: 400 }
      );
    }

    const headerResult = await pool.query(
      `SELECT
         sr.return_id, sr.return_number, sr.return_date,
         sr.invoice_id, sr.customer_id, sr.warehouse_id,
         sr.credit_account_id, sr.total_amount, sr.journal_id,
         sr.status, sr.notes, si.invoice_number,
         c.customer_name,
         ca.account_name AS credit_account_name,
         je.journal_number
       FROM sales_returns sr
       LEFT JOIN sales_invoices si ON si.invoice_id = sr.invoice_id
       LEFT JOIN customers c ON c.customer_id = sr.customer_id
       LEFT JOIN chart_of_accounts ca ON ca.account_id = sr.credit_account_id
       LEFT JOIN journal_entries je ON je.journal_id = sr.journal_id
       WHERE sr.return_id = $1`,
      [id]
    );

    if (!headerResult.rows.length) {
      return NextResponse.json(
        { error: "Credit Memo nahi mila." },
        { status: 404 }
      );
    }

    const itemsResult = await pool.query(
      `SELECT
         sri.return_item_id, sri.invoice_item_id,
         sri.product_id, p.product_name,
         sri.quantity, sri.unit_price, sri.amount,
         sri.debit_account_id,
         ca.account_name AS debit_account_name
       FROM sales_return_items sri
       LEFT JOIN products p ON p.product_id = sri.product_id
       LEFT JOIN chart_of_accounts ca ON ca.account_id = sri.debit_account_id
       WHERE sri.return_id = $1
       ORDER BY sri.return_item_id`,
      [id]
    );

    return NextResponse.json({
      ...headerResult.rows[0],
      items: itemsResult.rows
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
