import { NextResponse } from "next/server";
import pool, { getCompanyPool } from "@/lib/db";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const PAY_TYPES = ["both", "deposit", "payment"];

function isRealDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function dayBefore(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${mm}-${dd}`;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100 || 0;
}

function badRequest(message) {
  return NextResponse.json({ success: false, message }, { status: 400 });
}

// Companies this user may use: membership, active company, ACTIVE database.
async function getAllowedCompanies(userId) {
  const result = await pool.query(
    `SELECT c.company_id, c.company_name
     FROM user_companies uc
     JOIN companies c ON c.company_id = uc.company_id
     JOIN company_databases cd ON cd.company_id = uc.company_id
     WHERE uc.user_id = $1
       AND uc.deleted_at IS NULL
       AND c.is_active = TRUE
       AND cd.status = 'ACTIVE'
     ORDER BY c.company_name`,
    [userId]
  );

  return result.rows.map((row) => ({
    company_id: Number(row.company_id),
    company_name: row.company_name,
  }));
}

// POSTED journal lines on cash/bank accounts only (chart_of_accounts.is_cash_bank).
// $1 = location (warehouse name) or NULL.
// Location is found through the source document, so manual journals have none.
const BASE_SQL = `
  SELECT jel.journal_line_id,
         jel.account_id,
         je.journal_id,
         je.journal_number,
         je.journal_date AS jd,
         COALESCE(NULLIF(jel.description, ''), je.description) AS description,
         jel.entity_name,
         COALESCE(jel.debit, 0) AS debit,
         COALESCE(jel.credit, 0) AS credit,
         (SELECT string_agg(DISTINCT oa.account_name, ', ' ORDER BY oa.account_name)
            FROM journal_entry_lines ol
            JOIN chart_of_accounts oa ON oa.account_id = ol.account_id
           WHERE ol.journal_id = jel.journal_id
             AND ol.account_id <> jel.account_id) AS counter_accounts
  FROM journal_entry_lines jel
  JOIN journal_entries je ON je.journal_id = jel.journal_id
  JOIN chart_of_accounts ca ON ca.account_id = jel.account_id AND ca.is_cash_bank = TRUE
  LEFT JOIN purchases p
    ON je.reference_type = 'PURCHASE' AND p.purchase_id = je.reference_id
  LEFT JOIN sales_invoices si
    ON je.reference_type = 'SALES_INVOICE' AND si.invoice_id = je.reference_id
  LEFT JOIN sales_returns sr
    ON je.reference_type = 'SALES_RETURN' AND sr.return_id = je.reference_id
  LEFT JOIN warehouses w
    ON w.warehouse_id = COALESCE(p.warehouse_id, si.warehouse_id, sr.warehouse_id)
  WHERE je.status = 'POSTED'
    AND ($1::text IS NULL OR w.warehouse_name = $1::text)
`;

function buildMemo(row) {
  const parts = [row.entity_name, row.description, row.counter_accounts]
    .map((p) => (p ? String(p).trim() : ""))
    .filter(Boolean);

  return [...new Set(parts)].join(" - ");
}

async function cashBookForCompany(company, from, to, location, type) {
  const db = await getCompanyPool(company.company_id);

  const accountResult = await db.query(
    `SELECT account_id, account_code, account_name
     FROM chart_of_accounts
     WHERE is_cash_bank = TRUE
     ORDER BY account_code`
  );

  const empty = {
    ...company,
    opening_date: dayBefore(from),
    columns: [],
    rows: [],
  };

  if (accountResult.rows.length === 0) return empty;

  const [openingResult, periodResult] = await Promise.all([
    db.query(
      `SELECT x.account_id, SUM(x.debit - x.credit) AS amount
       FROM (${BASE_SQL}) x
       WHERE x.jd < $2::date
       GROUP BY x.account_id`,
      [location, from]
    ),
    db.query(
      `SELECT x.journal_line_id, x.account_id, x.journal_id, x.journal_number,
              to_char(x.jd, 'YYYY-MM-DD') AS journal_date,
              x.description, x.entity_name, x.counter_accounts,
              x.debit, x.credit
       FROM (${BASE_SQL}) x
       WHERE x.jd >= $2::date AND x.jd <= $3::date
         AND ($4::text = 'both'
              OR ($4::text = 'deposit' AND x.debit > 0)
              OR ($4::text = 'payment' AND x.credit > 0))
       ORDER BY x.jd, x.journal_id, x.journal_line_id`,
      [location, from, to, type]
    ),
  ]);

  const opening = new Map(
    openingResult.rows.map((r) => [Number(r.account_id), round2(r.amount)])
  );

  const movement = new Map();

  const rows = periodResult.rows.map((r) => {
    const id = Number(r.account_id);
    const amount = round2(Number(r.debit) - Number(r.credit));
    movement.set(id, round2((movement.get(id) || 0) + amount));

    return {
      journal_line_id: Number(r.journal_line_id),
      journal_id: Number(r.journal_id),
      journal_number: r.journal_number,
      journal_date: r.journal_date,
      memo: buildMemo(r),
      account_id: id,
      amount,
    };
  });

  const columns = [];

  for (const a of accountResult.rows) {
    const id = Number(a.account_id);
    const openingBalance = opening.get(id) || 0;

    // Hide cash/bank accounts with no opening balance and no movement.
    if (openingBalance === 0 && !movement.has(id)) continue;

    columns.push({
      account_id: id,
      code: a.account_code,
      name: a.account_name,
      opening: openingBalance,
      closing: round2(openingBalance + (movement.get(id) || 0)),
    });
  }

  return { ...empty, columns, rows: columns.length ? rows : [] };
}

export async function GET(request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();

    const { user, companyId: currentCompanyId } = tenant;
    const allowed = await getAllowedCompanies(user.userId);

    const { searchParams } = new URL(request.url);
    const rawIds = searchParams.get("companyIds");

    // No params: only the Subsidiary list.
    if (!rawIds) {
      return NextResponse.json({
        success: true,
        companies: allowed,
        currentCompanyId,
      });
    }

    const requested = [
      ...new Set(rawIds.split(",").map((s) => Number(s.trim()))),
    ];

    if (
      requested.length === 0 ||
      requested.some((id) => !Number.isSafeInteger(id) || id <= 0)
    ) {
      return badRequest("Select a valid Subsidiary.");
    }

    const allowedMap = new Map(allowed.map((c) => [c.company_id, c]));

    if (requested.some((id) => !allowedMap.has(id))) {
      return NextResponse.json(
        {
          success: false,
          message: "You do not have access to the selected Subsidiary.",
        },
        { status: 403 }
      );
    }

    const selected = requested.map((id) => allowedMap.get(id));

    const from = searchParams.get("from");
    const to = searchParams.get("to");

    // No dates: Location list for the selected companies.
    if (!from && !to) {
      const settled = await Promise.allSettled(
        selected.map(async (company) => {
          const db = await getCompanyPool(company.company_id);
          const result = await db.query(
            `SELECT warehouse_name
             FROM warehouses
             WHERE deleted_at IS NULL AND is_active = TRUE
             ORDER BY warehouse_name`
          );
          return result.rows;
        })
      );

      const locationNames = new Set();
      const warnings = [];

      settled.forEach((res, i) => {
        if (res.status === "fulfilled") {
          for (const l of res.value) {
            if (l.warehouse_name) locationNames.add(l.warehouse_name);
          }
        } else {
          console.error("[DAILY CASH BOOK] meta failed:", selected[i].company_id, res.reason?.message);
          warnings.push(`${selected[i].company_name}: data could not be loaded.`);
        }
      });

      return NextResponse.json({
        success: true,
        locations: [...locationNames].sort(),
        warnings,
      });
    }

    if (!isRealDate(from) || !isRealDate(to)) {
      return badRequest("Select a valid From Date and To Date.");
    }
    if (from > to) {
      return badRequest("From Date cannot be after To Date.");
    }

    const type = (searchParams.get("type") || "both").toLowerCase();
    if (!PAY_TYPES.includes(type)) {
      return badRequest("Select a valid Payment Type.");
    }

    const location = (searchParams.get("location") || "").trim() || null;
    if (location && location.length > 100) {
      return badRequest("Select a valid Location.");
    }

    const settled = await Promise.allSettled(
      selected.map((company) =>
        cashBookForCompany(company, from, to, location, type)
      )
    );

    const companies = [];
    const warnings = [];

    settled.forEach((res, i) => {
      if (res.status === "fulfilled") {
        companies.push(res.value);
      } else {
        console.error("[DAILY CASH BOOK] failed:", selected[i].company_id, res.reason?.message);
        warnings.push(`${selected[i].company_name}: cash book could not be loaded.`);
      }
    });

    return NextResponse.json({ success: true, from, to, type, companies, warnings });
  } catch (error) {
    console.error("[DAILY CASH BOOK]", error);
    return NextResponse.json(
      { success: false, message: "Could not load the Daily Cash Book." },
      { status: 500 }
    );
  }
}