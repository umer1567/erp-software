import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        t.employee_id,
        t.employee_name,
        t.total_net,
        COALESCE(p.paid, 0) AS paid,
        t.total_net - COALESCE(p.paid, 0) AS remaining
      FROM (
        SELECT
          employee_id,
          MAX(employee_name) AS employee_name,
          SUM(
            COALESCE(gross_amount, 0)
            - COALESCE(loan_deduction, 0)
            - COALESCE(advance_deduction, 0)
          ) AS total_net
        FROM employee_attendance
        WHERE jv_generated = true
        GROUP BY employee_id
      ) t
      LEFT JOIN (
        SELECT employee_id, SUM(amount) AS paid
        FROM hr_payments
        WHERE payment_type = 'Salary' AND status = 'APPROVED'
        GROUP BY employee_id
      ) p ON p.employee_id = t.employee_id
      WHERE t.total_net - COALESCE(p.paid, 0) > 0
      ORDER BY t.employee_name
    `);

    return NextResponse.json({ success: true, payables: result.rows });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}