import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { MODULE_KEYS } from "@/lib/recycle-bin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

function json(body, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
  });
}

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) return json({ success: false, message: "Unauthorized." }, 401);

    const allowed = await hasPermission(Number(user.roleId), "recycle_bin", "view");
    if (!allowed) {
      return json({ success: false, message: "You do not have permission to view the Recycle Bin." }, 403);
    }

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit")) || 25));
    const moduleKey = String(searchParams.get("module") || "").trim();
    const search = String(searchParams.get("search") || "").trim().toLowerCase();

    if (moduleKey && !MODULE_KEYS.includes(moduleKey)) {
      return json({ success: false, message: "Invalid Recycle Bin module filter." }, 400);
    }

    const result = await pool.query(
      `SELECT r.recycle_bin_id, r.company_id, r.module_key, r.source_table,
              r.source_record_id, r.record_label, r.deleted_by,
              COALESCE(u.full_name, u.username) AS deleted_by_name,
              r.deleted_at, r.deletion_reason
       FROM public.recycle_bin_items r
       LEFT JOIN public.users u ON u.user_id = r.deleted_by
       ${moduleKey ? "WHERE r.module_key = $1" : ""}
       ORDER BY r.deleted_at DESC, r.recycle_bin_id DESC`,
      moduleKey ? [moduleKey] : []
    );

    const all = result.rows
      .map((r) => ({
        ...r,
        recycle_bin_id: Number(r.recycle_bin_id),
        source_record_id: String(r.source_record_id),
        archive_source: "tenant",
      }))
      .filter((r) =>
        !search ||
        [r.record_label, r.module_key, r.source_table, r.source_record_id, r.deleted_by_name, r.deletion_reason]
          .some((v) => String(v ?? "").toLowerCase().includes(search))
      );

    const total = all.length;
    const totalPages = Math.ceil(total / limit);
    const offset = (page - 1) * limit;

    return json({
      success: true,
      records: all.slice(offset, offset + limit),
      pagination: {
        page, limit, total, totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
      filters: { module: moduleKey || null, search: search || null },
    });
  } catch (error) {
    console.error("GET RECYCLE BIN ERROR:", error);
    if (error.code === "42P01") {
      return json({ success: false, message: "recycle_bin_items table is missing. Run the SQL first." }, 503);
    }
    return json({ success: false, message: "Unexpected error while loading the Recycle Bin." }, 500);
  }
}