"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Printer, RefreshCw, Search } from "lucide-react";
import ReportPrintPreview from "@/components/ReportPrintPreview";

const MONTHS = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];
const NAMES = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"];

// Blank when there is no entry, < > for negative figures
const fmt = (v) => {
  if (v === undefined) return "";
  const n = Math.round(v * 100) / 100 || 0;
  const text = Math.abs(n).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `<${text}>` : text;
};
const showDate = (d) => `${d.slice(8)}-${NAMES[MONTHS.indexOf(Number(d.slice(5, 7)))]}-${d.slice(0, 4)}`;

function pivot(rows, type) {
  const map = new Map();
  for (const r of rows.filter((x) => x.account_type === type)) {
    const a = map.get(r.account_id) || { name: r.account_name, months: {}, total: 0 };
    a.months[r.month] = Number(r.amount);
    a.total += Number(r.amount);
    map.set(r.account_id, a);
  }
  return [...map.values()];
}

const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Fiscal year starts on 1 July
const fiscalStart = () => {
  const now = new Date();
  const year = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return `${year}-07-01`;
};

const CARD =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900";
const INPUT =
  "mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900";
const BUTTON = "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50";
const WHITE = `${BUTTON} bg-white text-slate-900`;
const GHOST = `${BUTTON} border border-white/30 bg-white/10`;
const OUTLINE = `${BUTTON} border border-slate-200 dark:border-slate-700`;

function Row({ account, bold }) {
  return (
    <tr className={`border-t border-slate-100 dark:border-slate-800 ${bold ? "bg-emerald-50 font-bold dark:bg-slate-800" : ""}`}>
      <td className="whitespace-nowrap px-3 py-3">{account.name}</td>
      {MONTHS.map((m) => <td key={m} className="px-3 py-3 text-right tabular-nums">{fmt(account.months[m])}</td>)}
      <td className="px-3 py-3 text-right font-bold tabular-nums">{fmt(account.total)}</td>
    </tr>
  );
}

export default function ProfitLossStatementPage() {
  const [canView, setCanView] = useState(null);
  const [from, setFrom] = useState(fiscalStart);
  const [to, setTo] = useState(() => isoDate(new Date()));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [company, setCompany] = useState("");
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    fetch("/api/reports/profit-loss-statement", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => setCompany(json.company || "Company name not found"))
      .catch(() => setCompany("Company name not found"));
  }, []);

  const checkPermission = useCallback(async () => {
    try {
      const res = await fetch("/api/permissions/current", { cache: "no-store" });
      const json = await res.json();
      const p = res.ok && json.permissions?.find((x) => x.permission_key === "profit_loss");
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

  async function generate() {
    if (!from || !to || from > to) {
      setError("From Date must be on or before To Date.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/reports/profit-loss-statement?from=${from}&to=${to}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || "Failed to load report.");
      const revenue = pivot(json.rows, "REVENUE");
      const expenses = pivot(json.rows, "EXPENSE");
      // Closing Balance = profit (positive) or loss (negative)
      const closing = { name: "Closing Balance", months: {}, total: 0 };
      for (const r of json.rows) {
        closing.months[r.month] = (closing.months[r.month] || 0) - Number(r.amount);
        closing.total -= Number(r.amount);
      }
      setReport({ company, from, to, revenue, expenses, closing });
    } catch (e) {
      setReport(null);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const changeDate = (setter) => (e) => {
    setter(e.target.value);
    setReport(null);
  };

  const clear = () => {
    setFrom(fiscalStart());
    setTo(isoDate(new Date()));
    setReport(null);
    setError("");
  };

  // Real .xlsx file made with exceljs (numbers stay numbers, so Excel can sum them)
  async function downloadXLS() {
    try {
      const mod = await import("exceljs");
      const ExcelJS = mod.default || mod;

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Profit Loss");
      const lastCol = MONTHS.length + 2; // name + 12 months + Fullyear
      const NUMBER_FORMAT = '#,##0.00;"<"#,##0.00">"'; // negatives look like <1,000.00>

      sheet.addRow(["Profit Loss Statement"]).font = { bold: true, size: 14 };
      sheet.addRow([`${report.company}: ${showDate(report.from)} to ${showDate(report.to)}`]);
      sheet.addRow([]);

      const header = sheet.addRow(["Account Description", ...NAMES, "Fullyear"]);
      header.font = { bold: true };
      header.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
        cell.alignment = { horizontal: cell.col === 1 ? "left" : "right" };
      });

      const heading = (label) => {
        const r = sheet.addRow([label]);
        r.font = { bold: true };
        for (let c = 1; c <= lastCol; c++) {
          r.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
        }
      };

      const line = (a, bold = false) => {
        const r = sheet.addRow([
          a.name,
          ...MONTHS.map((m) => (a.months[m] === undefined ? null : Math.round(a.months[m] * 100) / 100)),
          Math.round(a.total * 100) / 100,
        ]);
        for (let c = 2; c <= lastCol; c++) r.getCell(c).numFmt = NUMBER_FORMAT;
        if (bold) r.font = { bold: true };
      };

      heading("Revenue");
      report.revenue.forEach((a) => line(a));
      heading("Expenses");
      report.expenses.forEach((a) => line(a));
      line(report.closing, true);

      sheet.getColumn(1).width = 32;
      for (let c = 2; c <= lastCol; c++) sheet.getColumn(c).width = 14;
      sheet.views = [{ state: "frozen", xSplit: 1, ySplit: 4 }];

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `profit-loss-statement_${report.from}_${report.to}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      console.error("XLSX ERROR:", e);
      setError("Failed to create the Excel file.");
    }
  }

  // Opens the ERP's shared print preview (with Download PDF)
  function print(monthly) {
    const months = monthly ? MONTHS : [];
    const cells = (x) => [...months.map((m) => fmt(x.months[m])), fmt(x.total)];
    const heading = (label) => ({ type: "sub", label, span: months.length + 2, cells: [] });
    const accountRow = (x) => ({ cells: [x.name, ...cells(x)] });
    const total = (list) => list.reduce((s, x) => s + x.total, 0);

    setPreview({
      companyName: report.company,
      title: monthly ? "Month Comparison Report" : "Profit Loss Statement",
      badge: "FINANCIAL REPORT",
      periodRows: [
        ["Subsidiary:", report.company],
        ["From Date:", showDate(report.from)],
        ["To Date:", showDate(report.to)],
      ],
      summaryRows: [
        ["Total Revenue:", fmt(0 - total(report.revenue))],
        ["Total Expenses:", fmt(total(report.expenses))],
        ["Net Profit / Loss:", fmt(report.closing.total)],
      ],
      detailLabel: "PROFIT AND LOSS DETAIL",
      columns: [
        { header: "Account Description" },
        ...(monthly ? NAMES.map((header) => ({ header, align: "right" })) : []),
        { header: "Fullyear", align: "right" },
      ],
      rows: [
        heading("Revenue"),
        ...report.revenue.map(accountRow),
        heading("Expenses"),
        ...report.expenses.map(accountRow),
        { type: "total", label: "Closing Balance", span: 1, cells: cells(report.closing) },
      ],
    });
  }

  if (!canView) {
    return (
      <main className="p-10 text-center">
        {canView === null ? "Checking permissions..." : "You do not have permission to view this report."}
      </main>
    );
  }

  const sum = (list = []) => list.reduce((s, a) => s + a.total, 0);
  const revenue = 0 - sum(report?.revenue);
  const expenses = sum(report?.expenses);
  const net = report?.closing.total || 0;
  const accounts = report ? report.revenue.length + report.expenses.length : 0;

  const lines = (list) =>
    list.length ? (
      list.map((a) => <Row key={a.name} account={a} />)
    ) : (
      <tr><td colSpan={14} className="px-3 py-4 text-slate-500">No posted entries in this period.</td></tr>
    );
  const heading = (text) => (
    <tr><th colSpan={14} className="bg-emerald-50 px-3 py-3 text-left text-base dark:bg-slate-800">{text}</th></tr>
  );

  return (
    <main className="min-h-screen space-y-5 p-4 text-slate-900 dark:text-slate-100 sm:p-6">
      <section className="rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-sky-900 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold">Financial reports</p>
            <h1 className="mt-2 text-3xl font-extrabold">Profit &amp; Loss Statement</h1>
            <p className="mt-2 text-sm text-emerald-50">Revenue, expenses and closing balance by month, with a total for the selected period, from the General Ledger.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={generate} disabled={!report || loading} className={GHOST}><RefreshCw size={16} /> Refresh</button>
            <button type="button" onClick={downloadXLS} disabled={!report} className={WHITE}><Download size={16} /> Download XLS</button>
            <button type="button" onClick={() => print(true)} disabled={!report} className={WHITE}><Printer size={16} /> Print</button>
          </div>
        </div>
        <div className="mt-6 grid gap-3 border-t border-white/20 pt-4 sm:grid-cols-4">
          {[
            ["Subsidiary", company || "Loading..."],
            ["Accounts", accounts],
            ["From date", showDate(from || fiscalStart())],
            ["To date", showDate(to || isoDate(new Date()))],
          ].map(([label, value]) => (
            <div key={label}><p className="text-xs text-emerald-100">{label}</p><p className="text-xl font-bold">{value}</p></div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Total Revenue", fmt(revenue), "border-t-emerald-500"],
          ["Total Expenses", fmt(expenses), "border-t-blue-500"],
          [net < 0 ? "Net Loss" : "Net Profit", fmt(Math.abs(net)), "border-t-cyan-500"],
          ["Profit Margin", `${(revenue ? (net / revenue) * 100 : 0).toFixed(2)}%`, "border-t-orange-500"],
        ].map(([label, value, color]) => (
          <div key={label} className={`${CARD} border-t-4 p-5 ${color}`}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 break-words text-2xl font-extrabold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <section className={CARD}>
        <div className="space-y-4 p-5">
          <h2 className="font-bold">Profit and loss by month</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="text-sm font-semibold">Subsidiary *
              <select className={INPUT} defaultValue="current"><option value="current">{company || "Loading..."}</option></select>
            </label>
            <label className="text-sm font-semibold">From Date
              <input type="date" className={INPUT} value={from} onChange={changeDate(setFrom)} />
            </label>
            <label className="text-sm font-semibold">To Date
              <input type="date" className={INPUT} value={to} onChange={changeDate(setTo)} />
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={generate} disabled={loading} className={`${BUTTON} bg-emerald-700 text-white`}>
              <Search size={16} /> {loading ? "Generating..." : "Generate Report Data"}
            </button>
            <button type="button" onClick={clear} className={OUTLINE}>Clear</button>
            <button type="button" onClick={() => print(false)} disabled={!report} className={OUTLINE}><Printer size={16} /> Profit / Loss Report</button>
            <button type="button" onClick={() => print(true)} disabled={!report} className={OUTLINE}><Printer size={16} /> Month Comparison Report</button>
          </div>
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        </div>

        <div className="overflow-x-auto border-t border-slate-200 dark:border-slate-700">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800">
                <th className="px-3 py-3 text-left">Account Description</th>
                {NAMES.map((n) => <th key={n} className="px-3 py-3 text-right">{n}</th>)}
                <th className="px-3 py-3 text-right">Fullyear</th>
              </tr>
            </thead>
            <tbody>
              {heading("Revenue")}
              {report && lines(report.revenue)}
              {heading("Expenses")}
              {report && lines(report.expenses)}
              {report && <Row account={report.closing} bold />}
            </tbody>
          </table>
        </div>
      </section>

      {preview && <ReportPrintPreview spec={preview} onClose={() => setPreview(null)} />}
    </main>
  );
}