import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission, hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const PERMISSION_KEY = "transaction_auto_number";
const DEFAULT_FORMAT = "#PREFIX##NUMBER#";

const TRANSACTION_TYPES = [
  ["POS", "POS-"],
  ["SALES_INVOICE", "SI-"],
  ["SALES_PAYMENT", "SP-"],
  ["SALES_QUOTATION", "SQ-"],
  ["SALES_ORDER", "SO-"],
  ["DELIVERY_CHALLAN", "DC-"],
  ["SALES_RETURN", "SR-"],
  ["PURCHASE_REQUISITION", "PR-"],
  ["PROCUREMENT_REQUISITION", "PRQ-"],
  ["RFQ", "RFQ-"],
  ["PURCHASE_QUOTATION", "PQ-"],
  ["PURCHASE_ORDER", "PO-"],
  ["ITEM_RECEIPT", "IR-"],
  ["PURCHASE_INVOICE", "PI-"],
  ["SUPPLIER_PAYMENT", "SPY-"],
  ["BILL_OF_MATERIALS", "BOM-"],
  ["ASSEMBLY_BUILD", "AB-"],
  ["ASSEMBLY_UNBUILD", "AU-"],
  ["JOURNAL_ENTRY", "JV-"],
  ["MAKE_PAYMENT", "PAY-"],
  ["MAKE_RECEIPT", "REC-"],
  ["VENDORCREDIT", "VC-"],
  ["GATE_PASS_IN", "GPI-"],
  ["GATE_PASS_OUT", "GPO-"],
];

let schemaReady = null;

function ensureSchema() {
  if (!schemaReady) {
    schemaReady = pool
      .query(
        `
CREATE TABLE IF NOT EXISTS public.transaction_auto_number_configs (
    config_id BIGSERIAL PRIMARY KEY,
    company_id INTEGER NOT NULL,
    transaction_type VARCHAR(60) NOT NULL,
    form_type VARCHAR(40) NOT NULL DEFAULT 'STANDARD',
    prefix VARCHAR(50) NOT NULL DEFAULT '',
    number_length INTEGER NOT NULL DEFAULT 6
        CHECK (number_length BETWEEN 1 AND 20),
    starting_number BIGINT,
    subsidiary VARCHAR(255),
    location VARCHAR(255),
    department VARCHAR(255),
    year_wise BOOLEAN NOT NULL DEFAULT FALSE,
    month_wise BOOLEAN NOT NULL DEFAULT FALSE,
    auto_number_format VARCHAR(255) NOT NULL DEFAULT '#PREFIX##NUMBER#',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT transaction_auto_number_config_unique
        UNIQUE (company_id, transaction_type, form_type)
);

CREATE TABLE IF NOT EXISTS public.transaction_auto_number_counters (
    counter_id BIGSERIAL PRIMARY KEY,
    company_id INTEGER NOT NULL,
    transaction_type VARCHAR(60) NOT NULL,
    form_type VARCHAR(40) NOT NULL DEFAULT 'STANDARD',
    subsidiary VARCHAR(255) NOT NULL DEFAULT '',
    location VARCHAR(255) NOT NULL DEFAULT '',
    department VARCHAR(255) NOT NULL DEFAULT '',
    period_year INTEGER NOT NULL DEFAULT 0,
    period_month INTEGER NOT NULL DEFAULT 0,
    last_number BIGINT NOT NULL DEFAULT 0
        CHECK (last_number >= 0),
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT transaction_auto_number_counter_unique
        UNIQUE (company_id, transaction_type, form_type,
                subsidiary, location, department,
                period_year, period_month)
);

CREATE INDEX IF NOT EXISTS idx_transaction_auto_number_configs_company
    ON public.transaction_auto_number_configs (company_id);

CREATE INDEX IF NOT EXISTS idx_transaction_auto_number_counters_company
    ON public.transaction_auto_number_counters (company_id);

INSERT INTO permissions (permission_key, permission_name, module, description)
VALUES ('transaction_auto_number', 'Transaction Auto Number',
        'Administration', 'Manage transaction auto number configurations')
ON CONFLICT (permission_key) DO NOTHING;
        `
      )
      .catch((error) => {
        schemaReady = null;
        throw error;
      });
  }

  return schemaReady;
}

function jsonError(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    { status }
  );
}

async function getAuthorizedUser(action) {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("UNAUTHORIZED");
  }

  await requirePermission(user, PERMISSION_KEY, action);

  return user;
}

function normalizeConfig(config) {
  const numberLength = Number(config.number_length);
  const startingNumber =
    config.starting_number === "" ||
    config.starting_number === null ||
    config.starting_number === undefined
      ? null
      : Number(config.starting_number);

  if (
    !Number.isInteger(numberLength) ||
    numberLength < 1 ||
    numberLength > 20
  ) {
    throw new Error("Number Length must be between 1 and 20.");
  }

  if (
    startingNumber !== null &&
    (!Number.isSafeInteger(startingNumber) || startingNumber < 0)
  ) {
    throw new Error("Starting Number must be a valid non-negative integer.");
  }

  const prefix = String(config.prefix ?? "");
  const subsidiary = String(config.subsidiary ?? "");
  const location = String(config.location ?? "");
  const department = String(config.department ?? "");
  const format = String(config.auto_number_format || DEFAULT_FORMAT);

  if (prefix.length > 50) {
    throw new Error("Prefix cannot exceed 50 characters.");
  }

  if (
    subsidiary.length > 255 ||
    location.length > 255 ||
    department.length > 255
  ) {
    throw new Error("Subsidiary, Location and Department cannot exceed 255 characters.");
  }

  if (!format.trim() || format.length > 255) {
    throw new Error("Auto Number Format is required and cannot exceed 255 characters.");
  }

  return {
    transaction_type: config.transaction_type,
    form_type: String(config.form_type || "STANDARD"),
    prefix,
    number_length: numberLength,
    starting_number: startingNumber,
    subsidiary,
    location,
    department,
    year_wise: config.year_wise === true,
    month_wise: config.month_wise === true,
    auto_number_format: format,
  };
}

async function seedDefaults(companyId) {
  for (const [type, prefix] of TRANSACTION_TYPES) {
    await pool.query(
      `INSERT INTO public.transaction_auto_number_configs
        (company_id, transaction_type, form_type, prefix,
         number_length, starting_number, auto_number_format)
       VALUES ($1, $2, 'STANDARD', $3, 6, NULL, $4)
       ON CONFLICT (company_id, transaction_type, form_type)
       DO NOTHING`,
      [companyId, type, prefix, DEFAULT_FORMAT]
    );
  }
}

async function getConfigs(companyId) {
  const result = await pool.query(
    `SELECT config_id, transaction_type, form_type, prefix,
            number_length, starting_number, subsidiary, location,
            department, year_wise, month_wise, auto_number_format,
            is_active, updated_at
     FROM public.transaction_auto_number_configs
     WHERE company_id = $1
     ORDER BY config_id`,
    [companyId]
  );

  return result.rows;
}

function handleError(error, action) {
  console.error(`TRANSACTION AUTO NUMBER ${action} ERROR:`, error);

  if (error.message === "UNAUTHORIZED") {
    return jsonError("Please sign in again.", 401);
  }

  if (error.message === "FORBIDDEN") {
    return jsonError(
      `You do not have permission to ${action === "GET" ? "view" : "update"} Transaction Auto Number.`,
      403
    );
  }

  if (
    error.message?.includes("Number Length") ||
    error.message?.includes("Starting Number") ||
    error.message?.includes("Prefix") ||
    error.message?.includes("Subsidiary") ||
    error.message?.includes("Auto Number Format")
  ) {
    return jsonError(error.message);
  }

  return jsonError(
    "Unable to process Transaction Auto Number request. Check database tables and server logs.",
    500
  );
}

export async function GET() {
  try {
    await ensureSchema();

    const user = await getAuthorizedUser("view");

    await seedDefaults(user.companyId);

    const configs = await getConfigs(user.companyId);
    const canUpdate = await hasPermission(
      user.roleId,
      PERMISSION_KEY,
      "update"
    );

    return NextResponse.json({
      success: true,
      configs,
      permissions: {
        canView: true,
        canUpdate,
      },
    });
  } catch (error) {
    return handleError(error, "GET");
  }
}

export async function PUT(request) {
  let client;

  try {
    const user = await getAuthorizedUser("update");

    let body;

    try {
      body = await request.json();
    } catch {
      return jsonError("Invalid request body.");
    }

    if (!Array.isArray(body?.configs) || body.configs.length === 0) {
      return jsonError("No numbering configurations were provided.");
    }

    const allowedTypes = new Set(TRANSACTION_TYPES.map(([type]) => type));
    const seenTypes = new Set();
    const configs = [];

    for (const item of body.configs) {
      if (!item || !allowedTypes.has(item.transaction_type)) {
        return jsonError("An unsupported transaction type was submitted.");
      }

      if (seenTypes.has(item.transaction_type)) {
        return jsonError("Duplicate transaction type found.");
      }

      seenTypes.add(item.transaction_type);
      configs.push(normalizeConfig(item));
    }

    client = await pool.connect();
    await client.query("BEGIN");

    for (const config of configs) {
      await client.query(
        `INSERT INTO public.transaction_auto_number_configs (
           company_id, transaction_type, form_type, prefix,
           number_length, starting_number, subsidiary, location,
           department, year_wise, month_wise, auto_number_format,
           updated_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,CURRENT_TIMESTAMP)
         ON CONFLICT (company_id, transaction_type, form_type)
         DO UPDATE SET
           prefix = EXCLUDED.prefix,
           number_length = EXCLUDED.number_length,
           starting_number = EXCLUDED.starting_number,
           subsidiary = EXCLUDED.subsidiary,
           location = EXCLUDED.location,
           department = EXCLUDED.department,
           year_wise = EXCLUDED.year_wise,
           month_wise = EXCLUDED.month_wise,
           auto_number_format = EXCLUDED.auto_number_format,
           updated_at = CURRENT_TIMESTAMP`,
        [
          user.companyId,
          config.transaction_type,
          config.form_type,
          config.prefix,
          config.number_length,
          config.starting_number,
          config.subsidiary,
          config.location,
          config.department,
          config.year_wise,
          config.month_wise,
          config.auto_number_format,
        ]
      );
    }

    await client.query("COMMIT");

    const savedConfigs = await getConfigs(user.companyId);

    return NextResponse.json({
      success: true,
      message: "Transaction numbering configurations saved successfully.",
      configs: savedConfigs,
    });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK").catch(() => {});
    }

    return handleError(error, "PUT");
  } finally {
    client?.release();
  }
}