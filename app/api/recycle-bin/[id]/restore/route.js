import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { getModuleConfig } from "@/lib/recycle-bin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body, status = 200) {
  return NextResponse.json(body, { status });
}

async function restore(_request, { params }) {
  const client = await pool.connect();
  try {
    const user = await getCurrentUser();
    if (!user) return json({ success: false, message: "Unauthorized." }, 401);

    if (!(await hasPermission(Number(user.roleId), "recycle_bin", "update"))) {
      return json({ success: false, message: "You do not have permission to restore records." }, 403);
    }

    const { id } = await params;
    const archiveId = Number(id);
    if (!Number.isSafeInteger(archiveId) || archiveId <= 0) {
      return json({ success: false, message: "Invalid record ID." }, 400);
    }

    await client.query("BEGIN");

    const found = await client.query(
      `SELECT * FROM public.recycle_bin_items WHERE recycle_bin_id = $1 FOR UPDATE`,
      [archiveId]
    );
    if (found.rowCount === 0) {
      await client.query("ROLLBACK");
      return json({ success: false, message: "Recycle Bin record not found." }, 404);
    }

    const item = found.rows[0];
    const config = getModuleConfig(item.module_key);
    if (!config) {
      await client.query("ROLLBACK");
      return json({ success: false, message: "Unsupported module." }, 400);
    }

    const colRes = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1`,
      [config.table]
    );
    const columns = new Set(colRes.rows.map((r) => r.column_name));

    const sets = ["deleted_at = NULL"];
    if (columns.has("deleted_by")) sets.push("deleted_by = NULL");
    if (config.table === "products" && columns.has("is_active")) sets.push("is_active = TRUE");
    if (columns.has("updated_at")) sets.push("updated_at = CURRENT_TIMESTAMP");

    const updated = await client.query(
      `UPDATE public.${config.table} SET ${sets.join(", ")}
       WHERE ${config.idColumn} = $1`,
      [Number(item.source_record_id)]
    );
    if (updated.rowCount !== 1) {
      await client.query("ROLLBACK");
      return json({ success: false, message: "Original record no longer exists." }, 404);
    }

    await client.query(`DELETE FROM public.recycle_bin_items WHERE recycle_bin_id = $1`, [archiveId]);
    await client.query("COMMIT");

    return json({ success: true, message: "Record restored successfully." });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("RESTORE RECYCLE BIN ERROR:", error);
    return json({ success: false, message: "Unable to restore the record." }, 500);
  } finally {
    client.release();
  }
}

export const POST = restore;
export const PATCH = restore;
export const PUT = restore;