import { NextResponse } from "next/server";
import pool from "@/lib/db";

const SALES_CODES = ["4100"];
const CREDIT_CODES = ["1300", "1100", "1110", "1200", "1210"];

export async function GET(req) {
  const type = new URL(req.url).searchParams.get("type");
  const codes =
    type === "sales" ? SALES_CODES : type === "credit" ? CREDIT_CODES : null;

  try {
    const { rows } = await pool.query(
      `SELECT account_id, account_code, account_name
       FROM chart_of_accounts
       WHERE ($1::text[] IS NULL OR account_code = ANY($1))
         AND COALESCE(is_active, true) = true
       ORDER BY account_code`,
      [codes]
    );

    return NextResponse.json(rows);
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
