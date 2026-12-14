
import { NextResponse } from 'next/server';
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
const clean = (v) => (v === '' || v === undefined ? null : v);

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));

    // Single transaction details for View / Edit
    if (id) {
      const headResult = await db.query(
        `SELECT
          id,
          transaction_no,
          status,
          subsidiary,
          advance_date::text AS date,
          advance_type AS type,
          location,
          bank_account AS "bankAccount",
          cheque_number AS "chequeNumber",
          cheque_date::text AS "chequeDate",
          due_date::text AS "dueDate",
          department,
          project,
          memo
         FROM employee_advances
         WHERE id = $1`,
        [id]
      );

      if (!headResult.rows.length) {
        return NextResponse.json(
          { success: false, message: 'Transaction not found.' },
          { status: 404 }
        );
      }

      const linesResult = await db.query(
        `SELECT
          employee_name AS employee,
          memo,
          amount
         FROM employee_advance_lines
         WHERE advance_id = $1
         ORDER BY id`,
        [id]
      );

      return NextResponse.json({
        success: true,
        head: headResult.rows[0],
        lines: linesResult.rows,
      });
    }

    // All saved transactions for listing
    const result = await db.query(`
      SELECT
        h.id,
        h.transaction_no,
        h.status,
        h.advance_date::text AS date,
        h.advance_type,
        h.memo AS head_memo,
        STRING_AGG(
          DISTINCT a.employee_name,
          ', ' ORDER BY a.employee_name
        ) AS employee_name
      FROM employee_advances h
      LEFT JOIN employee_advance_lines a ON a.advance_id = h.id
      GROUP BY h.id
      ORDER BY h.id DESC
    `);

    return NextResponse.json({
      success: true,
      rows: result.rows,
    });
  } catch (error) {
    console.error('Advances GET error:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  let client;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    client = await db.connect();

    const b = await request.json();
    const lines = Array.isArray(b.lines) ? b.lines : [];

    if (!lines.length) {
      return NextResponse.json(
        { success: false, message: 'Please select at least one employee.' },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    const next = await client.query(
      `SELECT COALESCE(MAX(id), 0) + 1 AS n FROM employee_advances`
    );

    const transactionNo = `ADV-${String(next.rows[0].n).padStart(4, '0')}`;

    const head = await client.query(
      `INSERT INTO employee_advances
        (transaction_no, status, subsidiary, advance_date, advance_type,
         location, bank_account, cheque_number, cheque_date, due_date,
         department, project, memo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id`,
      [
        transactionNo, clean(b.status), clean(b.subsidiary),
        clean(b.date), clean(b.type), clean(b.location),
        clean(b.bankAccount), clean(b.chequeNumber),
        clean(b.chequeDate), clean(b.dueDate),
        clean(b.department), clean(b.project), clean(b.memo),
      ]
    );

    for (const line of lines) {
      await client.query(
        `INSERT INTO employee_advance_lines
          (advance_id, employee_name, memo, amount)
         VALUES ($1,$2,$3,$4)`,
        [
          head.rows[0].id,
          line.employee,
          clean(line.memo),
          Number(line.amount) || 0,
        ]
      );
    }

    await client.query('COMMIT');

    return NextResponse.json({
      success: true,
      id: head.rows[0].id,
      transactionNo,
    });
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error('Advances POST error:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

export async function PUT(request) {
  let client;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    client = await db.connect();

    const b = await request.json();
    const id = Number(b.id);
    const lines = Array.isArray(b.lines) ? b.lines : [];

    if (!id || !lines.length) {
      return NextResponse.json(
        { success: false, message: 'Record ID and employee lines are required.' },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    const updated = await client.query(
      `UPDATE employee_advances SET
        status=$1, subsidiary=$2, advance_date=$3, advance_type=$4,
        location=$5, bank_account=$6, cheque_number=$7, cheque_date=$8,
        due_date=$9, department=$10, project=$11, memo=$12
       WHERE id=$13
       RETURNING id`,
      [
        clean(b.status), clean(b.subsidiary), clean(b.date),
        clean(b.type), clean(b.location), clean(b.bankAccount),
        clean(b.chequeNumber), clean(b.chequeDate), clean(b.dueDate),
        clean(b.department), clean(b.project), clean(b.memo), id,
      ]
    );

    if (!updated.rows.length) {
      throw new Error('Transaction not found.');
    }

    await client.query(
      `DELETE FROM employee_advance_lines WHERE advance_id=$1`,
      [id]
    );

    for (const line of lines) {
      await client.query(
        `INSERT INTO employee_advance_lines
          (advance_id, employee_name, memo, amount)
         VALUES ($1,$2,$3,$4)`,
        [id, line.employee, clean(line.memo), Number(line.amount) || 0]
      );
    }

    await client.query('COMMIT');

    return NextResponse.json({ success: true });
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error('Advances PUT error:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

export async function DELETE(request) {
  let client;
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    client = await db.connect();

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'Record ID is required.' },
        { status: 400 }
      );
    }

    await client.query('BEGIN');

    await client.query(
      `DELETE FROM employee_advance_lines WHERE advance_id=$1`,
      [id]
    );

    const deleted = await client.query(
      `DELETE FROM employee_advances WHERE id=$1 RETURNING id`,
      [id]
    );

    if (!deleted.rows.length) {
      throw new Error('Transaction not found.');
    }

    await client.query('COMMIT');

    return NextResponse.json({ success: true });
  } catch (error) {
    if (client) await client.query('ROLLBACK');
    console.error('Advances DELETE error:', error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}


