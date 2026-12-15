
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
    const { searchParams } = new URL(request.url);
    const jvNo = searchParams.get("jv_no");
    const from = searchParams.get("from");
    const to = searchParams.get("to");

    // Single JV preview details
    if (jvNo) {
      const emp = await db.query(
        `SELECT *
         FROM employee_salary_jv
         WHERE jv_no = $1
         ORDER BY id`,
        [jvNo]
      );

      if (!emp.rows.length) {
        return NextResponse.json(
          { success: false, message: "JV nahi mila" },
          { status: 404 }
        );
      }

      const first = emp.rows[0];
      let lines = [];

      if (first.journal_id) {
        const result = await db.query(
          `SELECT
             l.entity_name,
             l.debit,
             l.credit,
             a.account_code,
             a.account_name
           FROM journal_entry_lines l
           JOIN chart_of_accounts a
             ON a.account_id = l.account_id
           WHERE l.journal_id = $1
           ORDER BY l.journal_line_id`,
          [first.journal_id]
        );

        lines = result.rows;
      }

      return NextResponse.json({
        success: true,
        jv: {
          jvNo: first.jv_no,
          jvDate: first.jv_date,
          fromDate: first.from_date,
          toDate: first.to_date,
          narration: first.narration,
        },
        employees: emp.rows,
        lines,
      });
    }

    // Existing attendance filter support
    if (from && to) {
      const result = await db.query(
        `SELECT DISTINCT employee_id
         FROM employee_salary_jv
         WHERE from_date = $1
           AND to_date = $2`,
        [from, to]
      );

      return NextResponse.json({
        success: true,
        employeeIds: result.rows.map((x) => x.employee_id),
      });
    }

    // Salary JV list
    const list = await db.query(
      `SELECT
         jv_no,
         MIN(jv_date) AS jv_date,
         MIN(from_date) AS from_date,
         MIN(to_date) AS to_date,
         COUNT(*)::int AS employees,
         SUM(net_amount) AS total
       FROM employee_salary_jv
       GROUP BY jv_no
       ORDER BY MAX(id) DESC`
    );

    return NextResponse.json({
      success: true,
      vouchers: list.rows,
    });
  } catch (error) {
    console.error("Salary JV GET error:", error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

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

    const body = await request.json();
    const rows = body.rows;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Koi employee select nahi" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    const valid = [];
    const skipped = [];

    // Check employees and calculate net salary
    for (const r of rows) {
      const gross = Number(r.gross || 0);
      const loan = Number(r.loan || 0);
      const advance = Number(r.advance || 0);
      const net = gross - loan - advance;

      // Check existing JV BEFORE using exists
      const exists = await client.query(
        `SELECT jv_no
         FROM employee_salary_jv
         WHERE employee_id = $1
           AND from_date = $2
           AND to_date = $3
         LIMIT 1`,
        [r.employeeId, r.fromDate, r.toDate]
      );

      if (exists.rows.length > 0) {
        skipped.push({
          name: r.employeeName,
          reason: `JV pehle se bana hua hai (${exists.rows[0].jv_no})`,
          jvNo: exists.rows[0].jv_no,
        });
        continue;
      }

      if (net <= 0) {
        skipped.push({
          name: r.employeeName,
          reason: "Net salary zero ya negative hai.",
        });
        continue;
      }

      valid.push({
        ...r,
        gross,
        loan,
        advance,
        net,
      });
    }

    // If no valid employees
    if (!valid.length) {
      if (client) await client.query("ROLLBACK");

      return NextResponse.json({
        success: true,
        jvNo: null,
        created: [],
        skipped,
      });
    }

    // Salary Expense account
    const exp = await client.query(
      `SELECT account_id
       FROM chart_of_accounts
       WHERE account_name ILIKE '%salary%expense%'
          OR account_name ILIKE '%salaries%expense%'
       ORDER BY account_id
       LIMIT 1`
    );

    // Salary Payable account
    const pay = await client.query(
      `SELECT account_id
       FROM chart_of_accounts
       WHERE account_name ILIKE '%salary%payable%'
          OR account_name ILIKE '%salaries%payable%'
       ORDER BY account_id
       LIMIT 1`
    );

    if (!exp.rows.length || !pay.rows.length) {
      throw new Error(
        "Chart of Accounts mein Salary Expense ya Salary Payable account nahi mila"
      );
    }

    const expenseId = exp.rows[0].account_id;
    const payableId = pay.rows[0].account_id;

    // Generate one JV number for this batch
    const seq = await client.query(
      `SELECT nextval('salary_jv_seq') AS n`
    );

    const jvNo =
      "JV-" + String(seq.rows[0].n).padStart(5, "0");

    const fromDate = valid[0].fromDate;
    const toDate = valid[0].toDate;
    const narration = `Salary ${fromDate} to ${toDate}`;

    const total = valid.reduce(
      (sum, v) => sum + v.net,
      0
    );

    // Create journal entry
    const je = await client.query(
      `INSERT INTO journal_entries
         (journal_number, journal_date, description,
          reference_type, reference_number, status, source)
       VALUES ($1, CURRENT_DATE, $2, 'ATTENDANCE_JV',
               $3, 'POSTED', 'ATTENDANCE')
       RETURNING journal_id`,
      ["SAL-" + jvNo, narration, jvNo]
    );

    const journalId = je.rows[0].journal_id;

    // Salary expense debit
    await client.query(
      `INSERT INTO journal_entry_lines
         (journal_id, account_id, description,
          debit, credit, entity_name)
       VALUES ($1, $2, $3, $4, 0, 'Salary Expense')`,
      [journalId, expenseId, narration, total]
    );

    // Employee payable credit + Salary JV records
    for (const v of valid) {
      await client.query(
        `INSERT INTO journal_entry_lines
           (journal_id, account_id, description,
            debit, credit, entity_name, employee_id)
         VALUES ($1, $2, $3, 0, $4, $5, $6)`,
        [
          journalId,
          payableId,
          narration,
          v.net,
          v.employeeName,
          v.employeeId,
        ]
      );

      await client.query(
        `INSERT INTO employee_salary_jv
           (jv_no, employee_id, employee_name,
            from_date, to_date, gross_amount,
            loan_deduction, advance_deduction,
            net_amount, narration, journal_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          jvNo,
          v.employeeId,
          v.employeeName,
          v.fromDate,
          v.toDate,
          v.gross,
          v.loan,
          v.advance,
          v.net,
          narration,
          journalId,
        ]
      );
    }

    // Recalculate account balances
    await client.query(
      `UPDATE chart_of_accounts a
       SET current_balance =
         a.opening_balance + COALESCE((
           SELECT SUM(ji.debit - ji.credit)
           FROM journal_entry_lines ji
           JOIN journal_entries j
             ON j.journal_id = ji.journal_id
           WHERE ji.account_id = a.account_id
             AND j.status = 'POSTED'
         ), 0),
         updated_at = CURRENT_TIMESTAMP`
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      jvNo,
      total,
      created: valid.map((v) => ({
        employeeId: v.employeeId,
        net: v.net,
      })),
      skipped,
    });
  } catch (error) {
    if (client) await client.query("ROLLBACK");

    console.error("Generate JV error:", error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}


