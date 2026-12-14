import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
// HR Payments table ensure karna
async function ensurePaymentTable(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS hr_payments (
      id BIGSERIAL PRIMARY KEY,
      transaction_number VARCHAR(40) UNIQUE,
      employee_id INTEGER NOT NULL,
      employee_name VARCHAR(255) NOT NULL,
      payment_date DATE NOT NULL,
      payment_type VARCHAR(30) NOT NULL,
      payment_mode VARCHAR(30) NOT NULL,
      bank_account VARCHAR(255),
      cheque_number VARCHAR(100),
      cheque_date DATE,
      department VARCHAR(255),
      project VARCHAR(255),
      amount NUMERIC(14,2) NOT NULL,
      reference_number VARCHAR(150),
      memo TEXT,
      status VARCHAR(30) DEFAULT 'PENDING',
      journal_id BIGINT UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await client.query(`
    ALTER TABLE hr_payments
    ADD COLUMN IF NOT EXISTS journal_id BIGINT UNIQUE
  `);

  // Salary payment ko Salary JV voucher se link karne ke liye
  await client.query(`
    ALTER TABLE hr_payments
    ADD COLUMN IF NOT EXISTS salary_jv_no TEXT
  `);
}

// Advance / Loan account automatically create karna
async function ensureReceivableAccount(client, accountCode, accountName) {
  const existing = await client.query(
    `SELECT account_id, account_name
     FROM chart_of_accounts
     WHERE account_code = $1
     LIMIT 1`,
    [accountCode]
  );

  if (existing.rows.length) {
    return existing.rows[0];
  }

  // Existing Cash account ki structure copy hogi
  const columnsResult = await client.query(`
    SELECT column_name
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'chart_of_accounts'
      AND is_generated = 'NEVER'
      AND identity_generation IS NULL
      AND column_name <> 'account_id'
    ORDER BY ordinal_position
  `);

  const columns = columnsResult.rows.map((row) => row.column_name);

  if (
    !columns.includes("account_code") ||
    !columns.includes("account_name")
  ) {
    throw new Error("Chart of Accounts ka structure verify nahi ho saka.");
  }

  const insertColumns = columns
    .map((column) => `"${column}"`)
    .join(", ");

  const selectValues = columns.map((column) => {
    if (column === "account_code") return "$1";
    if (column === "account_name") return "$2";

    if (
      column === "opening_balance" ||
      column === "current_balance"
    ) {
      return "0";
    }

    if (column === "created_at" || column === "updated_at") {
      return "CURRENT_TIMESTAMP";
    }

    return `"${column}"`;
  }).join(", ");

  const created = await client.query(
    `
    INSERT INTO chart_of_accounts (${insertColumns})
    SELECT ${selectValues}
    FROM chart_of_accounts
    WHERE account_code IN ('1100', '1110', '1200')
    ORDER BY CASE account_code
      WHEN '1100' THEN 1
      WHEN '1110' THEN 2
      ELSE 3
    END
    LIMIT 1
    RETURNING account_id, account_name
    `,
    [accountCode, accountName]
  );

  if (!created.rows.length) {
    throw new Error(
      `Account ${accountCode} create nahi ho saka. Chart of Accounts mein Cash account check karein.`
    );
  }

  return created.rows[0];
}

// GET: Bank Accounts aur Payment Records
export async function GET() {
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

    await ensurePaymentTable(client);

    const [banks, payments] = await Promise.all([
      client.query(`
        SELECT
          account_id,
          account_code,
          account_name
        FROM chart_of_accounts
        WHERE account_code LIKE '12%'
        ORDER BY account_code
      `),

      client.query(`
        SELECT
          p.id,
          p.transaction_number,
          p.employee_name,
          p.payment_date,
          p.payment_type,
          p.payment_mode,
          COALESCE(
            (SELECT c.account_name
             FROM chart_of_accounts c
             WHERE c.account_code = p.bank_account
             LIMIT 1),
            p.bank_account
          ) AS bank_account,
          p.amount,
          p.status,
          p.journal_id,
          p.salary_jv_no
        FROM hr_payments p
        ORDER BY p.id DESC
      `),
    ]);

    return NextResponse.json({
      success: true,
      banks: banks.rows,
      payments: payments.rows,
    });
  } catch (error) {
    console.error("HR PAYMENT GET ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Payment records load nahi hue.",
      },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

// POST: Save Payment aur Accounting Journal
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

    const {
      status,
      paymentDate,
      paymentType,
      paymentMode,
      bankAccount,
      chequeNumber,
      chequeDate,
      department,
      project,
      employeeId,
      amount,
      reference,
      memo,
      salaryJvNo,
    } = body;

    // Validation
    if (!employeeId || !paymentDate || !paymentType || !paymentMode) {
      throw new Error("Required fields missing hain.");
    }

    const paymentAmount = Number(amount);

    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      throw new Error("Valid payment amount enter karein.");
    }

    const allowedTypes = ["Salary", "Advance", "Loan"];
    const allowedModes = ["Cash", "Bank", "Cheque"];

    if (!allowedTypes.includes(paymentType)) {
      throw new Error("Invalid Payment Type.");
    }

    if (!allowedModes.includes(paymentMode)) {
      throw new Error("Invalid Payment Mode.");
    }

    if (
      (paymentMode === "Bank" || paymentMode === "Cheque") &&
      !bankAccount
    ) {
      throw new Error("Bank Account select karein.");
    }

    if (paymentType === "Salary" && !salaryJvNo) {
      throw new Error("Salary payment ke liye Salary JV select karein.");
    }

    const jvNo =
      paymentType === "Salary" ? String(salaryJvNo).trim() : null;

    await client.query("BEGIN");

    await ensurePaymentTable(client);

    // Employee
    const employeeResult = await client.query(
      `SELECT id, name
       FROM employees
       WHERE id = $1`,
      [Number(employeeId)]
    );

    if (!employeeResult.rows.length) {
      throw new Error("Selected employee nahi mila.");
    }

    const employee = employeeResult.rows[0];

    // Salary JV ka balance check (voucher se zyada payment na ho)
    if (paymentType === "Salary") {
      const balanceResult = await client.query(
        `
        SELECT
          s.net_amount,
          COALESCE((
            SELECT SUM(p.amount)
            FROM hr_payments p
            WHERE p.employee_id = s.employee_id
              AND p.salary_jv_no = s.jv_no
          ), 0) AS paid
        FROM employee_salary_jv s
        WHERE s.jv_no = $1
          AND s.employee_id = $2
        LIMIT 1
        `,
        [jvNo, employee.id]
      );

      if (!balanceResult.rows.length) {
        throw new Error(
          `${employee.name} is Salary JV (${jvNo}) mein mojood nahi.`
        );
      }

      const remaining =
        Number(balanceResult.rows[0].net_amount) -
        Number(balanceResult.rows[0].paid);

      if (paymentAmount > remaining + 0.005) {
        throw new Error(
          `${employee.name}: amount zyada hai. Is voucher mein remaining sirf ${remaining.toFixed(
            2
          )} hai.`
        );
      }
    }

    // Cash / Bank account
    let paymentAccount;

    if (paymentMode === "Cash") {
      const result = await client.query(
        `SELECT account_id, account_name
         FROM chart_of_accounts
         WHERE account_code = '1110'
         LIMIT 1`
      );

      if (!result.rows.length) {
        throw new Error("Cash in Hand account (1110) nahi mila.");
      }

      paymentAccount = result.rows[0];
    } else {
      const result = await client.query(
        `SELECT account_id, account_name
         FROM chart_of_accounts
         WHERE (account_code = $1 OR account_name = $1)
           AND account_code LIKE '12%'
         LIMIT 1`,
        [String(bankAccount).trim()]
      );

      if (!result.rows.length) {
        throw new Error(
          "Selected Bank Account Chart of Accounts mein nahi mila."
        );
      }

      paymentAccount = result.rows[0];
    }

    // Debit Account
    let debitAccount;
    if (paymentType === "Salary") {
      const result = await client.query(
        `SELECT account_id, account_name
         FROM chart_of_accounts
         WHERE account_code = '2200'
         LIMIT 1`
      );

      if (!result.rows.length) {
        throw new Error("Salary Payable account (2200) nahi mila.");
      }

      debitAccount = result.rows[0];
    }

    if (paymentType === "Advance") {
      debitAccount = await ensureReceivableAccount(
        client,
        "1500",
        "Employee Advance Receivable"
      );
    }

    if (paymentType === "Loan") {
      debitAccount = await ensureReceivableAccount(
        client,
        "1510",
        "Employee Loan Receivable"
      );
    }

    const paymentStatus = String(status || "PENDING").toUpperCase();

    // Save HR Payment
    const saved = await client.query(
      `
      INSERT INTO hr_payments (
        employee_id,
        employee_name,
        payment_date,
        payment_type,
        payment_mode,
        bank_account,
        cheque_number,
        cheque_date,
        department,
        project,
        amount,
        reference_number,
        memo,
        status,
        salary_jv_no
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      RETURNING id
      `,
      [
        employee.id,
        employee.name,
        paymentDate,
        paymentType,
        paymentMode,
        bankAccount || null,
        chequeNumber || null,
        chequeDate || null,
        department || null,
        project || null,
        paymentAmount,
        reference || null,
        memo || null,
        paymentStatus,
        jvNo,
      ]
    );

    const paymentId = saved.rows[0].id;

    const transactionNumber =
      `HRP-${String(paymentId).padStart(6, "0")}`;

    await client.query(
      `UPDATE hr_payments
       SET transaction_number = $1
       WHERE id = $2`,
      [transactionNumber, paymentId]
    );

    let journal = null;

    // Approved payment ki Journal Entry
    if (paymentStatus === "APPROVED") {
      const journalNumber =
        `HRJ-${String(paymentId).padStart(6, "0")}`;

      const journalResult = await client.query(
        `
        INSERT INTO journal_entries (
          journal_number,
          journal_date,
          description,
          reference_type,
          reference_id,
          status
        )
        VALUES ($1,$2,$3,'HR_PAYMENT',$4,'POSTED')
        RETURNING journal_id, journal_number
        `,
        [
          journalNumber,
          paymentDate,
          `${paymentType} Payment - ${employee.name} (${transactionNumber})${
            jvNo ? ` - ${jvNo}` : ""
          }`,
          paymentId,
        ]
      );

      journal = journalResult.rows[0];

      // Debit
      await client.query(
        `
        INSERT INTO journal_entry_lines (
          journal_id,
          entity_name,
          employee_id,
          account_id,
          description,
          debit,
          credit
        )
        VALUES ($1,$2,$3,$4,$5,$6,0)
        `,
        [
          journal.journal_id,
          employee.name,
          employee.id,
          debitAccount.account_id,
          `${paymentType} Payment`,
          paymentAmount,
        ]
      );

      // Credit
      await client.query(
        `
        INSERT INTO journal_entry_lines (
          journal_id,
          entity_name,
          account_id,
          description,
          debit,
          credit
        )
        VALUES ($1,$2,$3,$4,0,$5)
        `,
        [
          journal.journal_id,
          employee.name,
          paymentAccount.account_id,
          `${paymentMode} Payment`,
          paymentAmount,
        ]
      );

      // Payment ke saath Journal ID save
      await client.query(
        `UPDATE hr_payments
         SET journal_id = $1
         WHERE id = $2`,
        [journal.journal_id, paymentId]
      );

      // Account balances update
      await client.query(`
        UPDATE chart_of_accounts a
        SET
          current_balance =
            a.opening_balance +
            COALESCE((
              SELECT SUM(ji.debit - ji.credit)
              FROM journal_entry_lines ji
              INNER JOIN journal_entries j
                ON j.journal_id = ji.journal_id
              WHERE ji.account_id = a.account_id
                AND j.status = 'POSTED'
            ), 0),
          updated_at = CURRENT_TIMESTAMP
      `);
    }

    await client.query("COMMIT");

    return NextResponse.json(
      {
        success: true,
        message: journal
          ? "HR Payment save aur Accounting mein post ho gayi."
          : "HR Payment save ho gayi. Pending payment ki accounting entry abhi nahi bani.",
        transactionNumber,
        paymentId,
        employeeName: employee.name,
        salaryJvNo: jvNo,
        journalNumber: journal?.journal_number || null,
        journalId: journal?.journal_id || null,
      },
      { status: 201 }
    );
  } catch (error) {
    try {
      if (client) await client.query("ROLLBACK");
    } catch {}

    console.error("HR PAYMENT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        error: error.message || "HR Payment save nahi hui.",
        message: error.message || "HR Payment save nahi hui.",
      },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

