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
    const type = searchParams.get("type");

    let result;

    if (type === "loan") {
      result = await db.query(`
        SELECT
          l.employee_name AS employee,
          COALESCE(SUM(l.total_loan_amount), 0)::float8 AS taken,
          COALESCE(SUM(
            LEAST(
              l.total_loan_amount,
              l.per_month_amount * GREATEST(0,
                (EXTRACT(YEAR FROM CURRENT_DATE) * 12 + EXTRACT(MONTH FROM CURRENT_DATE))
                - (EXTRACT(YEAR FROM h.deduction_start_date) * 12 + EXTRACT(MONTH FROM h.deduction_start_date))
                + 1
              )
            )
          ), 0)::float8 AS returned
        FROM employee_loan_lines l
        JOIN employee_loans h ON h.id = l.loan_id
        WHERE h.status = 'APPROVED'
        GROUP BY l.employee_name
      `);
    } else {
      result = await db.query(`
        SELECT
          a.employee_name AS employee,
          COALESCE(SUM(a.amount), 0)::float8 AS taken,
          0::float8 AS returned
        FROM employee_advance_lines a
        JOIN employee_advances h ON h.id = a.advance_id
        WHERE h.status = 'APPROVED'
        GROUP BY a.employee_name
      `);
    }

    return NextResponse.json({ success: true, balances: result.rows });
  } catch (error) {
    console.error("Balances GET error:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
