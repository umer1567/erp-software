import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
// GET /api/hr/salary-payable
//   -> Salary JV vouchers ki list (dropdown ke liye)
// GET /api/hr/salary-payable?voucher=JV-00041
//   -> us voucher ke employees + net payable (paid amount ghata kar)
export async function GET(req) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    const { searchParams } = new URL(req.url);
    const voucher = searchParams.get("voucher");

    // Voucher list
    if (!voucher) {
      const { rows } = await db.query(`
        SELECT
          jv_no,
          MIN(journal_id)  AS journal_id,
          MIN(from_date)   AS from_date,
          MAX(to_date)     AS to_date,
          COUNT(*)::int    AS employees,
          SUM(net_amount)  AS total_net
        FROM employee_salary_jv
        GROUP BY jv_no
        ORDER BY MAX(id) DESC
      `);

      return NextResponse.json(rows);
    }

    // Selected voucher ke employees
    const { rows } = await db.query(
      `
      SELECT
        s.employee_id,
        s.employee_name,
        s.net_amount,
        COALESCE(p.paid, 0) AS paid,
        s.net_amount - COALESCE(p.paid, 0) AS net_payable
      FROM employee_salary_jv s
      LEFT JOIN (
        SELECT employee_id, salary_jv_no, SUM(amount) AS paid
        FROM hr_payments
        WHERE salary_jv_no IS NOT NULL
        GROUP BY employee_id, salary_jv_no
      ) p
        ON p.employee_id = s.employee_id
       AND p.salary_jv_no = s.jv_no
      WHERE s.jv_no = $1
      ORDER BY s.id
      `,
      [voucher]
    );

    return NextResponse.json(rows.filter((r) => Number(r.net_payable) > 0));
  } catch (err) {
    console.error("Salary payable GET error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

