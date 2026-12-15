import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    const { id } = await params;

    const header = await db.query(
      `SELECT journal_id, journal_number, journal_date, description, status, reference_type
       FROM journal_entries
       WHERE journal_id = $1`,
      [Number(id)]
    );

    if (!header.rows.length) {
      return NextResponse.json(
        { success: false, message: "Journal nahi mili." },
        { status: 404 }
      );
    }

    const lines = await db.query(
      `SELECT
         a.account_code,
         a.account_name,
         l.entity_name,
         l.employee_id,
         l.description,
         l.debit,
         l.credit
       FROM journal_entry_lines l
       JOIN chart_of_accounts a ON a.account_id = l.account_id
       WHERE l.journal_id = $1
       ORDER BY l.journal_line_id`,
      [Number(id)]
    );

    return NextResponse.json({
      success: true,
      header: header.rows[0],
      lines: lines.rows,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

