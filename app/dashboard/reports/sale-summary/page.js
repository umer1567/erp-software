
"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const API_URL = "/api/reports/sale-summary";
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

/* ---------------- Print preview ---------------- */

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

function PrintSheet({
  rows,
  totalQty,
  totalGross,
  period,
  names,
  onClose,
}) {
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", esc);

    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const all = (v) => v || "All";

  return createPortal(
    <div className="dsr-portal">
      <style>{PRINT_CSS}</style>

      <div className="pv-bar no-print">
        <button
          type="button"
          className="pv-btn s"
          onClick={() => window.print()}
        >
          Print
        </button>

        <button
          type="button"
          className="pv-btn p"
          onClick={onClose}
        >
          Close
        </button>
      </div>

      <div className="pv-sheet">
        <div className="pv-bar2" />

        <div className="pv-in">
          <div className="pv-top">
            <div className="pv-co">{COMPANY}</div>

            <div className="pv-ttl">
              <h1>Sale Summary Report</h1>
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
                  <span>Product:</span>
                  <b>{all(names.product)}</b>
                </div>

                <div className="pv-kv">
                  <span>Product Brand:</span>
                  <b>{all(names.brand)}</b>
                </div>

                <div className="pv-kv">
                  <span>Product Category:</span>
                  <b>{all(names.category)}</b>
                </div>

                <div className="pv-kv">
                  <span>Customer:</span>
                  <b>{all(names.customer)}</b>
                </div>
              </div>
            </div>

            <div className="pv-box">
              <div className="pv-bh">Summary:</div>

              <div className="pv-bb">
                <div className="pv-kv">
                  <span>Total Products:</span>
                  <b>{rows.length}</b>
                </div>

                <div className="pv-kv">
                  <span>Total Quantity:</span>
                  <b>{money(totalQty)}</b>
                </div>

                <div className="pv-kv">
                  <span>Gross Amount:</span>
                  <b>{money(totalGross)}</b>
                </div>
              </div>
            </div>
          </div>

          <div className="pv-sec">PRODUCT WISE SALES DETAIL</div>

          <table className="pv-t">
            <thead>
              <tr>
                <th>SR #</th>
                <th>PRODUCT NAME</th>
                <th>PRODUCT DESCRIPTION</th>
                <th>UNIT OF MEASURE</th>
                <th className="r">QTY</th>
                <th className="r">RATE</th>
                <th className="r">% OF SALE</th>
                <th className="r">GROSS AMOUNT</th>
              </tr>
            </thead>

            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    style={{ textAlign: "center", padding: "20px" }}
                  >
                    No sales records found for the selected filters.
                  </td>
                </tr>
              )}

              {rows.map((r, i) => (
                <tr
                  key={`${r.product_id}-${r.sub_product_id}-${i}`}
                >
                  <td>{r.sequence_number ?? i + 1}</td>
                  <td className="lk">{r.item_name}</td>
                  <td>{r.item_description}</td>
                  <td>{r.unit_of_measure}</td>
                  <td className="r">{money(r.qty)}</td>
                  <td className="r">{money(r.rate)}</td>
                  <td className="r">
                    {num(r.sale_percentage).toFixed(2)}%
                  </td>
                  <td className="r">
                    <b>{money(r.gross_amount)}</b>
                  </td>
                </tr>
              ))}

              {rows.length > 0 && (
                <tr className="gt">
                  <td colSpan={4}>Report Total:</td>
                  <td className="r">{money(totalQty)}</td>
                  <td></td>
                  <td className="r">100.00%</td>
                  <td className="r">{money(totalGross)}</td>
                </tr>
              )}
            </tbody>
          </table>

          <div className="pv-foot">
            {COMPANY} — Sale Summary Report
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Searchable dropdown ---------------- */

function FilterSelect({
  label,
  options,
  value,
  onChange,
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (box.current && !box.current.contains(e.target)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", close);

    return () => document.removeEventListener("mousedown", close);
  }, []);

  const shown = options.filter((o) =>
    String(o.label).toLowerCase().includes(q.trim().toLowerCase())
  );

  const selectedLabel =
    options.find((o) => String(o.id) === String(value))?.label || "";

  return (
    <div
      className="flex min-w-[165px] flex-1 flex-col gap-1.5"
      ref={box}
    >
      <label className="text-xs font-semibold text-slate-700">
        {label}
      </label>

      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex h-10 w-full items-center justify-between rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 hover:border-[#b9c2d3]"
        >
          <span
            className={
              selectedLabel ? "truncate" : "text-slate-400"
            }
          >
            {selectedLabel || "Select..."}
          </span>

          <span className="text-xs text-slate-400">⌄</span>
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
                <p className="px-3 py-2 text-sm text-slate-500">
                  No options found.
                </p>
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

/* ---------------- Page ---------------- */

// Keep the API's existing "item" parameter for compatibility.
const EMPTY = {
  item: "",
  brand: "",
  category: "",
  customer: "",
};

export default function SaleSummaryReport() {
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

  const [sel, setSel] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);

  const [filters, setFilters] = useState({
    items: [],
    brands: [],
    categories: [],
    customers: [],
  });

  const [rows, setRows] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

  const loadReport = async (
    f = sel,
    dateFrom = from,
    dateTo = to
  ) => {
    if (!dateFrom || !dateTo) {
      setError("From Date and To Date are required.");
      return;
    }

    if (dateFrom > dateTo) {
      setError("From Date cannot be later than To Date.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const params = new URLSearchParams({
        from: dateFrom,
        to: dateTo,
      });

      if (f.item) params.set("item", f.item);
      if (f.brand) params.set("brand", f.brand);
      if (f.category) params.set("category", f.category);
      if (f.customer) params.set("customer", f.customer);

      const response = await fetch(
        `${API_URL}?${params.toString()}`,
        {
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.error ||
          result.message ||
          "Unable to load the report."
        );
      }

      setRows(result.rows || []);
      setApplied(f);
      setPeriod({
        from: dateFrom,
        to: dateTo,
      });
      setSearched(true);

      // Brand and category options use their labels as values.
      const asOptions = (list) =>
        (list || []).map((o) => ({
          id: o.id ?? o.label,
          label: o.label,
        }));

      setFilters({
        items: asOptions(result.filters?.items),
        brands: asOptions(result.filters?.brands),
        categories: asOptions(result.filters?.categories),
        customers: asOptions(result.filters?.customers),
      });
    } catch (err) {
      setError(`Report could not be loaded: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
  let cancelled = false;

  const initialLoad = async () => {
    // Defer the initial load until after the effect runs.
    await Promise.resolve();

    if (!cancelled) {
      loadReport(EMPTY, monthStart, todayIso);
    }
  };

  initialLoad();

  return () => {
    cancelled = true;
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []);

  const resetFilters = () => {
    setSel(EMPTY);
    loadReport(EMPTY);
  };

  const totalQty = rows.reduce(
    (sum, r) => sum + num(r.qty),
    0
  );

  const totalGross = rows.reduce(
    (sum, r) => sum + num(r.gross_amount),
    0
  );

  const labelOf = (list, id) =>
    id
      ? list.find((o) => String(o.id) === String(id))?.label || id
      : "";

  const names = {
    product: labelOf(filters.items, applied.item),
    brand: labelOf(filters.brands, applied.brand),
    category: labelOf(filters.categories, applied.category),
    customer: labelOf(filters.customers, applied.customer),
  };

  const tags = [
    ["Product", names.product, "item"],
    ["Product Brand", names.brand, "brand"],
    ["Product Category", names.category, "category"],
    ["Customer", names.customer, "customer"],
  ].filter((tag) => tag[1]);

  const removeTag = (key) => {
    const next = {
      ...applied,
      [key]: "",
    };

    setSel(next);
    loadReport(next);
  };

  const openPrint = () => {
  if (!searched) {
    setError("Please search the report before printing.");
    return;
  }

  if (rows.length === 0) {
    setError(
      "No sales records found for the selected filters. Printing is not available."
    );
    setPreview(false);
    return;
  }

  setError("");
  setPreview(true);
};
  const downloadCsv = () => {
    const head = [
      "Sr #",
      "Product Name",
      "Product Description",
      "Unit Of Measure",
      "Qty",
      "Rate",
      "% of Sale",
      "Gross Amount",
    ];

    const lines = rows.map((r, i) =>
      [
        r.sequence_number ?? i + 1,
        r.item_name,
        r.item_description,
        r.unit_of_measure,
        r.qty,
        r.rate,
        r.sale_percentage,
        r.gross_amount,
      ]
        .map(
          (v) =>
            `"${String(v ?? "").replace(/"/g, '""')}"`
        )
        .join(",")
    );

    const blob = new Blob(
      [[head.join(","), ...lines].join("\n")],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = `sale-summary-${period.from}-to-${period.to}.csv`;
    a.click();

    URL.revokeObjectURL(url);
  };

  const dateCls =
    "h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800";

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Sale Summary Report
        </h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          {/* From Date */}
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              From Date <span className="text-red-500">*</span>
            </label>

            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={dateCls}
            />
          </div>

          {/* To Date */}
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              To Date <span className="text-red-500">*</span>
            </label>

            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={dateCls}
            />
          </div>

          {/* Product */}
          <FilterSelect
            label="Product"
            options={filters.items}
            value={sel.item}
            onChange={(v) =>
              setSel({
                ...sel,
                item: v,
              })
            }
          />

          {/* Product Brand */}
          <FilterSelect
            label="Product Brand"
            options={filters.brands}
            value={sel.brand}
            onChange={(v) =>
              setSel({
                ...sel,
                brand: v,
              })
            }
          />

          {/* Product Category */}
          <FilterSelect
            label="Product Category"
            options={filters.categories}
            value={sel.category}
            onChange={(v) =>
              setSel({
                ...sel,
                category: v,
              })
            }
          />

          {/* Customer */}
          <FilterSelect
            label="Customer"
            options={filters.customers}
            value={sel.customer}
            onChange={(v) =>
              setSel({
                ...sel,
                customer: v,
              })
            }
          />

          {/* Search */}
          <button
            type="button"
            onClick={() => loadReport(sel)}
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

          {/* Reset */}
          <button
            type="button"
            onClick={resetFilters}
            disabled={loading}
            className="flex h-10 items-center rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            RESET
          </button>

          {/* Print */}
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

        {error && (
          <p className="mt-2 text-sm text-red-600">
            {error}
          </p>
        )}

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
              {loading
                ? "Loading report..."
                : "Choose your filters to begin"}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Set the options above, then click Search to load the report.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            {/* Active filters */}
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {tags.map(([label, value, key]) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700"
                >
                  {label}: {value}

                  <button
                    type="button"
                    onClick={() => removeTag(key)}
                    aria-label={`Remove ${value}`}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    ×
                  </button>
                </span>
              ))}

              <span className="ml-auto text-sm text-slate-600">
                Total Row Count: {rows.length}
              </span>
            </div>

            {/* Report table */}
            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[900px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">
                      Sr #
                    </th>

                    <th className="px-3 py-2.5 font-semibold">
                      Product Name
                    </th>

                    <th className="px-3 py-2.5 font-semibold">
                      Product Description
                    </th>

                    <th className="px-3 py-2.5 font-semibold">
                      Unit Of Measure
                    </th>

                    <th className="px-3 py-2.5 text-right font-semibold">
                      Qty
                    </th>

                    <th className="px-3 py-2.5 text-right font-semibold">
                      Rate
                    </th>

                    <th className="px-3 py-2.5 text-right font-semibold">
                      % of Sale
                    </th>

                    <th className="px-3 py-2.5 text-right font-semibold">
                      Gross Amount
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        No sales records found for the selected date range.
                      </td>
                    </tr>
                  )}

                  {rows.map((r, i) => (
                    <tr
                      key={`${r.product_id}-${r.sub_product_id}-${i}`}
                      className="border-t border-[#e3e7ee] text-slate-900"
                    >
                      <td className="px-3 py-2">
                        {r.sequence_number ?? i + 1}
                      </td>

                      <td className="px-3 py-2">
                        {r.item_name}
                      </td>

                      <td className="px-3 py-2">
                        {r.item_description}
                      </td>

                      <td className="px-3 py-2">
                        {r.unit_of_measure}
                      </td>

                      <td className="px-3 py-2 text-right">
                        {money(r.qty)}
                      </td>

                      <td className="px-3 py-2 text-right">
                        {money(r.rate)}
                      </td>

                      <td className="px-3 py-2 text-right">
                        {num(r.sale_percentage).toFixed(2)}%
                      </td>

                      <td className="px-3 py-2 text-right font-semibold">
                        {money(r.gross_amount)}
                      </td>
                    </tr>
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5" colSpan={4}>
                        Report Total:
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        {money(totalQty)}
                      </td>

                      <td></td>

                      <td className="px-3 py-2.5 text-right">
                        100.00%
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        {money(totalGross)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Download and Print */}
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

      {/* Footer */}
      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026{" "}
        <span className="font-semibold text-yellow-300">
          Golden Lake ERP
        </span>
        . All Rights Reserved.
      </div>

      {/* Print Preview */}
      {preview && (
        <PrintSheet
          rows={rows}
          totalQty={totalQty}
          totalGross={totalGross}
          period={period}
          names={names}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}
