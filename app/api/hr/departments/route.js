import { NextResponse } from 'next/server';
import pool from '@/lib/db'; // apni existing db connection ka path yahan lagayein

export async function GET() {
  const { rows } = await pool.query('SELECT * FROM hr_departments ORDER BY id DESC');
  return NextResponse.json(rows);
}

export async function POST(req) {
  const { name, description } = await req.json();
  if (!name?.trim()) return NextResponse.json({ error: 'Name required' }, { status: 400 });
  try {
    const { rows } = await pool.query(
      'INSERT INTO hr_departments (name, description) VALUES ($1, $2) RETURNING *',
      [name.trim(), description || null]
    );
    return NextResponse.json(rows[0]);
  } catch (e) {
    return NextResponse.json({ error: 'Department already exists' }, { status: 400 });
  }
}

export async function PUT(req) {
  const { id, name, description } = await req.json();
  const { rows } = await pool.query(
    'UPDATE hr_departments SET name=$1, description=$2 WHERE id=$3 RETURNING *',
    [name.trim(), description || null, id]
  );
  return NextResponse.json(rows[0]);
}

export async function DELETE(req) {
  const { id } = await req.json();
  await pool.query('DELETE FROM hr_departments WHERE id=$1', [id]);
  return NextResponse.json({ ok: true });
}