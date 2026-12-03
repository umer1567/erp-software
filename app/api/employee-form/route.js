
import { NextResponse } from "next/server";
import pool from "@/lib/db";

const SELECT = `
  SELECT
    e.id,
    e.employee_number AS "number",
    e.name,
    e.father_husband AS "fatherHusband",
    to_char(e.hired_date, 'YYYY-MM-DD') AS "hiredDate",
    to_char(e.birthdate, 'YYYY-MM-DD') AS "birthdate",
    e.gender, e.cnic, e.email, e.phone, e.city, e.address,
    e.designation, e.department,
    e.employee_type AS "employeeType",
    e.working_status AS "workingStatus",
    e.basic_salary::float AS "basicSalary",
    e.allowances::float AS "allowances",
    e.deductions::float AS "deductions",
    e.shift_id AS "shiftId",
    s.shift_name AS "shiftName"
  FROM employees e
  LEFT JOIN hr_shifts s ON s.id = e.shift_id
`;

export async function GET() {
  try {
    const { rows } = await pool.query(`${SELECT} ORDER BY e.id DESC`);
    return NextResponse.json(rows);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const b = await req.json();

    const { rows } = await pool.query(
      `INSERT INTO employees
        (name, father_husband, hired_date, birthdate, gender, cnic, email,
         phone, city, address, designation, department, employee_type,
         working_status, basic_salary, allowances, deductions, shift_id)
       VALUES
        ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
       RETURNING id`,
      [
        b.name, b.fatherHusband || null, b.hiredDate, b.birthdate || null,
        b.gender, b.cnic || null, b.email || null, b.phone || null,
        b.city || null, b.address || null, b.designation || null,
        b.department, b.employeeType, b.workingStatus || "Working",
        b.basicSalary || 0, b.allowances || 0, b.deductions || 0,
        b.shiftId || null
      ]
    );

    const saved = await pool.query(`${SELECT} WHERE e.id = $1`, [rows[0].id]);
    return NextResponse.json(saved.rows[0]);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
