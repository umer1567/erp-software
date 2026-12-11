"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Printer, RefreshCw } from "lucide-react";
import ReportPrintPreview from "@/components/ReportPrintPreview";


const PERMISSION_KEY = "balance_sheet";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const showDate = (d) => `${d.slice(8)}-${MON[Number(d.slice(5, 7)) - 1]}-${d.slice(0, 4)}`;

const fmt = (v) => {
  const n = Math.round(Number(v) * 100) / 100 || 0;
  return n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const CARD =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900";
const INPUT =
  "mt-1 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900";
const BUTTON = "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50";
const OUTLINE = `${BUTTON} border border-slate-200 dark:border-slate-700`;
const TH = "border border-slate-200 px-3 py-3 text-center font-semibold text-sky-700 dark:border-slate-700 dark:text-sky-300";
const TD = "border border-slate-200 px-3 py-2.5 dark:border-slate-700";

// Ek section: heading, phir har group ke accounts, group total, aur akhir mein section total
function Section({ title, section, totalLabel }) {
  return (
    <div className={`${CARD} p-5`}>
      <h2 className="mb-4 text-xl font-bold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className={`${TH} w-24`}>Code</th>
              <th className={TH}>Account Description</th>
              <th className={`${TH} w-40`}>Balance</th>
            </tr>
          </thead>
          <tbody>
            {section.groups.map((g) => (
              <GroupRows key={`${g.code}-${g.name}`} group={g} />
            ))}
            <tr className="bg-slate-50 font-bold dark:bg-slate-800">
              <td className={TD} colSpan={2}>{totalLabel}</td>
              <td className={`${TD} text-right tabular-nums`}>{fmt(section.total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GroupRows({ group }) {
  return (
    <>
      <tr>
        <td className={`${TD} font-bold uppercase`} colSpan={3}>
          {group.code ? `${group.code} - ` : ""}{group.name}
        </td>
      </tr>
      {group.accounts.length === 0 && (
        <tr><td className={`${TD} text-slate-500`} colSpan={3}>No posted entries.</td></tr>
      )}
      {group.accounts.map((a, i) => (
        <tr key={a.account_id} className={i % 2 ? "" : "bg-slate-50/60 dark:bg-slate-800/40"}>
          <td className={TD}>{a.code}</td>
          <td className={`${TD} text-sky-700 dark:text-sky-300`}>{a.name}</td>
          <td className={`${TD} text-right tabular-nums`}>{fmt(a.balance)}</td>
        </tr>
      ))}
      <tr className="font-bold">
        <td className={TD} colSpan={2}>Level 1 Total:</td>
        <td className={`${TD} text-right tabular-nums`}>{fmt(group.total)}</td>
      </tr>
    </>
  );
}

export default function BalanceSheetReportPage() {
  const [canView, setCanView] = useState(null);
  const [asOn, setAsOn] = useState(() => isoDate(new Date()));
  const [company, setCompany] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    fetch("/api/reports/balance-sheet-report", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => setCompany(json.company || "Company name not found"))
      .catch(() => setCompany("Company name not found"));
  }, []);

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

  async function generate() {
    if (!asOn) {
      setError("Select an As On Date.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/reports/balance-sheet-report?asOn=${asOn}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.message || "Failed to load report.");
      setReport({ ...json, company: json.company || company });
    } catch (e) {
      setReport(null);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const changeDate = (e) => {
    setAsOn(e.target.value);
    setReport(null);
  };

  // Real .xlsx file made with exceljs (numbers stay numbers, so Excel can sum them)
  async function downloadXLS() {
    try {
      const mod = await import("exceljs");
      const ExcelJS = mod.default || mod;

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Balance Sheet");
      const LAST_COL = 3; // Code, Account Description, Balance
      const NUMBER_FORMAT = "#,##0.00;-#,##0.00"; // screen ki tarah negative minus ke saath
      const num = (v) => Math.round(Number(v) * 100) / 100 || 0;

      sheet.addRow(["Balance Sheet"]).font = { bold: true, size: 14 };
      sheet.addRow([`${report.company}: As On ${showDate(report.asOn)}`]);
      sheet.addRow([]);

      const header = sheet.addRow(["Code", "Account Description", "Balance"]);
      header.font = { bold: true };
      header.eachCell((cell, colNumber) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
        cell.alignment = { horizontal: colNumber === LAST_COL ? "right" : "left" };
      });

      const heading = (label, argb) => {
        const r = sheet.addRow([label]);
        r.font = { bold: true };
        for (let c = 1; c <= LAST_COL; c++) {
          r.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb } };
        }
      };

      const total = (label, value) => {
        const r = sheet.addRow(["", label, num(value)]);
        r.font = { bold: true };
        r.getCell(3).numFmt = NUMBER_FORMAT;
      };

      const addSection = (label, totalLabel, section) => {
        heading(label, "FFECFDF5");
        for (const g of section.groups) {
          heading(`${g.code ? `${g.code} - ` : ""}${g.name}`, "FFF1F5F9");
          for (const a of g.accounts) {
            const r = sheet.addRow([a.code, a.name, num(a.balance)]);
            r.getCell(3).numFmt = NUMBER_FORMAT;
          }
          total("Level 1 Total:", g.total);
        }
        total(totalLabel, section.total);
      };

      addSection("Assets", "Assets Total:", report.assets);
      addSection("Liability", "Liability Total:", report.liabilities);
      addSection("Stockholders Equity", "Equity Total:", report.equity);

      sheet.addRow([]);
      total("Assets Total", report.totals.totalAssets);
      total("Liability/Equity Total", report.totals.liabilitiesAndEquity);
      total("Difference", report.totals.difference);

      sheet.getColumn(1).width = 14;
      sheet.getColumn(2).width = 40;
      sheet.getColumn(3).width = 18;
      sheet.views = [{ state: "frozen", xSplit: 0, ySplit: 4 }];

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `balance-sheet_${report.asOn}.xlsx`;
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
  function print() {
    const COLS = 3;
    const sectionRows = (label, section) => [
      { type: "sub", label, span: COLS, cells: [] },
      ...section.groups.flatMap((g) => [
        { type: "sub", label: `${g.code ? `${g.code} - ` : ""}${g.name}`, span: COLS, cells: [] },
        ...g.accounts.map((a) => ({ type: "row", cells: [a.code, a.name, fmt(a.balance)] })),
        { type: "total", label: "Level 1 Total", span: 2, cells: [fmt(g.total)] },
      ]),
      { type: "total", label: `${label} Total`, span: 2, cells: [fmt(section.total)] },
    ];

    setPreview({
      fileName: `balance-sheet_${report.asOn}`,
      companyName: report.company,
      title: "Balance Sheet",
      badge: "FINANCIAL REPORT",
      periodRows: [
        ["Subsidiary:", report.company],
        ["As On Date:", showDate(report.asOn)],
      ],
      summaryRows: [
        ["Assets Total:", fmt(report.totals.totalAssets)],
        ["Liability Total:", fmt(report.totals.totalLiabilities)],
        ["Equity Total:", fmt(report.totals.totalEquity)],
        ["Difference:", fmt(report.totals.difference)],
      ],
      detailLabel: "BALANCE SHEET DETAIL",
      columns: [
        { header: "Code" },
        { header: "Account Description" },
        { header: "Balance", align: "right" },
      ],
      rows: [
        ...sectionRows("Assets", report.assets),
        ...sectionRows("Liability", report.liabilities),
        ...sectionRows("Equity", report.equity),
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

  const totals = report?.totals;

  return (
    <main className="min-h-screen space-y-5 p-4 text-slate-900 dark:text-slate-100 sm:p-6">
      <section className="grid gap-4 md:grid-cols-2">
        <label className="text-sm font-semibold">
          <span className="text-rose-600">*</span> Subsidiary
          <select className={INPUT} defaultValue="current">
            <option value="current">{company || "Loading..."}</option>
          </select>
        </label>
        <label className="text-sm font-semibold">As On Date
          <input type="date" className={INPUT} value={asOn} onChange={changeDate} />
        </label>
      </section>

      <section className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-5`}>
        <h1 className="text-2xl font-extrabold">Balance Sheet</h1>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={generate} disabled={loading} className={`${BUTTON} bg-sky-700 text-white`}>
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> {loading ? "Generating..." : "Generate Report"}
          </button>
          <button type="button" onClick={print} disabled={!report} className={OUTLINE}>
            <Printer size={16} /> Report Print
          </button>
          <button type="button" onClick={downloadXLS} disabled={!report} className={OUTLINE}>
            <Download size={16} /> Download XLS
          </button>
        </div>
        {error && <p role="alert" className="w-full text-sm text-rose-600">{error}</p>}
      </section>

      {report && (
        <section className="grid items-start gap-5 xl:grid-cols-2">
          <Section title="Assets" section={report.assets} totalLabel="Assets Total:" />
          <div className="space-y-5">
            <Section title="Liability" section={report.liabilities} totalLabel="Liability Total:" />
            <Section title="Stockholders Equity" section={report.equity} totalLabel="Equity Total:" />
          </div>
        </section>
      )}

      <section className={`${CARD} grid gap-4 p-5 md:grid-cols-3`}>
        {[
          ["Assets Total", totals?.totalAssets],
          ["Liability/Equity Total", totals?.liabilitiesAndEquity],
          ["Difference", totals?.difference],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-sm font-semibold">{label}</p>
            <div className="mt-1 flex h-11 items-center justify-end rounded-xl border border-slate-200 px-3 font-bold tabular-nums dark:border-slate-700">
              {value === undefined ? "" : fmt(value)}
            </div>
          </div>
        ))}
      </section>

      {preview && <ReportPrintPreview spec={preview} onClose={() => setPreview(null)} />}
    </main>
  );
}