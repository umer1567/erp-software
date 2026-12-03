
import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);

    const fromDate = searchParams.get("fromDate");
    const toDate = searchParams.get("toDate");
    const customerId = searchParams.get("customerId");

    if (!fromDate || !toDate || !customerId) {
      return NextResponse.json(
        {
          success: false,
          message: "From Date, To Date and Customer are required.",
        },
        { status: 400 }
      );
    }

    if (fromDate > toDate) {
      return NextResponse.json(
        {
          success: false,
          message: "From Date cannot be greater than To Date.",
        },
        { status: 400 }
      );
    }

    const customerResult = await pool.query(
      `SELECT customer_id, customer_code, customer_name, opening_balance
       FROM customers
       WHERE customer_id = $1`,
      [customerId]
    );

    if (!customerResult.rows.length) {
      return NextResponse.json(
        { success: false, message: "Customer not found." },
        { status: 404 }
      );
    }

    const customer = customerResult.rows[0];

    // Opening balance: Previous invoices - payments - credit memos
    const openingResult = await pool.query(
      `
      SELECT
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
        ), 0)
        - COALESCE((
          SELECT SUM(sr.total_amount)
          FROM sales_returns sr
          WHERE sr.customer_id = c.customer_id
            AND sr.return_date < $1
            AND LOWER(sr.status) = 'posted'
        ), 0) AS opening_balance
      FROM customers c
      WHERE c.customer_id = $2
      `,
      [fromDate, customerId]
    );

    let runningBalance = Number(
      openingResult.rows[0]?.opening_balance || 0
    );

    // Invoices
    const invoiceResult = await pool.query(
      `
      SELECT invoice_id, invoice_number, invoice_date, total_amount, notes
      FROM sales_invoices
      WHERE customer_id = $1
        AND invoice_date >= $2
        AND invoice_date <= $3
      `,
      [customerId, fromDate, toDate]
    );

    // Payments
    const paymentResult = await pool.query(
      `
      SELECT payment_id, payment_number, payment_date, amount,
             payment_method, reference_number, notes
      FROM sales_payments
      WHERE customer_id = $1
        AND payment_date >= $2
        AND payment_date <= $3
      `,
      [customerId, fromDate, toDate]
    );

    // Posted Credit Memos / Sales Returns
    const returnResult = await pool.query(
      `
      SELECT return_id, return_number, return_date, total_amount, notes
      FROM sales_returns
      WHERE customer_id = $1
        AND return_date >= $2
        AND return_date <= $3
        AND LOWER(status) = 'posted'
      `,
      [customerId, fromDate, toDate]
    );

    const transactions = [];

    invoiceResult.rows.forEach((invoice) => {
      transactions.push({
        transaction_date: invoice.invoice_date,
        transaction_number: invoice.invoice_number,
        reference_no: "",
        memo: invoice.notes || "Sales Invoice",
        debit: Number(invoice.total_amount || 0),
        credit: 0,
        transaction_type: "INVOICE",
        transaction_id: invoice.invoice_id,
      });
    });

    paymentResult.rows.forEach((payment) => {
      transactions.push({
        transaction_date: payment.payment_date,
        transaction_number: payment.payment_number,
        reference_no: payment.reference_number || "",
        memo: payment.notes || payment.payment_method || "Customer Payment",
        debit: 0,
        credit: Number(payment.amount || 0),
        transaction_type: "PAYMENT",
        transaction_id: payment.payment_id,
      });
    });

    // Credit Memo = CREDIT
    returnResult.rows.forEach((creditMemo) => {
      transactions.push({
        transaction_date: creditMemo.return_date,
        transaction_number: creditMemo.return_number,
        reference_no: "",
        memo: creditMemo.notes || "Sales Return / Credit Memo",
        debit: 0,
        credit: Number(creditMemo.total_amount || 0),
        transaction_type: "CREDIT_MEMO",
        transaction_id: creditMemo.return_id,
      });
    });

    transactions.sort((a, b) => {
      const dateA = new Date(a.transaction_date).getTime();
      const dateB = new Date(b.transaction_date).getTime();

      if (dateA !== dateB) return dateA - dateB;

      return (
        String(a.transaction_type).localeCompare(String(b.transaction_type)) ||
        Number(a.transaction_id) - Number(b.transaction_id)
      );
    });

    const ledger = transactions.map((transaction) => {
      runningBalance =
        runningBalance +
        Number(transaction.debit || 0) -
        Number(transaction.credit || 0);

      return {
        ...transaction,
        running_total: runningBalance,
      };
    });

    const totalDebit = ledger.reduce(
      (sum, row) => sum + Number(row.debit || 0),
      0
    );

    const totalCredit = ledger.reduce(
      (sum, row) => sum + Number(row.credit || 0),
      0
    );

    return NextResponse.json({
      success: true,
      customer: {
        customer_id: customer.customer_id,
        customer_code: customer.customer_code,
        customer_name: customer.customer_name,
      },
      from_date: fromDate,
      to_date: toDate,
      opening_balance: Number(
        openingResult.rows[0]?.opening_balance || 0
      ),
      total_debit: totalDebit,
      total_credit: totalCredit,
      closing_balance: runningBalance,
      ledger,
    });
  } catch (error) {
    console.error("CUSTOMER LEDGER ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to generate customer ledger.",
        error: error.message,
      },
      { status: 500 }
    );
  }
  
}
