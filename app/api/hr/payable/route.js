import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const db = await getTenantDb(user);

    const result = await db.query(`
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
          SUM(COALESCE(net_amount, 0)) AS total_net
        FROM employee_salary_jv
        GROUP BY employee_id
      ) t
      LEFT JOIN (
        SELECT
          employee_id,
          SUM(amount) AS paid
        FROM hr_payments
        WHERE payment_type = 'Salary'
          AND status = 'APPROVED'
        GROUP BY employee_id
      ) p ON p.employee_id = t.employee_id
      WHERE t.total_net - COALESCE(p.paid, 0) > 0
      ORDER BY t.employee_name
    `);

    return NextResponse.json({
      success: true,
      payables: result.rows,
    });
  } catch (error) {
    console.error("HR Payable API Error:", error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
