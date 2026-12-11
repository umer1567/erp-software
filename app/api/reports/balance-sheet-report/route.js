import { NextResponse } from "next/server";
import { getCompanyProfile, getTenantContext, unauthorizedResponse } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Pattern ke baad check karta hai ke tareekh calendar mein sach mein maujood hai
function isRealDate(value) {
  if (!DATE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100 || 0;

// Ek section (Assets / Liabilities / Equity) banata hai: groups -> accounts
// sign = 1 for ASSET (debit - credit), sign = -1 for LIABILITY / EQUITY (credit - debit)
function buildSection(rows, type, sign) {
  const own = rows.filter((r) => r.account_type === type);
  const groups = own.filter((r) => r.is_group);
  const leaves = own.filter((r) => !r.is_group);

  const amount = (r) => sign * (Number(r.debit) - Number(r.credit));
  const line = (r) => ({
    account_id: r.account_id,
    code: r.account_code,
    name: r.account_name,
    balance: r2(amount(r)),
  });

  const byId = new Map(
    groups.map((g) => [
      g.account_id,
      { code: g.account_code, name: g.account_name, accounts: [], total: 0 },
    ])
  );
  const loose = { code: "", name: "Other", accounts: [], total: 0 };

  // Agar group account par seedhi entry ho gayi ho to woh bhi dikhao, warna total ghalat hoga
  for (const g of groups) {
    if (r2(amount(g)) !== 0) byId.get(g.account_id).accounts.push(line(g));
  }
  for (const r of leaves) {
    (byId.get(r.parent_account_id) || loose).accounts.push(line(r));
  }

  const list = [...byId.values()];
  if (loose.accounts.length) list.push(loose);
  for (const g of list) {
    g.total = r2(g.accounts.reduce((s, a) => s + a.balance, 0));
  }

  return { groups: list, total: r2(list.reduce((s, g) => s + g.total, 0)) };
}

export async function GET(request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;

    const asOn = new URL(request.url).searchParams.get("asOn") || "";

    // Bina date ke sirf company ka naam wapas karo
    if (!asOn) {
      const profile = await getCompanyProfile(tenant.companyId);
      return NextResponse.json({ success: true, company: profile?.company_name || "" });
    }

    if (!isRealDate(asOn)) {
      return NextResponse.json(
        { success: false, message: "Select a valid As On Date." },
        { status: 400 }
      );
    }

    // Pehle sirf POSTED lines (as-on date tak) jama karte hain, phir accounts ko LEFT JOIN karte hain
    const result = await db.query(
      `SELECT a.account_id, a.account_code, a.account_name, a.account_type,
              a.parent_account_id, a.is_group,
              COALESCE(x.debit, 0) AS debit,
              COALESCE(x.credit, 0) AS credit
       FROM chart_of_accounts a
       LEFT JOIN (
         SELECT l.account_id,
                SUM(COALESCE(l.debit, 0)) AS debit,
                SUM(COALESCE(l.credit, 0)) AS credit
         FROM journal_entry_lines l
         INNER JOIN journal_entries j ON j.journal_id = l.journal_id
         WHERE j.status = 'POSTED'
           AND j.journal_date < $1::date + 1
         GROUP BY l.account_id
       ) x ON x.account_id = a.account_id
       WHERE a.is_active = TRUE OR x.account_id IS NOT NULL
       ORDER BY a.account_code`,
      [asOn]
    );
    const rows = result.rows;

    const assets = buildSection(rows, "ASSET", 1);
    const liabilities = buildSection(rows, "LIABILITY", -1);
    const equity = buildSection(rows, "EQUITY", -1);

    // Current Period Earnings = (Revenue - Expenses) shuru se as-on date tak
    const profit = r2(
      rows
        .filter((r) => r.account_type === "REVENUE" || r.account_type === "EXPENSE")
        .reduce((s, r) => s + (Number(r.credit) - Number(r.debit)), 0)
    );

    if (!equity.groups.length) {
      equity.groups.push({ code: "", name: "Equity", accounts: [], total: 0 });
    }
    equity.groups[0].accounts.push({
      account_id: "current-earnings",
      code: "",
      name: "Current Period Earnings",
      balance: profit,
    });
    equity.groups[0].total = r2(equity.groups[0].total + profit);
    equity.total = r2(equity.total + profit);

    const liabilitiesAndEquity = r2(liabilities.total + equity.total);
    const profile = await getCompanyProfile(tenant.companyId);

    return NextResponse.json({
      success: true,
      company: profile?.company_name || "",
      asOn,
      assets,
      liabilities,
      equity,
      totals: {
        totalAssets: assets.total,
        totalLiabilities: liabilities.total,
        totalEquity: equity.total,
        liabilitiesAndEquity,
        difference: r2(assets.total - liabilitiesAndEquity),
      },
    });
  } catch (error) {
    console.error("BALANCE SHEET REPORT ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load Balance Sheet." },
      { status: 500 }
    );
  }
}