import { NextResponse } from "next/server";
import pool, { getCompanyPool } from "@/lib/db";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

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

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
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

// Posted journal lines, with the warehouse found through the source document.
const BASE_SQL = `
  SELECT jel.journal_line_id,
         jel.account_id,
         je.journal_id,
         je.journal_number,
         je.journal_date AS jd,
         je.reference_type,
         COALESCE(NULLIF(jel.description, ''), je.description) AS description,
         jel.entity_name,
         COALESCE(jel.debit, 0) AS debit,
         COALESCE(jel.credit, 0) AS credit,
         w.warehouse_name
  FROM journal_entry_lines jel
  JOIN journal_entries je ON je.journal_id = jel.journal_id
  LEFT JOIN purchases p
    ON je.reference_type = 'PURCHASE' AND p.purchase_id = je.reference_id
  LEFT JOIN sales_invoices si
    ON je.reference_type = 'SALES_INVOICE' AND si.invoice_id = je.reference_id
  LEFT JOIN sales_returns sr
    ON je.reference_type = 'SALES_RETURN' AND sr.return_id = je.reference_id
  LEFT JOIN warehouses w
    ON w.warehouse_id = COALESCE(p.warehouse_id, si.warehouse_id, sr.warehouse_id)
  WHERE je.status = 'POSTED'
    AND ($2::text IS NULL OR w.warehouse_name = $2::text)
    AND ($3::int IS NULL OR jel.account_id = $3::int)
`;

async function ledgerForCompany(company, from, to, location, accountId) {
  const db = await getCompanyPool(company.company_id);

  const openingResult = await db.query(
    `SELECT x.account_id, SUM(x.debit - x.credit) AS amount
     FROM (${BASE_SQL}) x
     WHERE x.jd < $1::date
     GROUP BY x.account_id`,
    [from, location, accountId]
  );

  const periodResult = await db.query(
    `SELECT x.journal_line_id, x.account_id, x.journal_id, x.journal_number,
            to_char(x.jd, 'YYYY-MM-DD') AS journal_date,
            x.reference_type, x.description, x.entity_name,
            x.debit, x.credit, x.warehouse_name
     FROM (${BASE_SQL}) x
     WHERE x.jd >= $1::date AND x.jd <= $4::date
     ORDER BY x.account_id, x.jd, x.journal_id, x.journal_line_id`,
    [from, location, accountId, to]
  );

  const opening = new Map(
    openingResult.rows.map((r) => [Number(r.account_id), round2(r.amount)])
  );

  const linesByAccount = new Map();
  for (const row of periodResult.rows) {
    const id = Number(row.account_id);
    if (!linesByAccount.has(id)) linesByAccount.set(id, []);
    linesByAccount.get(id).push(row);
  }

  const ids = [...new Set([...opening.keys(), ...linesByAccount.keys()])];

  if (ids.length === 0) {
    return { ...company, accounts: [] };
  }

  const chart = await db.query(
    `SELECT account_id, account_code, account_name, account_type
     FROM chart_of_accounts
     WHERE account_id = ANY($1::int[])`,
    [ids]
  );

  const accounts = [];

  for (const acc of chart.rows) {
    const id = Number(acc.account_id);
    const openingBalance = opening.get(id) || 0;
    const rawLines = linesByAccount.get(id) || [];

    if (openingBalance === 0 && rawLines.length === 0) continue;

    let running = openingBalance;
    let totalDebit = 0;
    let totalCredit = 0;

    const lines = rawLines.map((r) => {
      const debit = round2(r.debit);
      const credit = round2(r.credit);
      running = round2(running + debit - credit);
      totalDebit = round2(totalDebit + debit);
      totalCredit = round2(totalCredit + credit);

      return {
        journal_line_id: Number(r.journal_line_id),
        journal_id: Number(r.journal_id),
        journal_number: r.journal_number,
        journal_date: r.journal_date,
        reference_type: r.reference_type,
        description: r.description,
        entity_name: r.entity_name,
        location: r.warehouse_name,
        debit,
        credit,
        balance: running,
      };
    });

    accounts.push({
      account_id: id,
      code: acc.account_code,
      name: acc.account_name,
      type: acc.account_type,
      opening: openingBalance,
      lines,
      total_debit: totalDebit,
      total_credit: totalCredit,
      closing: running,
    });
  }

  accounts.sort((a, b) =>
    String(a.code).localeCompare(String(b.code), undefined, { numeric: true })
  );

  return { ...company, accounts };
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

    let selected = requested.map((id) => allowedMap.get(id));

    const from = searchParams.get("from");
    const to = searchParams.get("to");

    // No dates: dropdown data (accounts and locations) for the selected companies.
    if (!from && !to) {
      const settled = await Promise.allSettled(
        selected.map(async (company) => {
          const db = await getCompanyPool(company.company_id);
          const [acc, loc] = await Promise.all([
            db.query(
              `SELECT account_id, account_code, account_name
               FROM chart_of_accounts
               ORDER BY account_code`
            ),
            db.query(
              `SELECT warehouse_name
               FROM warehouses
               WHERE deleted_at IS NULL AND is_active = TRUE
               ORDER BY warehouse_name`
            ),
          ]);
          return { company, accounts: acc.rows, locations: loc.rows };
        })
      );

      const accounts = [];
      const locationNames = new Set();
      const warnings = [];

      settled.forEach((res, i) => {
        if (res.status === "fulfilled") {
          for (const a of res.value.accounts) {
            accounts.push({
              company_id: res.value.company.company_id,
              company_name: res.value.company.company_name,
              account_id: Number(a.account_id),
              code: a.account_code,
              name: a.account_name,
            });
          }
          for (const l of res.value.locations) {
            if (l.warehouse_name) locationNames.add(l.warehouse_name);
          }
        } else {
          console.error("[ACCOUNT LEDGER] meta failed:", selected[i].company_id, res.reason?.message);
          warnings.push(`${selected[i].company_name}: data could not be loaded.`);
        }
      });

      return NextResponse.json({
        success: true,
        accounts,
        locations: [...locationNames].sort(),
        warnings,
      });
    }

    // Ledger.
    if (!isRealDate(from) || !isRealDate(to)) {
      return badRequest("Select a valid From Date and To Date.");
    }
    if (from > to) {
      return badRequest("From Date cannot be after To Date.");
    }

    const location = (searchParams.get("location") || "").trim() || null;
    if (location && location.length > 100) {
      return badRequest("Select a valid Location.");
    }

    let accountId = null;
    const rawAccount = searchParams.get("account");

    if (rawAccount) {
      const [cid, aid] = rawAccount.split(":").map(Number);
      if (
        !Number.isSafeInteger(cid) ||
        !Number.isSafeInteger(aid) ||
        cid <= 0 ||
        aid <= 0
      ) {
        return badRequest("Select a valid Account.");
      }
      if (!selected.some((c) => c.company_id === cid)) {
        return badRequest("The selected Account does not belong to the selected Subsidiary.");
      }
      selected = selected.filter((c) => c.company_id === cid);
      accountId = aid;
    }

    const settled = await Promise.allSettled(
      selected.map((company) =>
        ledgerForCompany(company, from, to, location, accountId)
      )
    );

    const companies = [];
    const warnings = [];

    settled.forEach((res, i) => {
      if (res.status === "fulfilled") {
        companies.push(res.value);
      } else {
        console.error("[ACCOUNT LEDGER] ledger failed:", selected[i].company_id, res.reason?.message);
        warnings.push(`${selected[i].company_name}: ledger could not be loaded.`);
      }
    });

    return NextResponse.json({ success: true, from, to, companies, warnings });
  } catch (error) {
    console.error("[ACCOUNT LEDGER]", error);
    return NextResponse.json(
      { success: false, message: "Could not load the Account Ledger." },
      { status: 500 }
    );
  }
}