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

export async function DELETE(_request, { params }) {
  const client = await pool.connect();
  try {
    const user = await getCurrentUser();
    if (!user) return json({ success: false, message: "Unauthorized." }, 401);

    if (!(await hasPermission(Number(user.roleId), "recycle_bin", "delete"))) {
      return json({ success: false, message: "You do not have permission to permanently delete records." }, 403);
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

    if (config) {
      await client.query(
        `DELETE FROM public.${config.table}
         WHERE ${config.idColumn} = $1 AND deleted_at IS NOT NULL`,
        [Number(item.source_record_id)]
      );
    }

    await client.query(`DELETE FROM public.recycle_bin_items WHERE recycle_bin_id = $1`, [archiveId]);
    await client.query("COMMIT");

    return json({ success: true, message: "Record permanently deleted." });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("PERMANENT DELETE ERROR:", error);
    if (error.code === "23503") {
      return json({ success: false, message: "This record is used elsewhere and cannot be permanently deleted." }, 409);
    }
    return json({ success: false, message: "Unable to permanently delete the record." }, 500);
  } finally {
    client.release();
  }
}