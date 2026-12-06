import pool from "@/lib/db";

const ARCHIVABLE_MODULES = Object.freeze({
  customers: { table: "customers", idColumn: "customer_id", labelColumn: "customer_name" },
  product_categories: { table: "product_categories", idColumn: "category_id", labelColumn: "category_name" },
  products: { table: "products", idColumn: "product_id", labelColumn: "product_name" },
  suppliers: { table: "suppliers", idColumn: "supplier_id", labelColumn: "supplier_name" },
  warehouses: { table: "warehouses", idColumn: "warehouse_id", labelColumn: "warehouse_name" },
});

export function getModuleConfig(moduleKey) {
  return ARCHIVABLE_MODULES[moduleKey] || null;
}

export const MODULE_KEYS = Object.keys(ARCHIVABLE_MODULES);

export async function archiveAndSoftDelete(
  user,
  { moduleKey, recordId, validateRecord = null, deletionReason = null }
) {
  const config = ARCHIVABLE_MODULES[moduleKey];
  if (!config) throw new Error("Unsupported Recycle Bin module.");

  const id = Number(recordId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return { success: false, status: 400, message: "Invalid record ID." };
  }

  const companyId = Number(user?.companyId ?? 0) || null;
  const deletedBy = user?.userId ?? null;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const colRes = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1`,
      [config.table]
    );
    const columns = new Set(colRes.rows.map((r) => r.column_name));

    if (!columns.has(config.idColumn)) {
      throw new Error(`${config.idColumn} does not exist in ${config.table}.`);
    }
    if (!columns.has("deleted_at")) {
      throw new Error(`deleted_at column is missing in ${config.table}.`);
    }

    const selected = await client.query(
      `SELECT * FROM public.${config.table}
       WHERE ${config.idColumn} = $1 FOR UPDATE`,
      [id]
    );

    if (selected.rowCount === 0) {
      await client.query("ROLLBACK");
      return { success: false, status: 404, message: "Record not found." };
    }

    const record = selected.rows[0];

    if (record.deleted_at) {
      await client.query("ROLLBACK");
      return { success: false, status: 409, message: "This record is already in the Recycle Bin." };
    }

    if (validateRecord) {
      const validation = await validateRecord(client, record);
      if (validation) {
        await client.query("ROLLBACK");
        return {
          success: false,
          status: validation.status || 409,
          message: validation.message || "This record cannot be deleted.",
        };
      }
    }

    const archive = await client.query(
      `INSERT INTO public.recycle_bin_items
        (company_id, module_key, source_table, source_record_id, record_label,
         deleted_by, deleted_at, deletion_reason, record_snapshot)
       VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP,$7,$8::jsonb)
       RETURNING recycle_bin_id`,
      [
        companyId,
        moduleKey,
        config.table,
        String(id),
        record[config.labelColumn] || String(id),
        deletedBy,
        deletionReason,
        JSON.stringify(record),
      ]
    );

    const updates = ["deleted_at = CURRENT_TIMESTAMP"];
    const values = [];

    if (config.table === "products" && columns.has("is_active")) {
      updates.push("is_active = FALSE");
    }
    if (columns.has("deleted_by")) {
      values.push(deletedBy);
      updates.push(`deleted_by = $${values.length}`);
    }
    if (columns.has("updated_at")) {
      updates.push("updated_at = CURRENT_TIMESTAMP");
    }

    values.push(id);

    const updated = await client.query(
      `UPDATE public.${config.table}
       SET ${updates.join(", ")}
       WHERE ${config.idColumn} = $${values.length} AND deleted_at IS NULL
       RETURNING *`,
      values
    );

    if (updated.rowCount !== 1) {
      throw new Error("The source record could not be archived.");
    }

    await client.query("COMMIT");

    return { success: true, archiveId: archive.rows[0].recycle_bin_id, record: updated.rows[0] };
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("RECYCLE BIN ARCHIVE ERROR:", error);
    throw error;
  } finally {
    client.release();
  }
}