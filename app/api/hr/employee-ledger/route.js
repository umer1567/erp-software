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

    const { searchParams } = new URL(request.url);
    const employee = (searchParams.get("employee") || "").trim();

    if (!employee) {
      return NextResponse.json({ success: true, rows: [] });
    }

    const db = await getTenantDb(user);

    const result = await db.query(
      `
      SELECT d::text AS date, voucher, type, account, debit, credit
      FROM (
        SELECT h.advance_date AS d, h.transaction_no AS voucher,
               'Advance'::text AS type,
               COALESCE(h.bank_account, '') AS account,
               a.amount::float8 AS debit, 0::float8 AS credit, h.id AS ord
        FROM employee_advance_lines a
        JOIN employee_advances h ON h.id = a.advance_id
        WHERE LOWER(TRIM(a.employee_name)) = LOWER(TRIM($1))
          AND h.status = 'APPROVED'

        UNION ALL

        SELECT h.loan_date AS d, h.transaction_no AS voucher,
               'Loan'::text AS type,
               COALESCE(h.bank_account, '') AS account,
               l.total_loan_amount::float8 AS debit, 0::float8 AS credit, h.id AS ord
        FROM employee_loan_lines l
        JOIN employee_loans h ON h.id = l.loan_id
        WHERE LOWER(TRIM(l.employee_name)) = LOWER(TRIM($1))
          AND h.status = 'APPROVED'

        UNION ALL

        SELECT (h.deduction_start_date + make_interval(months => n))::date AS d,
               h.transaction_no || ' (Kisht ' || (n + 1) || ')' AS voucher,
               'Loan Recovery'::text AS type,
               'Salary Deduction'::text AS account,
               0::float8 AS debit,
               LEAST(l.per_month_amount, l.total_loan_amount - l.per_month_amount * n)::float8 AS credit,
               h.id AS ord
        FROM employee_loan_lines l
        JOIN employee_loans h ON h.id = l.loan_id
        CROSS JOIN LATERAL generate_series(
          0,
          GREATEST(CEIL(l.total_loan_amount / NULLIF(l.per_month_amount, 0))::int - 1, -1)
        ) AS n
        WHERE LOWER(TRIM(l.employee_name)) = LOWER(TRIM($1))
          AND h.status = 'APPROVED'
          AND h.deduction_start_date IS NOT NULL
          AND date_trunc('month', h.deduction_start_date + make_interval(months => n))
              <= date_trunc('month', CURRENT_DATE)
      ) x
      ORDER BY x.d, x.ord, x.debit DESC
      `,
      [employee]
    );

    let balance = 0;

    const rows = result.rows.map((r) => {
      balance += Number(r.debit) - Number(r.credit);
      return { ...r, balance };
    });

    return NextResponse.json({ success: true, rows });
  } catch (error) {
    console.error("Ledger GET error:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
