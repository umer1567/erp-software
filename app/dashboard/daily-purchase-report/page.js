"use client";
// app/dashboard/daily-purchase-report/page.js

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

const API_URL = "/api/reports/daily-purchase";
const FILTERS_URL = "/api/reports/daily-purchase?list=filters";
const COMPANY = "Golden Lake ERP";
const PRINTED_BY = "admin";
const P = {
  from: "from",
  to: "to",
  supplier: "supplier",
  item: "item",
  brand: "brand",
  status: "status",
};

const localIso = (d) => d.toLocaleDateString("en-CA");
const num = (v) => Number(v || 0);
const money = (v) =>
  num(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyFmt = (v) => num(v).toLocaleString("en-US");
const fmtDateUp = (v) => {
  const d = new Date(v);
  if (!v || isNaN(d)) return v || "";
  const m = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
  return `${String(d.getDate()).padStart(2, "0")}-${m}-${d.getFullYear()}`;
};
const longDate = (d) =>
  d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

const statusCls = (s) =>
  s === "Fully Paid"
    ? "bg-green-100 text-green-700"
    : s === "Partially Paid"
    ? "bg-blue-100 text-blue-700"
    : "bg-amber-100 text-amber-700";
const pvBadge = (s) => (s === "Fully Paid" ? "g" : s === "Partially Paid" ? "b" : "a");

const norm = (r) => ({
  entity: r.entity_name ?? r.entity ?? r.supplier_name ?? r.supplier ?? "-",
  tranNo: r.transaction_number ?? r.tranid ?? r.tran_no ?? "",
  date: r.trandate ?? r.tran_date ?? r.date ?? "",
  brand: r.item_brand ?? r.brand ?? "",
  item: r.item_name ?? r.item ?? "",
  desc: r.item_description ?? r.description ?? "",
  qty: r.quantity ?? r.qty ?? 0,
  uom: r.uom ?? r.uom_name ?? "",
  rate: r.unit_price ?? r.rate ?? 0,
  amount: r.gross_amount ?? r.amount ?? 0,
  status: r.document_status ?? r.status ?? "",
});

/* ---------------- Print preview (Daily Sales style) ---------------- */
const PRINT_CSS = `
@page{size:A4 landscape;margin:10mm}
.dpr-portal{position:fixed;inset:0;z-index:1000;background:#eef1f6;overflow:auto;padding:20px 0;color:#1e293b;font-family:Arial,Helvetica,sans-serif}
.dpr-portal *{box-sizing:border-box}
.pv-bar{display:flex;justify-content:center;gap:12px;margin-bottom:16px}
.pv-btn{height:40px;padding:0 22px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;border:1px solid #1e5bd8}
.pv-btn.p{background:#1e5bd8;color:#fff}
.pv-btn.s{background:#fff;color:#1e5bd8}
.pv-sheet{width:1100px;max-width:calc(100% - 32px);margin:0 auto;background:#fff;box-shadow:0 2px 18px rgba(15,23,42,.12)}
.pv-bar2{height:5px;background:linear-gradient(90deg,#1e5bd8,#9ab9f3)}
.pv-in{padding:22px 28px 26px}
.pv-top{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:16px;border-bottom:1px solid #e3e9f5}
.pv-co{font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#1e3a8a;min-width:200px}
.pv-ttl{text-align:center}
.pv-ttl h1{margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:700;color:#1e3a8a}
.pv-line{display:block;width:44px;height:3px;background:#f59e0b;margin:6px auto 10px;border-radius:2px}
.pv-pill{display:inline-block;border:1px solid #bcd0f3;background:#f1f6ff;color:#1e5bd8;border-radius:999px;padding:3px 14px;font-size:10px;font-weight:700;letter-spacing:.18em}
.pv-meta{text-align:right;font-size:12px;color:#475569;line-height:1.7;min-width:200px}
.pv-boxes{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:18px 0}
.pv-box{border:1px solid #d6e2f7;border-radius:10px;overflow:hidden;background:#f6f9ff}
.pv-bh{background:#e8f0fd;color:#1e3a8a;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:13px;padding:9px 14px}
.pv-bb{padding:10px 14px}
.pv-kv{display:flex;gap:12px;font-size:12px;padding:3px 0}
.pv-kv span{width:120px;color:#64748b;flex:none}
.pv-kv b{font-weight:600;color:#1e293b}
.pv-sec{display:flex;align-items:center;gap:10px;font-size:10px;font-weight:700;letter-spacing:.2em;color:#3b6fd8;margin:6px 0 8px}
.pv-sec:after{content:'';flex:1;height:1px;background:#d6e2f7}
.pv-t{width:100%;border-collapse:collapse;font-size:11px}
.pv-t th{background:#e8f0fd;color:#1e3a8a;text-align:left;font-size:10px;font-weight:700;padding:8px 6px;border-bottom:2px solid #bcd0f3}
.pv-t td{padding:7px 6px;border-bottom:1px solid #e7edf8;color:#1e293b}
.pv-t .r{text-align:right}
.pv-t .lk{color:#1e5bd8;font-weight:600}
.pv-t tr.ct td{background:#f3f7fe;font-weight:700;border-top:1px solid #d6e2f7}
.pv-t tr.gt td{background:#e3ecfb;font-weight:700;color:#1e3a8a;border-top:2px solid #bcd0f3;font-size:12px}
.pv-b{display:inline-block;border-radius:999px;padding:2px 9px;font-size:10px;font-weight:700}
.pv-b.g{background:#dff5e6;color:#1f7a3d;border:1px solid #bfe8cc}
.pv-b.b{background:#e0ecff;color:#1e4fb8;border:1px solid #bcd3fa}
.pv-b.a{background:#fff1d6;color:#9a5a05;border:1px solid #f6dca2}
.pv-foot{margin-top:14px;font-size:10px;color:#94a3b8;text-align:center}
@media print{
  body>*:not(.dpr-portal){display:none!important}
  .dpr-portal{position:static!important;overflow:visible!important;background:#fff!important;padding:0!important}
  .no-print{display:none!important}
  .pv-sheet{width:100%!important;max-width:none!important;margin:0!important;box-shadow:none!important}
  .dpr-portal,.dpr-portal *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .pv-t tr{page-break-inside:avoid}
  .pv-t thead{display:table-header-group}
}
`;

function PrintSheet({ rows, groups, totalQty, totalAmount, period, applied, onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const range = `${longDate(new Date(`${period.from}T00:00:00`))} - ${longDate(new Date(`${period.to}T00:00:00`))}`;

  return createPortal(
    <div className="dpr-portal">
      <style>{PRINT_CSS}</style>

      <div className="pv-bar no-print">
        <button type="button" className="pv-btn s" onClick={() => window.print()}>Print</button>
        <button type="button" className="pv-btn p" onClick={onClose}>Close</button>
      </div>

      <div className="pv-sheet">
        <div className="pv-bar2" />

        <div className="pv-in">
          <div className="pv-top">
            <div className="pv-co">{COMPANY}</div>
            <div className="pv-ttl">
              <h1>Daily Purchase Report</h1>
              <i className="pv-line" />
              <span className="pv-pill">PURCHASE REPORT</span>
            </div>
            <div className="pv-meta">
              <div>Printed by: {PRINTED_BY}</div>
              <div>Print Date: {longDate(new Date())}</div>
            </div>
          </div>

          <div className="pv-boxes">
            <div className="pv-box">
              <div className="pv-bh">Report Period:</div>
              <div className="pv-bb">
                <div className="pv-kv"><span>Date Range:</span><b>{range}</b></div>
                <div className="pv-kv"><span>Entity:</span><b>{applied.entity}</b></div>
                <div className="pv-kv"><span>Item:</span><b>{applied.item}</b></div>
                <div className="pv-kv"><span>Item Brand:</span><b>{applied.brand}</b></div>
                <div className="pv-kv"><span>Document Status:</span><b>{applied.status}</b></div>
              </div>
            </div>
            <div className="pv-box">
              <div className="pv-bh">Summary:</div>
              <div className="pv-bb">
                <div className="pv-kv"><span>Total Rows:</span><b>{rows.length}</b></div>
                <div className="pv-kv"><span>Entities:</span><b>{groups.length}</b></div>
                <div className="pv-kv"><span>Total Quantity:</span><b>{qtyFmt(totalQty)}</b></div>
                <div className="pv-kv"><span>Total Amount:</span><b>{money(totalAmount)}</b></div>
              </div>
            </div>
          </div>

          <div className="pv-sec">PURCHASE DETAIL</div>

          <table className="pv-t">
            <thead>
              <tr>
                <th>ENTITY</th>
                <th>TRANSACTION NO</th>
                <th>DATE</th>
                <th>ITEM BRAND</th>
                <th>ITEM</th>
                <th>DESCRIPTION</th>
                <th className="r">QTY</th>
                <th>UOM</th>
                <th className="r">UNIT PRICE</th>
                <th className="r">GROSS AMOUNT</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <PvGroup key={g.entity} g={g} />
              ))}
              <tr className="gt">
                <td colSpan={6}>Report Total:</td>
                <td className="r">{qtyFmt(totalQty)}</td>
                <td colSpan={2}></td>
                <td className="r">{money(totalAmount)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>

          <div className="pv-foot">{COMPANY} — Daily Purchase Report</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function PvGroup({ g }) {
  return (
    <>
      {g.list.map((r, i) => (
        <tr key={i}>
          <td>{r.entity}</td>
          <td className="lk">{r.tranNo}</td>
          <td>{fmtDateUp(r.date)}</td>
          <td>{r.brand}</td>
          <td>{r.item}</td>
          <td>{r.desc}</td>
          <td className="r">{qtyFmt(r.qty)}</td>
          <td>{r.uom}</td>
          <td className="r">{money(r.rate)}</td>
          <td className="r">{money(r.amount)}</td>
          <td><span className={`pv-b ${pvBadge(r.status)}`}>{r.status}</span></td>
        </tr>
      ))}
      <tr className="ct">
        <td colSpan={6}>Entity Total:</td>
        <td className="r">{qtyFmt(g.qty)}</td>
        <td colSpan={2}></td>
        <td className="r">{money(g.amount)}</td>
        <td></td>
      </tr>
    </>
  );
}

/* ---------------- Page ---------------- */
export default function DailyPurchaseReportPage() {
  const today = localIso(new Date());
  const emptyFilters = { from: today, to: today, supplier: "", item: "", brand: "", status: "" };

  const [filters, setFilters] = useState(emptyFilters);
  const [opts, setOpts] = useState({ suppliers: [], items: [], brands: [], statuses: [] });
  const [rows, setRows] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [applied, setApplied] = useState(null);

  useEffect(() => {
    fetch(FILTERS_URL)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setOpts({
            suppliers: d.suppliers || [],
            items: d.items || [],
            brands: d.brands || [],
            statuses: d.statuses || [],
          });
        }
      })
      .catch(() => {});
  }, []);

  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }));

  async function find() {
    if (!filters.from || !filters.to) {
      setError("From Date aur To Date zaroori hain.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const q = new URLSearchParams();
      q.set(P.from, filters.from);
      q.set(P.to, filters.to);
      if (filters.supplier) q.set(P.supplier, filters.supplier);
      if (filters.item) q.set(P.item, filters.item);
      if (filters.brand) q.set(P.brand, filters.brand);
      if (filters.status) q.set(P.status, filters.status);
      const res = await fetch(`${API_URL}?${q.toString()}`);
      const d = await res.json();
      if (!d.success) throw new Error(d.message || "Report load nahi hui");
      setRows((d.rows || []).map(norm));
      setApplied({
        from: filters.from,
        to: filters.to,
        entity: opts.suppliers.find((s) => String(s.id) === String(filters.supplier))?.name || "All",
        item: opts.items.find((s) => String(s.id) === String(filters.item))?.name || "All",
        brand: filters.brand || "All",
        status: filters.status || "All",
      });
      setSearched(true);
    } catch (e) {
      setError(e.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setFilters(emptyFilters);
    setRows([]);
    setApplied(null);
    setSearched(false);
    setError("");
  }

  const openPrint = () => {
    if (!searched || !applied) return setError("Pehle SEARCH karein, phir print karein.");
    setError("");
    setShowPreview(true);
  };

  const groups = useMemo(() => {
    const m = new Map();
    rows.forEach((r) => {
      if (!m.has(r.entity)) m.set(r.entity, []);
      m.get(r.entity).push(r);
    });
    return [...m.entries()].map(([entity, list]) => ({
      entity,
      list,
      qty: list.reduce((s, r) => s + num(r.qty), 0),
      amount: list.reduce((s, r) => s + num(r.amount), 0),
    }));
  }, [rows]);

  const totalQty = rows.reduce((s, r) => s + num(r.qty), 0);
  const totalAmount = rows.reduce((s, r) => s + num(r.amount), 0);

  const downloadCsv = () => {
    const head = ["Entity", "Transaction Number", "Trandate", "Item Brand", "Item", "Item Description", "Quantity", "UOM", "Unit Price", "Gross Amount", "Document Status"];
    const lines = rows.map((r) =>
      [r.entity, r.tranNo, fmtDateUp(r.date), r.brand, r.item, r.desc, r.qty, r.uom, r.rate, r.amount, r.status]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `daily-purchase-${filters.from}-to-${filters.to}.csv`;
    a.click();
  };

  const fieldCls =
    "h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500";
  const labelCls = "text-xs font-semibold text-slate-700";

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">Daily Purchase Report</h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className={labelCls}>
              From Date <span className="text-red-500">*</span>
            </label>
            <input type="date" value={filters.from} onChange={(e) => set("from", e.target.value)} className={fieldCls} />
          </div>
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className={labelCls}>
              To Date <span className="text-red-500">*</span>
            </label>
            <input type="date" value={filters.to} onChange={(e) => set("to", e.target.value)} className={fieldCls} />
          </div>
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className={labelCls}>Entity</label>
            <select value={filters.supplier} onChange={(e) => set("supplier", e.target.value)} className={fieldCls}>
              <option value="">All</option>
              {opts.suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className={labelCls}>Item</label>
            <select value={filters.item} onChange={(e) => set("item", e.target.value)} className={fieldCls}>
              <option value="">All</option>
              {opts.items.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className={labelCls}>Brand</label>
            <select value={filters.brand} onChange={(e) => set("brand", e.target.value)} className={fieldCls}>
              <option value="">All</option>
              {opts.brands.map((s) => (
                <option key={s.name} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className={labelCls}>Document Status</label>
            <select value={filters.status} onChange={(e) => set("status", e.target.value)} className={fieldCls}>
              <option value="">All</option>
              {opts.statuses.map((s) => (
                <option key={s.name} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={find}
            disabled={loading}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            {loading ? "LOADING..." : "SEARCH"}
          </button>
          <button
            type="button"
            onClick={openPrint}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
            </svg>
            PRINT
          </button>
          <button
            type="button"
            onClick={reset}
            className="h-10 px-2 text-sm font-semibold text-blue-600 hover:underline"
          >
            Reset
          </button>
        </div>

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        {!searched ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#e8eefc] text-[#4f6bdc]">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </div>
            <p className="text-base font-semibold text-slate-800">Choose your filters to begin</p>
            <p className="mt-1 text-sm text-slate-500">Set the options above, then click Search to load the report.</p>
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex justify-end">
              <span className="text-sm text-slate-600">Total Row Count {rows.length}</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[1000px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    {["Entity", "Transaction Number", "Trandate", "Item Brand", "Item", "Item Description"].map((h) => (
                      <th key={h} className="px-3 py-2.5 font-semibold">{h}</th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-semibold">Quantity</th>
                    <th className="px-3 py-2.5 font-semibold">UOM</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Unit Price</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Gross Amount</th>
                    <th className="px-3 py-2.5 font-semibold">Document Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={11} className="px-3 py-8 text-center text-slate-500">
                        Is date range mein koi purchase nahi mili.
                      </td>
                    </tr>
                  )}
                  {groups.map((g) => (
                    <EntityGroup key={g.entity} g={g} />
                  ))}
                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5" colSpan={6}>Report Total:</td>
                      <td className="px-3 py-2.5 text-right">{qtyFmt(totalQty)}</td>
                      <td colSpan={2}></td>
                      <td className="px-3 py-2.5 text-right">{money(totalAmount)}</td>
                      <td></td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 text-sm text-blue-600">
              <button type="button" onClick={downloadCsv} className="hover:underline">Download</button>
              {" | "}
              <button type="button" onClick={openPrint} className="hover:underline">Print</button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026 <span className="font-semibold text-yellow-300">Golden Lake ERP</span>. All Rights Reserved.
      </div>

      {showPreview && applied && (
        <PrintSheet
          rows={rows}
          groups={groups}
          totalQty={totalQty}
          totalAmount={totalAmount}
          period={{ from: applied.from, to: applied.to }}
          applied={applied}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}

function EntityGroup({ g }) {
  return (
    <>
      {g.list.map((r, i) => (
        <tr key={i} className="border-t border-[#e3e7ee] text-slate-900">
          <td className="px-3 py-2">{r.entity}</td>
          <td className="px-3 py-2 text-blue-600">{r.tranNo}</td>
          <td className="px-3 py-2">{fmtDateUp(r.date)}</td>
          <td className="px-3 py-2">{r.brand}</td>
          <td className="px-3 py-2">{r.item}</td>
          <td className="px-3 py-2">{r.desc}</td>
          <td className="px-3 py-2 text-right">{qtyFmt(r.qty)}</td>
          <td className="px-3 py-2">{r.uom}</td>
          <td className="px-3 py-2 text-right">{money(r.rate)}</td>
          <td className="px-3 py-2 text-right">{money(r.amount)}</td>
          <td className="px-3 py-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusCls(r.status)}`}>
              {r.status}
            </span>
          </td>
        </tr>
      ))}
      <tr className="border-t border-[#e3e7ee] bg-[#f8f9fc] font-semibold text-slate-900">
        <td className="px-3 py-2" colSpan={6}>Entity Total:</td>
        <td className="px-3 py-2 text-right">{qtyFmt(g.qty)}</td>
        <td colSpan={2}></td>
        <td className="px-3 py-2 text-right">{money(g.amount)}</td>
        <td></td>
      </tr>
    </>
  );
}