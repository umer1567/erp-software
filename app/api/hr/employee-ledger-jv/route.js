import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const employee = (searchParams.get('employee') || '').trim();

    const result = await pool.query(
      `SELECT to_char(jv_date, 'YYYY-MM-DD') AS date,
              jv_no AS voucher,
              net_amount
       FROM employee_salary_jv
       WHERE LOWER(TRIM(employee_name)) = LOWER(TRIM($1))
       ORDER BY jv_date, id`,
      [employee]
    );

    const rows = result.rows.map((r) => ({
      date: r.date,
      voucher: r.voucher,
      type: 'Salary JV',
      debit: 0,
      credit: Number(r.net_amount),
      balance: 0,
    }));

    return NextResponse.json({ success: true, rows });
  } catch (error) {
    console.error('Ledger JV error:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}