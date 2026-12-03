import { NextResponse } from 'next/server';
import pool from '@/lib/db';

export async function GET() {
  try {
    const { rows } = await pool.query(
      'SELECT id, name, description FROM hr_designations ORDER BY name'
    );
    return NextResponse.json({ data: rows });
  } catch (err) {
    return NextResponse.json({ message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { name, description } = await request.json();

    if (!name || !name.trim()) {
      return NextResponse.json(
        { message: 'Designation name is required.' },
        { status: 400 }
      );
    }

    const { rows } = await pool.query(
      `INSERT INTO hr_designations (name, description)
       VALUES ($1, $2) RETURNING id, name, description`,
      [name.trim(), (description || '').trim() || null]
    );

    return NextResponse.json({ data: rows[0] });
  } catch (err) {
    const message =
      err.code === '23505' ? 'This designation already exists.' : err.message;
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const { id, name, description } = await request.json();

    if (!id || !name || !name.trim()) {
      return NextResponse.json(
        { message: 'Designation id and name are required.' },
        { status: 400 }
      );
    }

    const { rows } = await pool.query(
      `UPDATE hr_designations SET name = $1, description = $2
       WHERE id = $3 RETURNING id, name, description`,
      [name.trim(), (description || '').trim() || null, id]
    );

    return NextResponse.json({ data: rows[0] });
  } catch (err) {
    const message =
      err.code === '23505' ? 'This designation already exists.' : err.message;
    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ message: 'Id is required.' }, { status: 400 });
    }

    await pool.query('DELETE FROM hr_designations WHERE id = $1', [id]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ message: err.message }, { status: 500 });
  }
}