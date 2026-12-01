
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const API_URL = "/api/reports/month-wise-sale";
const COMPANY = "Golden Lake ERP";
const PRINTED_BY = "admin";

const localIso = (d) => d.toLocaleDateString("en-CA");
const num = (v) => Number(v) || 0;
const money = (v) =>
  num(v).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const longDate = (d) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const isoToLong = (iso) =>
  iso ? longDate(new Date(`${iso}T00:00:00`)) : "-";

/* ---------------- Print preview (Daily Sales style) ---------------- */
const PRINT_CSS = `
@page{size:A4 landscape;margin:10mm}
.dsr-portal{position:fixed;inset:0;z-index:1000;background:#eef1f6;overflow:auto;padding:20px 0;color:#1e293b;font-family:Arial,Helvetica,sans-serif}
.dsr-portal *{box-sizing:border-box}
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
.pv-t{width:100%;border-collapse:collapse;font-size:11.5px}
.pv-t th{background:#e8f0fd;color:#1e3a8a;text-align:left;font-size:10.5px;font-weight:700;padding:8px 8px;border-bottom:2px solid #bcd0f3}
.pv-t td{padding:7px 8px;border-bottom:1px solid #e7edf8;color:#1e293b}
.pv-t .r{text-align:right}
.pv-t .lk{color:#1e5bd8;font-weight:600}
.pv-t tr.gt td{background:#e3ecfb;font-weight:700;color:#1e3a8a;border-top:2px solid #bcd0f3;font-size:12px}
.pv-foot{margin-top:14px;font-size:10px;color:#94a3b8;text-align:center}
@media print{
  body>*:not(.dsr-portal){display:none!important}
  .dsr-portal{position:static!important;overflow:visible!important;background:#fff!important;padding:0!important}
  .no-print{display:none!important}
  .pv-sheet{width:100%!important;max-width:none!important;margin:0!important;box-shadow:none!important}
  .dsr-portal,.dsr-portal *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .pv-t tr{page-break-inside:avoid}
  .pv-t thead{display:table-header-group}
}
`;

function PrintSheet({ data, period, customer, onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  return createPortal(
    <div className="dsr-portal">
      <style>{PRINT_CSS}</style>

      <div className="pv-bar no-print">
        <button type="button" className="pv-btn s" onClick={() => window.print()}>
          Print
        </button>
        <button type="button" className="pv-btn p" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="pv-sheet">
        <div className="pv-bar2" />

        <div className="pv-in">
          <div className="pv-top">
            <div className="pv-co">{COMPANY}</div>
            <div className="pv-ttl">
              <h1>Month Wise Sale Report</h1>
              <i className="pv-line" />
              <span className="pv-pill">SALES REPORT</span>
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
                <div className="pv-kv">
                  <span>Date Range:</span>
                  <b>
                    {isoToLong(period.from)} - {isoToLong(period.to)}
                  </b>
                </div>
                <div className="pv-kv">
                  <span>Customer:</span>
                  <b>{customer || "All"}</b>
                </div>
              </div>
            </div>

            <div className="pv-box">
              <div className="pv-bh">Summary:</div>
              <div className="pv-bb">
                <div className="pv-kv">
                  <span>Total Customers:</span>
                  <b>{data.rows.length}</b>
                </div>
                <div className="pv-kv">
                  <span>Grand Total Sales:</span>
                  <b>{money(data.grandTotal)}</b>
                </div>
              </div>
            </div>
          </div>

          <div className="pv-sec">MONTHLY SALES DETAIL</div>

          <table className="pv-t">
            <thead>
              <tr>
                <th>CUSTOMER NAME</th>
                {data.months.map((m) => (
                  <th className="r" key={m.key}>
                    {String(m.label).toUpperCase()}
                  </th>
                ))}
                <th className="r">TOTAL</th>
              </tr>
            </thead>

            <tbody>
              {data.rows.map((row) => {
                const total = data.months.reduce(
                  (s, m) => s + num(row.months[m.key]),
                  0
                );

                return (
                  <tr key={row.customer_id ?? row.customer}>
                    <td className="lk">{row.customer}</td>
                    {data.months.map((m) => (
                      <td className="r" key={m.key}>
                        {money(row.months[m.key])}
                      </td>
                    ))}
                    <td className="r">
                      <b>{money(total)}</b>
                    </td>
                  </tr>
                );
              })}

              {data.rows.length === 0 && (
                <tr>
                  <td
                    colSpan={data.months.length + 2}
                    style={{ textAlign: "center", padding: "20px" }}
                  >
                    No sales records found for selected dates.
                  </td>
                </tr>
              )}

              {data.rows.length > 0 && (
                <tr className="gt">
                  <td>Report Total:</td>
                  {data.months.map((m) => (
                    <td className="r" key={m.key}>
                      {money(data.monthTotals[m.key])}
                    </td>
                  ))}
                  <td className="r">{money(data.grandTotal)}</td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="pv-foot">{COMPANY} — Month Wise Sale Report</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

function CustomerSelect({ options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);

  useEffect(() => {
    const close = (e) =>
      box.current && !box.current.contains(e.target) && setOpen(false);

    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const shown = options.filter((name) =>
    String(name).toLowerCase().includes(q.trim().toLowerCase())
  );

  return (
    <div className="flex min-w-[165px] flex-1 flex-col gap-1.5" ref={box}>
      <label className="text-xs font-semibold text-slate-700">Customer</label>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex h-10 w-full items-center justify-between rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 hover:border-[#b9c2d3]"
        >
          <span className={value ? "" : "text-slate-400"}>
            {value || "Select..."}
          </span>
          <span className="text-xs text-slate-400">?</span>
        </button>

        {open && (
          <div className="absolute z-20 mt-1 w-full rounded-lg border border-[#d5dae3] bg-white shadow-lg">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search customer..."
              className="w-full rounded-t-lg border-b border-[#e3e7ee] px-3 py-2 text-sm text-slate-800 outline-none"
            />

            <div className="max-h-56 overflow-y-auto py-1">
              {shown.length === 0 && (
                <p className="px-3 py-2 text-sm text-slate-500">
                  No customers found
                </p>
              )}

              {shown.map((name) => (
                <div
                  key={name}
                  onClick={() => {
                    onChange(name);
                    setOpen(false);
                    setQ("");
                  }}
                  className={`cursor-pointer px-3 py-2 text-sm ${
                    value === name
                      ? "bg-blue-50 font-medium text-blue-700"
                      : "text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {name}
                </div>
              ))}
            </div>

            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                  setQ("");
                }}
                className="w-full border-t border-[#e3e7ee] px-3 py-2 text-left text-sm text-blue-600"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Page (Daily Sales style) ---------------- */
export default function MonthWiseSaleReport() {
  const today = new Date();
  const monthStart = localIso(
    new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const todayIso = localIso(today);

  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(todayIso);
  const [period, setPeriod] = useState({
    from: monthStart,
    to: todayIso,
  });
  const [search, setSearch] = useState("");

  const [customers, setCustomers] = useState([]);

  const [data, setData] = useState({
    months: [],
    rows: [],
    monthTotals: {},
    grandTotal: 0,
  });

  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

  // Load all customers independently of the report date range.
  useEffect(() => {
    let cancelled = false;

    async function loadCustomers() {
      try {
        const response = await fetch(API_URL, {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to load customers.");
        }

        if (cancelled) return;

        setCustomers(Array.isArray(result.customers) ? result.customers : []);
      } catch (err) {
        if (!cancelled) {
          setError(`Customers could not be loaded: ${err.message}`);
        }
      }
    }

    loadCustomers();

    return () => {
      cancelled = true;
    };
  }, []);

  const loadReport = async () => {
    if (!from || !to) {
      setError("From Date and To Date are required.");
      return;
    }

    if (from > to) {
      setError("From Date cannot be greater than To Date.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const params = new URLSearchParams({ from, to });

      const response = await fetch(
        `${API_URL}?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load report.");
      }

      setData({
        months: Array.isArray(result.months) ? result.months : [],
        rows: Array.isArray(result.rows) ? result.rows : [],
        monthTotals: result.monthTotals || {},
        grandTotal: num(result.grandTotal),
      });

      // Also refresh customers if the API includes them.
      if (Array.isArray(result.customers)) {
        setCustomers(result.customers);
      }

      setPeriod({ from, to });
      setSearched(true);
    } catch (err) {
      setError(`Report could not be loaded: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Initial report loading without calling a state-updating function
  // directly from the effect body.
  useEffect(() => {
    let cancelled = false;

    async function loadInitialReport() {
      try {
        const params = new URLSearchParams({
          from: monthStart,
          to: todayIso,
        });

        const response = await fetch(
          `${API_URL}?${params.toString()}`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to load report.");
        }

        if (cancelled) return;

        setData({
          months: Array.isArray(result.months) ? result.months : [],
          rows: Array.isArray(result.rows) ? result.rows : [],
          monthTotals: result.monthTotals || {},
          grandTotal: num(result.grandTotal),
        });

        if (Array.isArray(result.customers)) {
          setCustomers(result.customers);
        }

        setPeriod({ from: monthStart, to: todayIso });
        setSearched(true);
      } catch (err) {
        if (!cancelled) {
          setError(`Report can't be loaded: ${err.message}`);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadInitialReport();

    return () => {
      cancelled = true;
    };
  }, [monthStart, todayIso]);

  const openPrint = () => {
    if (!searched) {
      setError("First search for data");
      return;
    }

    setError("");
    setPreview(true);
  };

  // Customer master data is independent of report rows and dates.
  const customerNames = useMemo(
    () =>
      [
        ...new Set(
          customers
            .map((customer) =>
              typeof customer === "string"
                ? customer
                : customer.customer_name
            )
            .filter(Boolean)
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [customers]
  );

  const filteredRows = useMemo(
    () =>
      data.rows.filter((row) =>
        String(row.customer || "")
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ),
    [data.rows, search]
  );

  const rowTotal = (row) =>
    data.months.reduce((s, m) => s + num(row.months[m.key]), 0);

  const monthTotals = useMemo(() => {
    const t = {};

    data.months.forEach((m) => {
      t[m.key] = filteredRows.reduce(
        (s, r) => s + num(r.months[m.key]),
        0
      );
    });

    return t;
  }, [data.months, filteredRows]);

  const grandTotal = useMemo(
    () =>
      filteredRows.reduce(
        (s, r) =>
          s + data.months.reduce(
            (x, m) => x + num(r.months[m.key]),
            0
          ),
        0
      ),
    [filteredRows, data.months]
  );

  const previewData = {
    months: data.months,
    rows: filteredRows,
    monthTotals,
    grandTotal,
  };

  const downloadCsv = () => {
    const head = [
      "Customer",
      ...data.months.map((m) => m.label),
      "Total",
    ];

    const lines = filteredRows.map((r) =>
      [
        r.customer,
        ...data.months.map((m) => num(r.months[m.key])),
        rowTotal(r),
      ]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    );

    const blob = new Blob([[head.join(","), ...lines].join("\n")], {
      type: "text/csv",
    });

    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);

    a.href = url;
    a.download = `month-wise-sale-${period.from}-to-${period.to}.csv`;
    a.click();

    URL.revokeObjectURL(url);
  };

  const inputCls =
    "h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800";

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Month Wise Sale Report
        </h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              From Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={inputCls}
            />
          </div>

          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              To Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={inputCls}
            />
          </div>

          <CustomerSelect
            options={customerNames}
            value={search}
            onChange={setSearch}
          />

          <button
            type="button"
            onClick={loadReport}
            disabled={loading}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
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
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
            </svg>
            PRINT
          </button>
        </div>

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        {!searched ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#e8eefc] text-[#4f6bdc]">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </div>
            <p className="text-base font-semibold text-slate-800">
              Choose your filters to begin
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Set the options above, then click Search to load the report.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {search.trim() && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700">
                  Customer: {search.trim()}
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear customer"
                    className="text-slate-500 hover:text-slate-900"
                  >
                    ×
                  </button>
                </span>
              )}

              <span className="ml-auto text-sm text-slate-600">
                Total Row Count {filteredRows.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[700px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">
                      Customer Name
                    </th>

                    {data.months.map((m) => (
                      <th
                        key={m.key}
                        className="px-3 py-2.5 text-right font-semibold"
                      >
                        {m.label}
                      </th>
                    ))}

                    <th className="px-3 py-2.5 text-right font-semibold">
                      Total
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={data.months.length + 2}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        No Sales in this Data Range.
                      </td>
                    </tr>
                  )}

                  {filteredRows.map((row) => (
                    <tr
                      key={row.customer_id ?? row.customer}
                      className="border-t border-[#e3e7ee] text-slate-900"
                    >
                      <td className="px-3 py-2">{row.customer}</td>

                      {data.months.map((m) => (
                        <td
                          key={m.key}
                          className="px-3 py-2 text-right"
                        >
                          {money(row.months[m.key])}
                        </td>
                      ))}

                      <td className="px-3 py-2 text-right font-semibold">
                        {money(rowTotal(row))}
                      </td>
                    </tr>
                  ))}

                  {filteredRows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5">Report Total:</td>

                      {data.months.map((m) => (
                        <td
                          key={m.key}
                          className="px-3 py-2.5 text-right"
                        >
                          {money(monthTotals[m.key])}
                        </td>
                      ))}

                      <td className="px-3 py-2.5 text-right">
                        {money(grandTotal)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 text-sm text-blue-600">
              <button
                type="button"
                onClick={downloadCsv}
                className="hover:underline"
              >
                Download
              </button>

              {" | "}

              <button
                type="button"
                onClick={openPrint}
                className="hover:underline"
              >
                Print
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026{" "}
        <span className="font-semibold text-yellow-300">
          Golden Lake ERP
        </span>.
        All Rights Reserved.
      </div>

      {preview && (
        <PrintSheet
          data={previewData}
          period={period}
          customer={search.trim()}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
