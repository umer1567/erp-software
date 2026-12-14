import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const db = await getTenantDb(user);
    const { searchParams } = new URL(request.url);

    const month = searchParams.get("month");
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const selectedMonth = month || new Date().toISOString().slice(0, 7);

    const employeesResult = await db.query(
      `
      SELECT
        e.id,
        e.name,
        COALESCE(e.basic_salary, 0) AS "basicSalary",
        e.department,
        e.designation,
        e.shift_id AS "shiftId",
        s.shift_name AS "shiftName",
        s.time_in::text AS "shiftTimeIn",
        s.time_out::text AS "shiftTimeOut",
        COALESCE((
          SELECT SUM(l.per_month_amount)
          FROM employee_loan_lines l
          JOIN employee_loans h ON h.id = l.loan_id
          WHERE LOWER(TRIM(l.employee_name)) = LOWER(TRIM(e.name))
            AND h.deduction_start_date IS NOT NULL
            AND (
              (EXTRACT(YEAR FROM to_date($1, 'YYYY-MM')) * 12
                + EXTRACT(MONTH FROM to_date($1, 'YYYY-MM')))
              -
              (EXTRACT(YEAR FROM h.deduction_start_date) * 12
                + EXTRACT(MONTH FROM h.deduction_start_date))
            ) BETWEEN 0 AND
              CEIL(l.total_loan_amount / NULLIF(l.per_month_amount, 0)) - 1
        ), 0) AS "loanAmount",
        COALESCE((
          SELECT SUM(a.amount)
          FROM employee_advance_lines a
          JOIN employee_advances h ON h.id = a.advance_id
          WHERE LOWER(TRIM(a.employee_name)) = LOWER(TRIM(e.name))
            AND TO_CHAR(h.advance_date, 'YYYY-MM') = $1
        ), 0) AS "advanceAmount",
        COALESCE((
          SELECT SUM(
            GREATEST(0,
              LEAST(lv.end_date, (to_date($1, 'YYYY-MM') + INTERVAL '1 month - 1 day')::date)
              - GREATEST(lv.start_date, to_date($1, 'YYYY-MM')::date)
              + 1
            )
          )
          FROM hr_leave_applications lv
          WHERE lv.employee_id = e.id
            AND lv.end_date >= to_date($1, 'YYYY-MM')
            AND lv.start_date <= (to_date($1, 'YYYY-MM') + INTERVAL '1 month - 1 day')::date
        ), 0)::int AS "leaveDays"
      FROM employees e
      LEFT JOIN hr_shifts s ON s.id = e.shift_id
      WHERE NOT EXISTS (
        SELECT 1 FROM employee_salary_jv j
        WHERE j.employee_id = e.id
          AND j.from_date = $2::date
          AND j.to_date = $3::date
      )
      ORDER BY e.name
      `,
      [selectedMonth, from, to]
    );

    let dayRecords = [];
    let leaveRecords = [];

    if (month) {
      const daysResult = await db.query(
        `
        SELECT
          employee_id AS "employeeId",
          employee_name AS "employeeName",
          attendance_date::text AS date,
          status,
          TO_CHAR(in_time, 'HH24:MI') AS "inTime",
          TO_CHAR(out_time, 'HH24:MI') AS "outTime"
        FROM employee_attendance_days
        WHERE TO_CHAR(attendance_date, 'YYYY-MM') = $1
        ORDER BY attendance_date
        `,
        [month]
      );

      dayRecords = daysResult.rows;

      const leaveResult = await db.query(
        `
        SELECT
          lv.employee_id AS "employeeId",
          lv.start_date::text AS "startDate",
          lv.end_date::text AS "endDate"
        FROM hr_leave_applications lv
        WHERE lv.end_date >= to_date($1, 'YYYY-MM')
          AND lv.start_date <= (to_date($1, 'YYYY-MM') + INTERVAL '1 month - 1 day')::date
        `,
        [month]
      );

      leaveRecords = leaveResult.rows;
    }

    return NextResponse.json({
      success: true,
      employees: employeesResult.rows,
      dayRecords,
      leaveRecords,
    });
  } catch (error) {
    console.error("Attendance GET error:", error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: error.status || 500 }
    );
  }
}

export async function POST(request) {
  let client;
  let transactionStarted = false;

  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const db = await getTenantDb(user);
    client = await db.connect();

    const body = await request.json();
    const { employeeIds, month, attendance } = body;

    if (!month || !Array.isArray(employeeIds) || !Array.isArray(attendance)) {
      return NextResponse.json(
        { success: false, message: "Invalid attendance data" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");
    transactionStarted = true;

    for (const employeeId of employeeIds) {
      const employeeResult = await client.query(
        "SELECT name FROM employees WHERE id = $1",
        [employeeId]
      );

      if (!employeeResult.rows.length) continue;

      const employeeName = employeeResult.rows[0].name;

      for (const item of attendance) {
        if (!item.date) continue;

        const date = String(item.date).slice(0, 10);
        const dayDate = new Date(`${date}T00:00:00`);
        const isSunday = dayDate.getDay() === 0;

        const status = isSunday ? "Rest" : item.status;
        const inTime = isSunday ? null : (item.inTime || null);
        const outTime = isSunday ? null : (item.outTime || null);

        await client.query(
          `
          INSERT INTO employee_attendance_days
            (employee_id, employee_name, attendance_date, status, in_time, out_time)
          VALUES ($1, $2, $3, $4, $5, $6)
          ON CONFLICT (employee_id, attendance_date)
          DO UPDATE SET
            employee_name = EXCLUDED.employee_name,
            status = EXCLUDED.status,
            in_time = EXCLUDED.in_time,
            out_time = EXCLUDED.out_time
          `,
          [employeeId, employeeName, date, status, inTime, outTime]
        );
      }
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json({
      success: true,
      message: "Attendance saved successfully",
    });
  } catch (error) {
    if (client && transactionStarted) {
      await client.query("ROLLBACK").catch(() => {});
    }

    console.error("Attendance POST error:", error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: error.status || 500 }
    );
  } finally {
    client?.release();
  }
}
