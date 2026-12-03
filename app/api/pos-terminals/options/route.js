import { NextResponse } from "next/server";
import pool from "@/lib/db";

export async function GET() {
  try {
    const users = await pool.query(
      `
      SELECT user_id, full_name, username
      FROM users
      WHERE is_active = true
      ORDER BY full_name
      `
    );

    const warehouses = await pool.query(
      `
      SELECT warehouse_id, warehouse_name
      FROM warehouses
      WHERE is_active = true
      ORDER BY warehouse_name
      `
    );

    return NextResponse.json({
      success: true,
      users: users.rows,
      warehouses: warehouses.rows,
    });
  } catch (error) {
    console.error("TERMINAL OPTIONS ERROR:", error);

    return NextResponse.json(
      {
        message: "Failed to load options.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}