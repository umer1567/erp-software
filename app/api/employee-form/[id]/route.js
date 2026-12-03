import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function PUT(req, { params }) {
  try {
    const { id } = await params;
    const b = await req.json();
    await pool.query(
      `UPDATE employees SET
         name=$1, father_husband=$2, hired_date=$3, birthdate=$4, gender=$5, cnic=$6, email=$7,
         phone=$8, city=$9, address=$10, designation=$11, department=$12, employee_type=$13,
         working_status=$14, basic_salary=$15, allowances=$16, deductions=$17
       WHERE id=$18`,
      [b.name, b.fatherHusband || null, b.hiredDate, b.birthdate || null, b.gender, b.cnic || null,
       b.email || null, b.phone || null, b.city || null, b.address || null, b.designation || null,
       b.department, b.employeeType, b.workingStatus || "Working",
       b.basicSalary || 0, b.allowances || 0, b.deductions || 0, id]
    );
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(_req, { params }) {
  try {
    const { id } = await params;
    await pool.query("DELETE FROM employees WHERE id=$1", [id]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}