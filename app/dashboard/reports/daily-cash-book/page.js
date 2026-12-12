"use client";

import { useCallback, useEffect, useState } from "react";
import { Printer, Search } from "lucide-react";
import ReportPrintPreview from "@/components/ReportPrintPreview";

// Change this if the Daily Cash Book should use a different permission.
const PERMISSION_KEY = "cash_bank";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const monthStart = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
};
const showDate = (v) => (v ? `${v.slice(8)}-${MON[Number(v.slice(5, 7)) - 1]}-${v.slice(0, 4)}` : "");

const fmt = (v) => {
  const n = Math.round(Number(v) * 100) / 100 || 0;
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const PAY_TYPES = [
  ["both", "Both"],
  ["deposit", "Deposit"],
  ["payment", "Payment"],
];

const CARD =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900";
const INPUT =
  "mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900";
const BUTTON =
  "inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";
const OUTLINE = `${BUTTON} border border-slate-200 dark:border-slate-700`;
const TH =
  "border-b border-slate-200 px-3 py-3 text-left font-semibold dark:border-slate-700";
const TD = "border-b border-slate-200 px-3 py-2.5 dark:border-slate-700";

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

export default function DailyCashBookPage() {
  const [canView, setCanView] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [subsidiary, setSubsidiary] = useState("");
  const [locations, setLocations] = useState([]);
  const [fromDate, setFromDate] = useState(() => monthStart());
  const [toDate, setToDate] = useState(() => isoDate(new Date()));
  const [location, setLocation] = useState("");
  const [payType, setPayType] = useState("both");
  const [report, setReport] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  const checkPermission = useCallback(async () => {
    try {
      const res = await fetch("/api/permissions/current", { cache: "no-store" });
      const json = await res.json();
      const p = res.ok && json.permissions?.find((x) => x.permission_key === PERMISSION_KEY);
      setCanView([true, 1, "1", "true"].includes(p?.can_view));
    } catch {
      setCanView(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(checkPermission);
    window.addEventListener("focus", checkPermission);
    window.addEventListener("erp-permissions-updated", checkPermission);
    return () => {
      window.removeEventListener("focus", checkPermission);
      window.removeEventListener("erp-permissions-updated", checkPermission);
    };
  }, [checkPermission]);

  // First load: the Subsidiary list.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const data = await getJson("/api/reports/daily-cash-book");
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

  // When Subsidiary changes: reload the Location list.
  useEffect(() => {
    if (!subsidiary || companies.length === 0) return;

    const ids =
      subsidiary === "all"
        ? companies.map((c) => c.company_id).join(",")
        : subsidiary;

    let cancelled = false;

    setLocation("");
    setReport(null);
    setError("");

    (async () => {
      try {
        const data = await getJson(`/api/reports/daily-cash-book?companyIds=${ids}`);
        if (cancelled) return;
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

    const params = new URLSearchParams({
      companyIds: ids,
      from: fromDate,
      to: toDate,
      type: payType,
    });
    if (location) params.set("location", location);

    setLoading(true);

    try {
      const data = await getJson(`/api/reports/daily-cash-book?${params.toString()}`);
      setReport(data);
      setWarnings(data.warnings || []);
    } catch (e) {
      setReport(null);
      setError(e.status === 401 ? "Session expired. Please log in again." : e.message);
    } finally {
      setLoading(false);
    }
  }

  const blocks = report ? report.companies.filter((c) => c.columns.length > 0) : [];
  const rowCount = blocks.reduce((s, c) => s + c.rows.length, 0);

  function printReport() {
    const names = [];
    blocks.forEach((c) =>
      c.columns.forEach((col) => {
        if (!names.includes(col.name)) names.push(col.name);
      })
    );

    const FIXED = 3;
    const COLS = FIXED + names.length;
    const multi = subsidiary === "all";

    const subsidiaryLabel = multi
      ? "All Subsidiaries"
      : companies.find((c) => String(c.company_id) === subsidiary)?.company_name || "";

    const payLabel = PAY_TYPES.find(([v]) => v === payType)?.[1] || "Both";

    let deposits = 0;
    let payments = 0;
    blocks.forEach((c) =>
      c.rows.forEach((r) => {
        if (r.amount > 0) deposits += r.amount;
        else payments += -r.amount;
      })
    );

    const cellFor = (company, name, pick) => {
      const col = company.columns.find((x) => x.name === name);
      return col ? pick(col) : "";
    };

    setPreview({
      fileName: `daily-cash-book_${fromDate}_${toDate}`,
      companyName: subsidiaryLabel,
      title: "Daily Cash Book",
      badge: "FINANCIAL REPORT",
      periodRows: [
        ["Date Range:", `${showDate(fromDate)} - ${showDate(toDate)}`],
        ["Payment Type:", payLabel],
        ["Location:", location || "All"],
        ["Subsidiary:", subsidiaryLabel],
      ],
      summaryRows: [
        ["Total Rows:", String(rowCount)],
        ["Total Deposits:", fmt(deposits)],
        ["Total Payments:", fmt(payments)],
        ["Net Movement:", fmt(deposits - payments)],
      ],
      detailLabel: "CASH BOOK DETAIL",
      columns: [
        { header: "Transaction No" },
        { header: "Date" },
        { header: "Memo" },
        ...names.map((n) => ({ header: n, align: "right" })),
      ],
      rows: blocks.flatMap((c) => [
        ...(multi
          ? [{ type: "sub", label: c.company_name, span: COLS, cells: [] }]
          : []),
        {
          type: "row",
          cells: [
            "Opening",
            showDate(c.opening_date),
            "OPENING BALANCE",
            ...names.map((n) => {
              const v = cellFor(c, n, (col) => fmt(col.opening));
              return v;
            }),
          ],
        },
        ...c.rows.map((r) => ({
          type: "row",
          cells: [
            r.journal_number,
            showDate(r.journal_date),
            r.memo,
            ...names.map((n) => {
              const col = c.columns.find((x) => x.name === n);
              return col && col.account_id === r.account_id ? fmt(r.amount) : "";
            }),
          ],
        })),
        {
          type: "total",
          label: "Total / Closing Balance",
          span: FIXED,
          cells: names.map((n) => cellFor(c, n, (col) => fmt(col.closing))),
        },
      ]),
    });
  }

  if (!canView) {
    return (
      <main className="p-10 text-center">
        {canView === null ? "Checking permissions..." : "You do not have permission to view this report."}
      </main>
    );
  }

  return (
    <main className="min-h-screen space-y-5 p-4 text-slate-900 dark:text-slate-100 sm:p-6">
      <section className={`${CARD} p-5`}>
        <h1 className="text-2xl font-extrabold">Daily Cash Book</h1>

        <div className="mt-4 rounded-xl border border-slate-200 p-4 dark:border-slate-700">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label className="text-sm font-semibold">
              From Date <span className="text-rose-600">*</span>
              <input type="date" className={INPUT} value={fromDate} onChange={changeFilter(setFromDate)} />
            </label>

            <label className="text-sm font-semibold">
              To Date <span className="text-rose-600">*</span>
              <input type="date" className={INPUT} value={toDate} onChange={changeFilter(setToDate)} />
            </label>

            <label className="text-sm font-semibold">
              Location
              <select className={INPUT} value={location} onChange={changeFilter(setLocation)}>
                <option value="">---All Locations---</option>
                {locations.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-sm font-semibold">
              Subsidiary
              <select className={INPUT} value={subsidiary} onChange={changeFilter(setSubsidiary)}>
                {companies.length > 1 && <option value="all">---Select All----</option>}
                {companies.map((c) => (
                  <option key={c.company_id} value={c.company_id}>
                    {c.company_name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-sm">
              <span className="font-semibold">Payment Type</span>
              {PAY_TYPES.map(([value, label]) => (
                <label key={value} className="inline-flex items-center gap-2">
                  <input
                    type="radio"
                    name="payType"
                    value={value}
                    checked={payType === value}
                    onChange={() => {
                      setPayType(value);
                      setReport(null);
                    }}
                  />
                  {label}
                </label>
              ))}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={searchReport}
                disabled={loading || !subsidiary}
                className={`${BUTTON} bg-blue-600 text-white hover:bg-blue-700`}
              >
                <Search size={16} /> {loading ? "SEARCHING..." : "SEARCH"}
              </button>
              <button
                type="button"
                onClick={printReport}
                disabled={!report || blocks.length === 0}
                className={OUTLINE}
              >
                <Printer size={16} /> PRINT
              </button>
            </div>
          </div>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {warnings.length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
            {warnings.map((w) => (
              <div key={w}>{w}</div>
            ))}
          </div>
        )}

        {report && (
          <p className="mt-4 text-right text-sm text-slate-600 dark:text-slate-300">
            Total Row Count {rowCount}
          </p>
        )}

        {!report || blocks.length === 0 ? (
          <p className="mt-6 px-2 text-sm text-slate-700 dark:text-slate-300">No data found.</p>
        ) : (
          <div className="mt-4 space-y-8">
            {blocks.map((c) => (
              <div key={c.company_id}>
                {subsidiary === "all" && (
                  <h2 className="mb-2 text-base font-bold">{c.company_name}</h2>
                )}

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full min-w-[720px] border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800">
                        <th className={TH}>Transaction Number</th>
                        <th className={TH}>Trandate</th>
                        <th className={TH}>Memo</th>
                        {c.columns.map((col) => (
                          <th key={col.account_id} className={`${TH} text-right`}>
                            {col.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="font-semibold">
                        <td className={TD}>Opening</td>
                        <td className={`${TD} whitespace-nowrap`}>{showDate(c.opening_date)}</td>
                        <td className={TD}>OPENING BALANCE</td>
                        {c.columns.map((col) => (
                          <td key={col.account_id} className={`${TD} text-right tabular-nums`}>
                            {fmt(col.opening)}
                          </td>
                        ))}
                      </tr>

                      {c.rows.map((r) => (
                        <tr key={r.journal_line_id}>
                          <td className={`${TD} whitespace-nowrap text-blue-700 dark:text-blue-300`}>
                            {r.journal_number}
                          </td>
                          <td className={`${TD} whitespace-nowrap`}>{showDate(r.journal_date)}</td>
                          <td className={TD}>{r.memo}</td>
                          {c.columns.map((col) => (
                            <td key={col.account_id} className={`${TD} text-right tabular-nums`}>
                              {col.account_id === r.account_id ? fmt(r.amount) : ""}
                            </td>
                          ))}
                        </tr>
                      ))}

                      <tr className="bg-slate-50 font-bold dark:bg-slate-800">
                        <td className={TD} colSpan={3}>
                          Total / Closing Balance:
                        </td>
                        {c.columns.map((col) => (
                          <td key={col.account_id} className={`${TD} text-right tabular-nums`}>
                            {fmt(col.closing)}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {preview && <ReportPrintPreview spec={preview} onClose={() => setPreview(null)} />}
    </main>
  );
}