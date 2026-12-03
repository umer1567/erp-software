import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const r = await pool.query(
      `SELECT id, shift_name AS "shiftName", days,
              to_char(time_in, 'HH24:MI') AS "timeIn", to_char(time_out, 'HH24:MI') AS "timeOut",
              to_char(late_in, 'HH24:MI') AS "lateIn", to_char(late_out, 'HH24:MI') AS "lateOut"
       FROM hr_shifts ORDER BY id DESC`
    );
    return NextResponse.json({ shifts: r.rows });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const { shiftName, days, timeIn, timeOut, lateIn, lateOut } = await req.json();
    if (!shiftName?.trim()) return NextResponse.json({ error: 'Shift name is required.' }, { status: 400 });
    if (!days?.length) return NextResponse.json({ error: 'Select at least one day.' }, { status: 400 });
    if (!timeIn || !timeOut) return NextResponse.json({ error: 'Time In and Time Out are required.' }, { status: 400 });

    await pool.query(
      `INSERT INTO hr_shifts (shift_name, days, time_in, time_out, late_in, late_out)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [shiftName.trim(), days.join(','), timeIn, timeOut, lateIn || null, lateOut || null]
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const id = Number(new URL(req.url).searchParams.get('id'));
    if (!id) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
    await pool.query('DELETE FROM hr_shifts WHERE id = $1', [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}