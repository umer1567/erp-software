import { NextResponse } from "next/server";

import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/reports/current-user
 *
 * Returns the signed-in user's own username, full name and role name.
 * Used only to print "Printed by" on report print previews and PDFs.
 * It never returns anything about other users.
 */
export async function GET() {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const result = await pool.query(
      `
      SELECT
        u.username,
        u.full_name,
        r.role_name
      FROM public.users u
      LEFT JOIN public.roles r
        ON r.role_id = $2
      WHERE u.user_id = $1
      LIMIT 1
      `,
      [currentUser.userId, currentUser.roleId]
    );

    const row = result.rows[0] || {};

    return NextResponse.json(
      {
        success: true,
        username: row.username || null,
        full_name: row.full_name || null,
        role_name: row.role_name || null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("CURRENT USER (PRINTED BY) ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load the current user." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}