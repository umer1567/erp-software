import { NextResponse } from "next/server";
import { getCompanyProfile, getTenantContext, unauthorizedResponse } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Pattern ke baad check karta hai ke tareekh calendar mein sach mein maujood hai
// (jaise 2026-02-31 maujood nahi hai)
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

export async function GET(request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;

    const params = new URL(request.url).searchParams;
    const from = params.get("from") || "";
    const to = params.get("to") || "";

    // Without dates, return only the logged-in company's name
    if (!from && !to) {
      const profile = await getCompanyProfile(tenant.companyId);
      return NextResponse.json({ success: true, company: profile?.company_name || "" });
    }

    if (!isRealDate(from) || !isRealDate(to) || from > to) {
      return NextResponse.json(
        { success: false, message: "Select a valid From Date and To Date." },
        { status: 400 }
      );
    }

    // amount = debit - credit, so credits are negative (shown as < >)
    // ym = year-month (e.g. 2026-10), so the same month of two years stays separate
    const result = await db.query(
      `SELECT a.account_id, a.account_name, a.account_type,
              to_char(j.journal_date, 'YYYY-MM') AS ym,
              EXTRACT(MONTH FROM j.journal_date)::int AS month,
              SUM(COALESCE(l.debit, 0) - COALESCE(l.credit, 0)) AS amount
       FROM chart_of_accounts a
       INNER JOIN journal_entry_lines l ON l.account_id = a.account_id
       INNER JOIN journal_entries j ON j.journal_id = l.journal_id
       WHERE j.status = 'POSTED'
         AND a.account_type IN ('REVENUE', 'EXPENSE')
         AND j.journal_date >= $1::date
         AND j.journal_date < $2::date + 1
       GROUP BY a.account_id, a.account_code, a.account_name, a.account_type,
                to_char(j.journal_date, 'YYYY-MM'),
                EXTRACT(MONTH FROM j.journal_date)
       ORDER BY a.account_code, ym`,
      [from, to]
    );

    return NextResponse.json({ success: true, rows: result.rows });
  } catch (error) {
    console.error("PROFIT LOSS ERROR:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load Profit & Loss." },
      { status: 500 }
    );
  }
}