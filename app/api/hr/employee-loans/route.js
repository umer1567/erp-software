import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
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
    const db = await getTenantDb(user);
    const id = request.nextUrl.searchParams.get("id");

    // Individual Loan Record
    if (id) {
      const headResult = await db.query(
        `SELECT
          id,
          transaction_no,
          status,
          subsidiary,
          loan_date::text AS date,
          loan_type AS type,
          location,
          bank_account AS "bankAccount",
          cheque_number AS "chequeNumber",
          cheque_date::text AS "chequeDate",
          deduction_start_date::text AS "dueDate",
          department,
          project,
          memo
        FROM employee_loans
        WHERE id = $1`,
        [id]
      );

      if (!headResult.rows.length) {
        return NextResponse.json(
          { success: false, message: "Loan record not found" },
          { status: 404 }
        );
      }

      const linesResult = await db.query(
        `SELECT
          employee_name AS employee,
          memo,
          total_loan_amount AS "totalLoanAmount",
          per_month_amount AS "perMonthAmount"
        FROM employee_loan_lines
        WHERE loan_id = $1`,
        [id]
      );

      return NextResponse.json({
        success: true,
        head: headResult.rows[0],
        lines: linesResult.rows,
      });
    }

    // Saved Loans List
    const result = await db.query(`
      SELECT
        h.id,
        h.transaction_no,
        h.status,
        h.loan_date::text AS date,
        h.loan_type,
        h.deduction_start_date::text AS deduction_start_date,
        l.employee_name,
        l.total_loan_amount::float8 AS total_loan_amount,
        l.per_month_amount::float8 AS per_month_amount,
        l.memo
      FROM employee_loans h
      LEFT JOIN employee_loan_lines l ON l.loan_id = h.id
      ORDER BY h.id DESC
    `);

    return NextResponse.json({
      success: true,
      rows: result.rows,
    });

  } catch (error) {
    console.error("Loans GET error:", error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
// ---------- helpers ----------
const clean = (v) => (v === "" || v === undefined ? null : v);
const num = (v) => Number(v) || 0;

async function nextTransactionNo(client) {
  // do users ek saath save karein to bhi number duplicate na ho
  await client.query("SELECT pg_advisory_xact_lock(7001)");
  const { rows } = await client.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(transaction_no FROM 4) AS INTEGER)), 0) + 1 AS next_no
     FROM employee_loans
     WHERE transaction_no ~ '^LN-[0-9]+$'`
  );
  return "LN-" + String(rows[0].next_no).padStart(4, "0");
}

async function insertLines(client, loanId, lines) {
  for (const l of lines || []) {
    if (!l.employee) continue;
    await client.query(
      `INSERT INTO employee_loan_lines
        (loan_id, employee_name, memo, total_loan_amount, per_month_amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [loanId, l.employee, clean(l.memo), num(l.totalLoanAmount), num(l.perMonthAmount)]
    );
  }
}

// ---------- POST (Save) ----------
export async function POST(request) {
  let client;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    client = await db.connect();

    const { head = {}, lines = [] } = await request.json();

    if (!lines.length) {
      return NextResponse.json(
        { success: false, message: "Kam az kam ek employee select karein" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    const transactionNo = await nextTransactionNo(client);

    const { rows } = await client.query(
      `INSERT INTO employee_loans
        (transaction_no, status, subsidiary, loan_date, loan_type, location,
         bank_account, cheque_number, cheque_date, deduction_start_date,
         department, project, memo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id, transaction_no`,
      [
        transactionNo,
        head.status || "PENDING",
        clean(head.subsidiary),
        clean(head.date),
        clean(head.type),
        clean(head.location),
        clean(head.bankAccount),
        clean(head.chequeNumber),
        clean(head.chequeDate),
        clean(head.dueDate),
        clean(head.department),
        clean(head.project),
        clean(head.memo),
      ]
    );

    await insertLines(client, rows[0].id, lines);
    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      id: rows[0].id,
      transaction_no: rows[0].transaction_no,
    });
  } catch (error) {
    if (client) await client.query("ROLLBACK");
    console.error("Loans POST error:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

// ---------- PUT (Edit) ----------
export async function PUT(request) {
  let client;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    client = await db.connect();

    const { id, head = {}, lines = [] } = await request.json();
    if (!id) {
      return NextResponse.json(
        { success: false, message: "id missing hai" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    await client.query(
      `UPDATE employee_loans SET
        status = $1, subsidiary = $2, loan_date = $3, loan_type = $4,
        location = $5, bank_account = $6, cheque_number = $7, cheque_date = $8,
        deduction_start_date = $9, department = $10, project = $11, memo = $12
       WHERE id = $13`,
      [
        head.status || "PENDING",
        clean(head.subsidiary),
        clean(head.date),
        clean(head.type),
        clean(head.location),
        clean(head.bankAccount),
        clean(head.chequeNumber),
        clean(head.chequeDate),
        clean(head.dueDate),
        clean(head.department),
        clean(head.project),
        clean(head.memo),
        id,
      ]
    );

    await client.query("DELETE FROM employee_loan_lines WHERE loan_id = $1", [id]);
    await insertLines(client, id, lines);
    await client.query("COMMIT");

    return NextResponse.json({ success: true, id });
  } catch (error) {
    if (client) await client.query("ROLLBACK");
    console.error("Loans PUT error:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

// ---------- DELETE ----------
export async function DELETE(request) {
  let client;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    client = await db.connect();

    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { success: false, message: "id missing hai" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    await client.query("DELETE FROM employee_loan_lines WHERE loan_id = $1", [id]);
    await client.query("DELETE FROM employee_loans WHERE id = $1", [id]);
    await client.query("COMMIT");

    return NextResponse.json({ success: true });
  } catch (error) {
    if (client) await client.query("ROLLBACK");
    console.error("Loans DELETE error:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

