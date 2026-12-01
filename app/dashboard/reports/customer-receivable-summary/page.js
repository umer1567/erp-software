"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const API_URL = "/api/reports/customer-receivable-summary";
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
const isoToLong = (iso) => (iso ? longDate(new Date(`${iso}T00:00:00`)) : "-");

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

function PrintSheet({ rows, totals, period, customerName, onClose }) {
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
              <h1>Customer Receivable Summary</h1>
              <i className="pv-line" />
              <span className="pv-pill">CUSTOMER RECEIVABLE REPORT</span>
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
                  <b>{customerName || "All Customers"}</b>
                </div>
              </div>
            </div>

            <div className="pv-box">
              <div className="pv-bh">Summary:</div>
              <div className="pv-bb">
                <div className="pv-kv">
                  <span>Total Customers:</span>
                  <b>{rows.length}</b>
                </div>
                <div className="pv-kv">
                  <span>Total Invoice:</span>
                  <b>{money(totals.invoice)}</b>
                </div>
                <div className="pv-kv">
                  <span>Total Receipts:</span>
                  <b>{money(totals.receipts)}</b>
                </div>
                <div className="pv-kv">
                  <span>Closing Balance:</span>
                  <b>{money(totals.closing_balance)}</b>
                </div>
              </div>
            </div>
          </div>

          <div className="pv-sec">CUSTOMER RECEIVABLE DETAIL</div>

          <table className="pv-t">
            <thead>
              <tr>
                <th>SR #</th>
                <th>CUSTOMER NAME</th>
                <th className="r">OPENING BALANCE</th>
                <th className="r">INVOICE</th>
                <th className="r">RECEIPTS</th>
                <th className="r">CREDIT NOTES</th>
                <th className="r">JOURNAL ENTRY</th>
                <th className="r">OTHERS</th>
                <th className="r">CLOSING BALANCE</th>
              </tr>
            </thead>

            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "20px" }}>
                    No customer records found.
                  </td>
                </tr>
              )}

              {rows.map((row, index) => (
                <tr key={row.customer_id}>
                  <td>{index + 1}</td>
                  <td className="lk">{row.customer_name}</td>
                  <td className="r">{money(row.opening_balance)}</td>
                  <td className="r">{money(row.invoice)}</td>
                  <td className="r">{money(-num(row.receipts))}</td>
                  <td className="r">{money(-num(row.credit_notes))}</td>
                  <td className="r">{money(row.journal_entry)}</td>
                  <td className="r">{money(row.others)}</td>
                  <td className="r">
                    <b>{money(row.closing_balance)}</b>
                  </td>
                </tr>
              ))}

              {rows.length > 0 && (
                <tr className="gt">
                  <td colSpan={2}>Grand Total:</td>
                  <td className="r">{money(totals.opening_balance)}</td>
                  <td className="r">{money(totals.invoice)}</td>
                  <td className="r">{money(-num(totals.receipts))}</td>
                  <td className="r">{money(-num(totals.credit_notes))}</td>
                  <td className="r">{money(totals.journal_entry)}</td>
                  <td className="r">{money(totals.others)}</td>
                  <td className="r">{money(totals.closing_balance)}</td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="pv-foot">{COMPANY} — Customer Receivable Summary</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Searchable dropdown ---------------- */
// options: [{ id, label }]   value: selected id (string)
function FilterSelect({ label, options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);

  useEffect(() => {
    const close = (e) =>
      box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const shown = options.filter((o) =>
    String(o.label).toLowerCase().includes(q.trim().toLowerCase())
  );

  const selectedLabel =
    options.find((o) => String(o.id) === String(value))?.label || "";

  return (
    <div className="flex min-w-[165px] flex-1 flex-col gap-1.5" ref={box}>
      <label className="text-xs font-semibold text-slate-700">{label}</label>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex h-10 w-full items-center justify-between rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 hover:border-[#b9c2d3]"
        >
          <span className={selectedLabel ? "truncate" : "text-slate-400"}>
            {selectedLabel || "Select..."}
          </span>
          <span className="text-xs text-slate-400">?</span>
        </button>

        {open && (
          <div className="absolute z-20 mt-1 w-full rounded-lg border border-[#d5dae3] bg-white shadow-lg">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="w-full rounded-t-lg border-b border-[#e3e7ee] px-3 py-2 text-sm text-slate-800 outline-none"
            />

            <div className="max-h-56 overflow-y-auto py-1">
              {shown.length === 0 && (
                <p className="px-3 py-2 text-sm text-slate-500">No items found</p>
              )}

              {shown.map((o) => (
                <div
                  key={o.id}
                  onClick={() => {
                    onChange(String(o.id));
                    setOpen(false);
                    setQ("");
                  }}
                  className={`cursor-pointer px-3 py-2 text-sm ${
                    String(value) === String(o.id)
                      ? "bg-blue-50 font-medium text-blue-700"
                      : "text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {o.label}
                </div>
              ))}
            </div>

            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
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
export default function CustomerReceivableSummaryPage() {
  const today = new Date();
  const monthStart = localIso(new Date(today.getFullYear(), today.getMonth(), 1));
  const todayIso = localIso(today);

  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate] = useState(todayIso);
  const [customerId, setCustomerId] = useState("");
  const [applied, setApplied] = useState({
    from: monthStart,
    to: todayIso,
    customerId: "",
  });

  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [totals, setTotals] = useState({});
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

    async function loadReport(custId = customerId) {
    if (!fromDate || !toDate) {
      setError("Enter From Date and To Date");
      return;
    }

    if (fromDate > toDate) {
      setError("From Date should Not Be Greater Then To Date");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}?fromDate=${fromDate}&toDate=${toDate}&customerId=${custId}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load report.");
      }

      setRows(data.rows || []);
      setCustomers(data.customers || []);
      setTotals(data.totals || {});
      setApplied({
        from: fromDate,
        to: toDate,
        customerId: custId,
      });
      setSearched(true);
    } catch (err) {
      setError(`Report Should Not Be Loaded: ${err.message}`);
      setRows([]);
      setTotals({});
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitialReport() {
      try {
        const response = await fetch(
          `${API_URL}?fromDate=${monthStart}&toDate=${todayIso}&customerId=`
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load report.");
        }

        if (cancelled) return;

        setRows(data.rows || []);
        setCustomers(data.customers || []);
        setTotals(data.totals || {});
        setApplied({
          from: monthStart,
          to: todayIso,
          customerId: "",
        });
        setSearched(true);
      } catch (err) {
        if (cancelled) return;

        setError(`Report Should Not Be Loaded: ${err.message}`);
        setRows([]);
        setTotals({});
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

    const customerOptions = customers.map((c) => ({
    id: c.customer_id,
    label: c.customer_name,
  }));

  const appliedCustomerName =
    customerOptions.find((c) => String(c.id) === String(applied.customerId))
      ?.label || "";

  const openPrint = () => {
    if (!searched) return setError("First Search Then Print");
    setError("");
    setPreview(true);
  };

  const removeCustomerTag = () => {
    setCustomerId("");
    loadReport("");
  };

  const downloadCsv = () => {
    const head = [
      "Sr #",
      "Customer Name",
      "Opening Balance",
      "Invoice",
      "Receipts",
      "Credit Notes",
      "Journal Entry",
      "Others",
      "Closing Balance",
    ];
    const lines = rows.map((r, i) =>
      [
        i + 1,
        r.customer_name,
        r.opening_balance,
        r.invoice,
        -num(r.receipts),
        -num(r.credit_notes),
        r.journal_entry,
        r.others,
        r.closing_balance,
      ]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[head.join(","), ...lines].join("\n")], {
      type: "text/csv",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `customer-receivable-${applied.from}-to-${applied.to}.csv`;
    a.click();
  };

  const dateCls =
    "h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800";

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Customer Receivable Summary
        </h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              From Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={dateCls}
            />
          </div>

          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              To Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className={dateCls}
            />
          </div>

          <FilterSelect
            label="Customer"
            options={customerOptions}
            value={customerId}
            onChange={setCustomerId}
          />

          <button
            type="button"
            onClick={() => loadReport(customerId)}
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
        </div>

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        {!searched ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#e8eefc] text-[#4f6bdc]">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </div>
            <p className="text-base font-semibold text-slate-800">
              {loading ? "Loading report..." : "Choose your filters to begin"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Set the options above, then click Search to load the report.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {appliedCustomerName && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700">
                  Customer: {appliedCustomerName}
                  <button
                    type="button"
                    onClick={removeCustomerTag}
                    aria-label="Remove customer"
                    className="text-slate-500 hover:text-slate-900"
                  >
                    ×
                  </button>
                </span>
              )}
              <span className="ml-auto text-sm text-slate-600">
                Total Row Count {rows.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[1000px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Sr #</th>
                    <th className="px-3 py-2.5 font-semibold">Customer Name</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Opening Balance</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Invoice</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Receipts</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Credit Notes</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Journal Entry</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Others</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Closing Balance</th>
                  </tr>
                </thead>

                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                        Koi customer record nahi mila.
                      </td>
                    </tr>
                  )}

                  {rows.map((row, index) => (
                    <tr
                      key={row.customer_id}
                      className="border-t border-[#e3e7ee] text-slate-900"
                    >
                      <td className="px-3 py-2">{index + 1}</td>
                      <td className="px-3 py-2">
                        <a
                          href={`/dashboard/customer-ledger?customerId=${row.customer_id}&fromDate=${applied.from}&toDate=${applied.to}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-blue-600 hover:underline"
                        >
                          {row.customer_name}
                        </a>
                      </td>
                      <td className="px-3 py-2 text-right">{money(row.opening_balance)}</td>
                      <td className="px-3 py-2 text-right">{money(row.invoice)}</td>
                      <td className="px-3 py-2 text-right">{money(-num(row.receipts))}</td>
                      <td className="px-3 py-2 text-right">{money(-num(row.credit_notes))}</td>
                      <td className="px-3 py-2 text-right">{money(row.journal_entry)}</td>
                      <td className="px-3 py-2 text-right">{money(row.others)}</td>
                      <td className="px-3 py-2 text-right font-semibold">
                        {money(row.closing_balance)}
                      </td>
                    </tr>
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5" colSpan={2}>Grand Total:</td>
                      <td className="px-3 py-2.5 text-right">{money(totals.opening_balance)}</td>
                      <td className="px-3 py-2.5 text-right">{money(totals.invoice)}</td>
                      <td className="px-3 py-2.5 text-right">{money(-num(totals.receipts))}</td>
                      <td className="px-3 py-2.5 text-right">{money(-num(totals.credit_notes))}</td>
                      <td className="px-3 py-2.5 text-right">{money(totals.journal_entry)}</td>
                      <td className="px-3 py-2.5 text-right">{money(totals.others)}</td>
                      <td className="px-3 py-2.5 text-right">{money(totals.closing_balance)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 text-sm text-blue-600">
              <button type="button" onClick={downloadCsv} className="hover:underline">
                Download
              </button>
              {" | "}
              <button type="button" onClick={openPrint} className="hover:underline">
                Print
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026{" "}
        <span className="font-semibold text-yellow-300">Golden Lake ERP</span>.
        All Rights Reserved.
      </div>

      {preview && (
        <PrintSheet
          rows={rows}
          totals={totals}
          period={{ from: applied.from, to: applied.to }}
          customerName={appliedCustomerName}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}