"use client";

import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import ReportPrintPreview from "@/components/ReportPrintPreview";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function pad(n) {
  return String(n).padStart(2, "0");
}

function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function monthStartLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
}

function fmtDate(value) {
  if (!value) return "";
  const [y, m, d] = value.split("-");
  return `${d}-${MONTHS[Number(m) - 1]}-${y}`;
}

function fmtAmount(n) {
  return Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtBalance(n) {
  const v = Number(n || 0);
  if (v === 0) return "0.00";
  return `${fmtAmount(Math.abs(v))} ${v > 0 ? "Dr" : "Cr"}`;
}

async function getJson(url) {
  const res = await fetch(url, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));

  if (!res.ok || !data.success) {
    const err = new Error(data.message || "Request failed.");
    err.status = res.status;
    throw err;
  }

  return data;
}

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-600";

function Field({ label, children }) {
  return (
    <div className="grid grid-cols-1 items-center gap-2 md:grid-cols-[110px_1fr]">
      <label className="text-sm font-semibold text-slate-800 md:text-right">{label}</label>
      {children}
    </div>
  );
}

export default function AccountLedgerPage() {
  const [companies, setCompanies] = useState([]);
  const [subsidiary, setSubsidiary] = useState("");
  const [accounts, setAccounts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [account, setAccount] = useState("");
  const [location, setLocation] = useState("");
  const [report, setReport] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  // First load: default dates and the Subsidiary list.
  useEffect(() => {
    setFromDate(monthStartLocal());
    setToDate(todayLocal());

    let cancelled = false;

    (async () => {
      try {
        const data = await getJson("/api/reports/account-ledger");
        if (cancelled) return;

        setCompanies(data.companies);

        const hasCurrent = data.companies.some(
          (c) => c.company_id === data.currentCompanyId
        );

        setSubsidiary(
          hasCurrent
            ? String(data.currentCompanyId)
            : data.companies[0]
            ? String(data.companies[0].company_id)
            : ""
        );
      } catch (e) {
        if (!cancelled) {
          setError(e.status === 401 ? "Session expired. Please log in again." : e.message);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // When Subsidiary changes: reload Accounts and Location lists.
  useEffect(() => {
    if (!subsidiary || companies.length === 0) return;

    const ids =
      subsidiary === "all"
        ? companies.map((c) => c.company_id).join(",")
        : subsidiary;

    let cancelled = false;

    setAccount("");
    setLocation("");
    setReport(null);
    setError("");

    (async () => {
      try {
        const data = await getJson(`/api/reports/account-ledger?companyIds=${ids}`);
        if (cancelled) return;
        setAccounts(data.accounts);
        setLocations(data.locations);
        setWarnings(data.warnings || []);
      } catch (e) {
        if (!cancelled) setError(e.message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [subsidiary, companies]);

  function changeFilter(setter) {
    return (event) => {
      setter(event.target.value);
      setReport(null);
    };
  }

  async function searchReport() {
    setError("");

    if (!fromDate || !toDate) {
      setError("Select From Date and To Date.");
      return;
    }
    if (fromDate > toDate) {
      setError("From Date cannot be after To Date.");
      return;
    }

    const ids =
      subsidiary === "all"
        ? companies.map((c) => c.company_id).join(",")
        : subsidiary;

    const params = new URLSearchParams({ companyIds: ids, from: fromDate, to: toDate });
    if (account) params.set("account", account);
    if (location) params.set("location", location);

    setLoading(true);

    try {
      const data = await getJson(`/api/reports/account-ledger?${params.toString()}`);
      setReport(data);
      setWarnings(data.warnings || []);
    } catch (e) {
      setReport(null);
      setError(e.status === 401 ? "Session expired. Please log in again." : e.message);
    } finally {
      setLoading(false);
    }
  }

  const blocks = report
    ? report.companies.flatMap((c) =>
        c.accounts.map((a) => ({ ...a, company_id: c.company_id, company_name: c.company_name }))
      )
    : [];

  function printReport() {
    const COLS = 7;

    const subsidiaryLabel =
      subsidiary === "all"
        ? "All Subsidiaries"
        : companies.find((c) => String(c.company_id) === subsidiary)?.company_name || "";

    const pickedAccount = account
      ? accounts.find((x) => `${x.company_id}:${x.account_id}` === account)
      : null;
    const accountLabel = pickedAccount
      ? `${pickedAccount.code} - ${pickedAccount.name}`
      : "All";

    const totalDebit = blocks.reduce((s, b) => s + b.total_debit, 0);
    const totalCredit = blocks.reduce((s, b) => s + b.total_credit, 0);
    const lineCount = blocks.reduce((s, b) => s + b.lines.length, 0);

    setPreview({
      fileName: `account-ledger_${fromDate}_${toDate}`,
      companyName: subsidiaryLabel,
      title: "Account Ledger",
      badge: "FINANCIAL REPORT",
      periodRows: [
        ["Date Range:", `${fmtDate(fromDate)} - ${fmtDate(toDate)}`],
        ["Account:", accountLabel],
        ["Subsidiary:", subsidiaryLabel],
        ["Location:", location || "All"],
      ],
      summaryRows: [
        ["Accounts:", String(blocks.length)],
        ["Total Rows:", String(lineCount)],
        ["Total Debit:", fmtAmount(totalDebit)],
        ["Total Credit:", fmtAmount(totalCredit)],
      ],
      detailLabel: "LEDGER DETAIL",
      columns: [
        { header: "Date" },
        { header: "Journal No" },
        { header: "Reference" },
        { header: "Description" },
        { header: "Debit", align: "right" },
        { header: "Credit", align: "right" },
        { header: "Balance", align: "right" },
      ],
      rows: blocks.flatMap((a) => [
        {
          type: "sub",
          label: `${a.code} - ${a.name}${subsidiary === "all" ? ` (${a.company_name})` : ""}`,
          span: COLS,
          cells: [],
        },
        { type: "total", label: "Opening Balance", span: 6, cells: [fmtBalance(a.opening)] },
        ...a.lines.map((l) => ({
          type: "row",
          cells: [
            fmtDate(l.journal_date),
            l.journal_number,
            l.reference_type || "",
            [l.description, l.entity_name].filter(Boolean).join(" - "),
            l.debit ? fmtAmount(l.debit) : "",
            l.credit ? fmtAmount(l.credit) : "",
            fmtBalance(l.balance),
          ],
        })),
        {
          type: "total",
          label: "Total / Closing Balance",
          span: 4,
          cells: [fmtAmount(a.total_debit), fmtAmount(a.total_credit), fmtBalance(a.closing)],
        },
      ]),
    });
  }

  return (
    <div className="space-y-5 p-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-x-10">
        <div className="space-y-4">
          <Field label="From Date">
            <input type="date" className={inputClass} value={fromDate} onChange={changeFilter(setFromDate)} />
          </Field>
          <Field label="Accounts">
            <select className={inputClass} value={account} onChange={changeFilter(setAccount)}>
              <option value="">---All Accounts---</option>
              {accounts.map((a) => (
                <option key={`${a.company_id}:${a.account_id}`} value={`${a.company_id}:${a.account_id}`}>
                  {a.code} - {a.name}
                  {subsidiary === "all" ? ` (${a.company_name})` : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Subsidiary">
            <select className={inputClass} value={subsidiary} onChange={changeFilter(setSubsidiary)}>
              {companies.length > 1 && <option value="all">---Select All----</option>}
              {companies.map((c) => (
                <option key={c.company_id} value={c.company_id}>
                  {c.company_name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="space-y-4">
          <Field label="To Date">
            <input type="date" className={inputClass} value={toDate} onChange={changeFilter(setToDate)} />
          </Field>
          <Field label="Location">
            <select className={inputClass} value={location} onChange={changeFilter(setLocation)}>
              <option value="">---All Locations---</option>
              {locations.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-slate-900">Account Ledger</h1>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={searchReport}
              disabled={loading || !subsidiary}
              className="rounded-lg bg-sky-700 px-5 py-2 text-sm font-semibold text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Searching..." : "Search Report"}
            </button>

            {report && blocks.length > 0 && (
              <button
                type="button"
                onClick={printReport}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Printer size={16} /> Print
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        {warnings.length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
            {warnings.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
        )}

        {!report || blocks.length === 0 ? (
          <p className="mt-6 px-2 text-sm text-slate-700">No data found.</p>
        ) : (
          <div className="mt-6 space-y-8">
            {blocks.map((a) => (
              <div key={`${a.company_id}-${a.account_id}`}>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {a.code} - {a.name}
                  </h2>
                  <span className="text-xs text-slate-600">{a.company_name}</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border border-slate-200 text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-sky-800">
                        <th className="border border-slate-200 px-3 py-2 text-left">Date</th>
                        <th className="border border-slate-200 px-3 py-2 text-left">Journal No</th>
                        <th className="border border-slate-200 px-3 py-2 text-left">Reference</th>
                        <th className="border border-slate-200 px-3 py-2 text-left">Description</th>
                        <th className="border border-slate-200 px-3 py-2 text-right">Debit</th>
                        <th className="border border-slate-200 px-3 py-2 text-right">Credit</th>
                        <th className="border border-slate-200 px-3 py-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="font-semibold">
                        <td className="border border-slate-200 px-3 py-2" colSpan={6}>
                          Opening Balance
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-right">{fmtBalance(a.opening)}</td>
                      </tr>

                      {a.lines.map((l) => (
                        <tr key={l.journal_line_id}>
                          <td className="whitespace-nowrap border border-slate-200 px-3 py-2">{fmtDate(l.journal_date)}</td>
                          <td className="whitespace-nowrap border border-slate-200 px-3 py-2">{l.journal_number}</td>
                          <td className="border border-slate-200 px-3 py-2">{l.reference_type || ""}</td>
                          <td className="border border-slate-200 px-3 py-2">
                            {l.description || ""}
                            {l.entity_name ? (
                              <div className="text-xs text-slate-500">{l.entity_name}</div>
                            ) : null}
                          </td>
                          <td className="border border-slate-200 px-3 py-2 text-right">{l.debit ? fmtAmount(l.debit) : ""}</td>
                          <td className="border border-slate-200 px-3 py-2 text-right">{l.credit ? fmtAmount(l.credit) : ""}</td>
                          <td className="whitespace-nowrap border border-slate-200 px-3 py-2 text-right">{fmtBalance(l.balance)}</td>
                        </tr>
                      ))}

                      <tr className="bg-slate-50 font-bold">
                        <td className="border border-slate-200 px-3 py-2" colSpan={4}>
                          Total / Closing Balance
                        </td>
                        <td className="border border-slate-200 px-3 py-2 text-right">{fmtAmount(a.total_debit)}</td>
                        <td className="border border-slate-200 px-3 py-2 text-right">{fmtAmount(a.total_credit)}</td>
                        <td className="whitespace-nowrap border border-slate-200 px-3 py-2 text-right">{fmtBalance(a.closing)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {preview && <ReportPrintPreview spec={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}