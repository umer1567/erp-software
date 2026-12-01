
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const API_URL = "/api/reports/date-wise-sale-order-planning";
const COMPANY = "Golden Lake ERP";
const PRINTED_BY = "admin";

const localIso = (d) => d.toLocaleDateString("en-CA");
const num = (v) => Number(v) || 0;

const fmtDate = (v) => {
  if (!v) return "";

  const s = String(v).slice(0, 10);
  const [y, m, d] = s.split("-").map(Number);

  if (!y || !m || !d) return String(v);

  const date = new Date(y, m - 1, d);
  const month = date
    .toLocaleString("en-US", { month: "short" })
    .toUpperCase();

  return `${String(d).padStart(2, "0")}-${month}-${y}`;
};

const normalizeOptions = (list) =>
  Array.isArray(list)
    ? list
        .filter(
          (o) =>
            o &&
            o.id !== null &&
            o.id !== undefined &&
            o.label !== null &&
            o.label !== undefined
        )
        .map((o) => ({
          ...o,
          id: String(o.id),
          label: String(o.label),
        }))
    : [];

const normalizeFacets = (facets = {}) => ({
  products: normalizeOptions(facets.products),
  categories: normalizeOptions(facets.categories),
  locations: normalizeOptions(facets.locations),
});

async function fetchReport(from, to, sel = {}) {
  const p = new URLSearchParams({ from, to });

  (sel.products || []).forEach((v) =>
    p.append("product", String(v))
  );

  (sel.cats || []).forEach((v) =>
    p.append("category", String(v))
  );

  (sel.locs || []).forEach((v) =>
    p.append("location", String(v))
  );

  const res = await fetch(`${API_URL}?${p.toString()}`, {
    method: "GET",
    cache: "no-store",
    headers: {
      Accept: "application/json",
    },
  });

  let json;

  try {
    json = await res.json();
  } catch {
    throw new Error("Invalid response received from the server.");
  }

  if (!res.ok) {
    throw new Error(
      json.message ||
        json.error ||
        `Request failed (${res.status})`
    );
  }

  return {
    rows: Array.isArray(json.rows) ? json.rows : [],
    facets: normalizeFacets(json.facets),
  };
}

/* ---------------- Print CSS ---------------- */

const PRINT_CSS = `
@page{size:A4 landscape;margin:10mm}
.sop-portal{position:fixed;inset:0;z-index:1000;background:#eef1f6;overflow:auto;padding:20px 0;color:#1e293b;font-family:Arial,Helvetica,sans-serif}
.sop-portal *{box-sizing:border-box}
.sop-bar{display:flex;justify-content:center;gap:12px;margin-bottom:16px}
.sop-btn{height:40px;padding:0 22px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;border:1px solid #1e5bd8}
.sop-btn.p{background:#1e5bd8;color:#fff}
.sop-btn.s{background:#fff;color:#1e5bd8}
.sop-sheet{width:1100px;max-width:calc(100% - 32px);margin:0 auto;background:#fff;box-shadow:0 2px 18px rgba(15,23,42,.12)}
.sop-bar2{height:5px;background:linear-gradient(90deg,#1e5bd8,#9ab9f3)}
.sop-in{padding:22px 28px 26px}
.sop-top{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:16px;border-bottom:1px solid #e3e9f5}
.sop-co{font-family:Georgia,serif;font-size:16px;font-weight:700;color:#1e3a8a;min-width:200px}
.sop-ttl{text-align:center}
.sop-ttl h1{margin:0;font-family:Georgia,serif;font-size:25px;font-weight:700;color:#1e3a8a}
.sop-line{display:block;width:44px;height:3px;background:#f59e0b;margin:6px auto 10px;border-radius:2px}
.sop-pill{display:inline-block;border:1px solid #bcd0f3;background:#f1f6ff;color:#1e5bd8;border-radius:999px;padding:3px 14px;font-size:10px;font-weight:700;letter-spacing:.18em}
.sop-meta{text-align:right;font-size:12px;color:#475569;line-height:1.7;min-width:200px}
.sop-boxes{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:18px 0}
.sop-box{border:1px solid #d6e2f7;border-radius:10px;overflow:hidden;background:#f6f9ff}
.sop-bh{background:#e8f0fd;color:#1e3a8a;font-family:Georgia,serif;font-weight:700;font-size:13px;padding:9px 14px}
.sop-bb{padding:10px 14px}
.sop-kv{display:flex;gap:12px;font-size:12px;padding:3px 0}
.sop-kv span{width:110px;color:#64748b;flex:none}
.sop-kv b{font-weight:600;color:#1e293b}
.sop-sec{display:flex;align-items:center;gap:10px;font-size:10px;font-weight:700;letter-spacing:.2em;color:#3b6fd8;margin:6px 0 8px}
.sop-sec:after{content:'';flex:1;height:1px;background:#d6e2f7}
.sop-t{width:100%;border-collapse:collapse;font-size:11px}
.sop-t th{background:#e8f0fd;color:#1e3a8a;text-align:left;font-size:10px;padding:8px 6px;border-bottom:2px solid #bcd0f3}
.sop-t td{padding:7px 6px;border-bottom:1px solid #e7edf8;color:#1e293b}
.sop-t .r{text-align:right}
.sop-t .ct td{background:#f3f7fe;font-weight:700;border-top:1px solid #d6e2f7}
.sop-t .gt td{background:#e3ecfb;font-weight:700;color:#1e3a8a;border-top:2px solid #bcd0f3}
.sop-foot{margin-top:14px;font-size:10px;color:#94a3b8;text-align:center}
@media print{
 body>*:not(.sop-portal){display:none!important}
 .sop-portal{position:static!important;overflow:visible!important;background:#fff!important;padding:0!important}
 .no-print{display:none!important}
 .sop-sheet{width:100%!important;max-width:none!important;margin:0!important;box-shadow:none!important}
 .sop-portal,.sop-portal *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 .sop-t tr{page-break-inside:avoid}
 .sop-t thead{display:table-header-group}
}
`;

function PrintSheet({
  rows,
  groups,
  sum,
  period,
  applied,
  facets,
  onClose,
}) {
  useEffect(() => {
    const esc = (e) => {
      if (e.key === "Escape") onClose();
    };

    document.addEventListener("keydown", esc);

    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  const names = (ids, list) =>
    ids.length
      ? ids
          .map(
            (id) =>
              (list.find(
                (o) => String(o.id) === String(id)
              ) || {}).label || id
          )
          .join(", ")
      : "All";

  const longDate = (v) => {
    const [y, m, d] = String(v)
      .slice(0, 10)
      .split("-")
      .map(Number);

    return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return createPortal(
    <div className="sop-portal">
      <style>{PRINT_CSS}</style>

      <div className="sop-bar no-print">
        <button
          type="button"
          className="sop-btn s"
          onClick={() => window.print()}
        >
          Print
        </button>

        <button
          type="button"
          className="sop-btn p"
          onClick={onClose}
        >
          Close
        </button>
      </div>

      <div className="sop-sheet">
        <div className="sop-bar2" />

        <div className="sop-in">
          <div className="sop-top">
            <div className="sop-co">{COMPANY}</div>

            <div className="sop-ttl">
              <h1>Date Wise Sale Order Planning</h1>
              <i className="sop-line" />
              <span className="sop-pill">SALE ORDER REPORT</span>
            </div>

            <div className="sop-meta">
              <div>Printed by: {PRINTED_BY}</div>
              <div>
                Print Date: {new Date().toLocaleDateString("en-GB")}
              </div>
            </div>
          </div>

          <div className="sop-boxes">
            <div className="sop-box">
              <div className="sop-bh">Report Period:</div>

              <div className="sop-bb">
                <div className="sop-kv">
                  <span>Date Range:</span>
                  <b>
                    {longDate(period.from)} - {longDate(period.to)}
                  </b>
                </div>

                <div className="sop-kv">
                  <span>Product:</span>
                  <b>{names(applied.products, facets.products)}</b>
                </div>

                <div className="sop-kv">
                  <span>Category:</span>
                  <b>{names(applied.cats, facets.categories)}</b>
                </div>

                <div className="sop-kv">
                  <span>Location:</span>
                  <b>{names(applied.locs, facets.locations)}</b>
                </div>
              </div>
            </div>

            <div className="sop-box">
              <div className="sop-bh">Summary:</div>

              <div className="sop-bb">
                <div className="sop-kv">
                  <span>Total Rows:</span>
                  <b>{rows.length}</b>
                </div>

                <div className="sop-kv">
                  <span>Sale Orders:</span>
                  <b>
                    {new Set(rows.map((r) => r.order_id)).size}
                  </b>
                </div>

                <div className="sop-kv">
                  <span>Total Quantity:</span>
                  <b>{sum(rows, "quantity")}</b>
                </div>

                <div className="sop-kv">
                  <span>Total Store Balance:</span>
                  <b>{sum(rows, "store_balance")}</b>
                </div>
              </div>
            </div>
          </div>

          <div className="sop-sec">SALE ORDER DETAIL</div>

          <table className="sop-t">
            <thead>
              <tr>
                <th>SO DATE</th>
                <th>CUSTOMER</th>
                <th>SO NO</th>
                <th>ITEM NAME</th>
                <th>DESCRIPTION</th>
                <th>UOM</th>
                <th className="r">SO QUANTITY</th>
                <th className="r">STORE BALANCE</th>
              </tr>
            </thead>

            <tbody>
              {groups.map(([date, list]) => (
                <DateGroup
                  key={date}
                  date={date}
                  list={list}
                  sum={sum}
                  print
                />
              ))}

              <tr className="gt">
                <td colSpan={6}>Report Total:</td>
                <td className="r">{sum(rows, "quantity")}</td>
                <td className="r">
                  {sum(rows, "store_balance")}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="sop-foot">
            {COMPANY} — Date Wise Sale Order Planning
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Multi Select ---------------- */

function MultiSelect({
  label,
  options,
  selected,
  onChange,
  searchable = true,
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
    String(o.label ?? "")
      .toLowerCase()
      .includes(q.trim().toLowerCase())
  );

  const toggle = (id) =>
    onChange(
      selected.some((x) => String(x) === String(id))
        ? selected.filter((x) => String(x) !== String(id))
        : [...selected, id]
    );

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
          <span className={selected.length ? "" : "text-slate-400"}>
            {selected.length
              ? `${selected.length} selected`
              : "Select..."}
          </span>

          <span className="text-xs text-slate-400">?</span>
        </button>

        {open && (
          <div className="absolute z-20 mt-1 w-full rounded-lg border border-[#d5dae3] bg-white shadow-lg">
            {searchable && (
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`Search ${label.toLowerCase()}...`}
                className="w-full rounded-t-lg border-b border-[#e3e7ee] px-3 py-2 text-sm text-slate-800 outline-none"
              />
            )}

            <div className="max-h-56 overflow-y-auto py-1">
              {shown.length === 0 && (
                <p className="px-3 py-2 text-sm text-slate-500">
                  No items found
                </p>
              )}

              {shown.map((o) => (
                <div
                  key={o.id}
                  onClick={() => toggle(o.id)}
                  className={`cursor-pointer px-3 py-2 text-sm ${
                    selected.some(
                      (x) => String(x) === String(o.id)
                    )
                      ? "bg-blue-50 font-medium text-blue-700"
                      : "text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {o.label}
                </div>
              ))}
            </div>

            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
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

export default function DateWiseSaleOrderPlanningPage() {
  const today = localIso(new Date());

  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);

  const [period, setPeriod] = useState({
    from: today,
    to: today,
  });

  const [sel, setSel] = useState({
    products: [],
    cats: [],
    locs: [],
  });

  const [applied, setApplied] = useState({
    products: [],
    cats: [],
    locs: [],
  });

  const [facets, setFacets] = useState({
    products: [],
    categories: [],
    locations: [],
  });

  const [rows, setRows] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingFacets, setLoadingFacets] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);

  // Load product, category and location options when the page opens.
  useEffect(() => {
    let active = true;

    const loadDropdownOptions = async () => {
      setLoadingFacets(true);

      try {
        const r = await fetchReport(today, today, {
          products: [],
          cats: [],
          locs: [],
        });

        if (!active) return;

        setFacets(r.facets);
      } catch (e) {
        if (!active) return;

        console.error(
          "DATE WISE SALE ORDER PLANNING FACETS ERROR:",
          e
        );

        setError(
          `Unable to load dropdown options: ${e.message}`
        );
      } finally {
        if (active) {
          setLoadingFacets(false);
        }
      }
    };

    loadDropdownOptions();

    return () => {
      active = false;
    };
  }, []);

  const run = async (s) => {
    if (!from || !to) {
      setError("From Date aur To Date zaroori hain.");
      return;
    }

    if (from > to) {
      setError("From Date, To Date se pehle honi chahiye.");
      return;
    }

    const filters = {
      products: [...(s.products || [])],
      cats: [...(s.cats || [])],
      locs: [...(s.locs || [])],
    };

    setError("");
    setLoading(true);

    try {
      const r = await fetchReport(from, to, filters);

      // Refresh dropdown options from the API response.
      setFacets(r.facets);

      setRows(r.rows);
      setApplied(filters);

      setPeriod({ from, to });
      setSearched(true);
    } catch (e) {
      console.error(
        "DATE WISE SALE ORDER PLANNING REPORT ERROR:",
        e
      );

      setError(`Report load nahi ho saki: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const openPrint = () => {
    if (!searched) {
      setError("Pehle SEARCH karein, phir print karein.");
      return;
    }

    setError("");
    setPreview(true);
  };

  const groups = useMemo(() => {
    const map = new Map();

    rows.forEach((r) => {
      const date = String(r.so_date || "").slice(0, 10);

      if (!map.has(date)) {
        map.set(date, []);
      }

      map.get(date).push(r);
    });

    return [...map.entries()];
  }, [rows]);

  const sum = (list, key) =>
    list.reduce((total, r) => total + num(r[key]), 0);

  const labelOf = (list, id) =>
    (
      list.find(
        (o) => String(o.id) === String(id)
      ) || {}
    ).label || id;

  const tags = [
    ...applied.products.map((id) => ({
      k: "Product",
      v: labelOf(facets.products, id),
      kind: "products",
      id,
    })),

    ...applied.cats.map((id) => ({
      k: "Category",
      v: labelOf(facets.categories, id),
      kind: "cats",
      id,
    })),

    ...applied.locs.map((id) => ({
      k: "Location",
      v: labelOf(facets.locations, id),
      kind: "locs",
      id,
    })),
  ];

  const removeTag = (t) => {
    const next = {
      ...applied,
      [t.kind]: applied[t.kind].filter(
        (x) => String(x) !== String(t.id)
      ),
    };

    setSel(next);
    run(next);
  };

  const downloadCsv = () => {
    const head = [
      "So Date",
      "Customer",
      "So No",
      "Item Name",
      "Description",
      "UOM",
      "So Quantity",
      "Store Balance",
    ];

    const keys = [
      "so_date",
      "customer",
      "order_number",
      "item",
      "item_description",
      "uom",
      "quantity",
      "store_balance",
    ];

    const lines = rows.map((r) =>
      keys
        .map((k) => {
          const value =
            k === "so_date" ? fmtDate(r[k]) : r[k] ?? "";

          return `"${String(value).replace(/"/g, '""')}"`;
        })
        .join(",")
    );

    const blob = new Blob(
      [[head.join(","), ...lines].join("\n")],
      {
        type: "text/csv;charset=utf-8;",
      }
    );

    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);

    a.href = url;
    a.download = `date-wise-sale-order-planning-${from}-to-${to}.csv`;
    a.click();

    URL.revokeObjectURL(url);
  };

  const dateCls =
    "h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800";

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Date Wise Sale Order Planning
        </h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              From Date *
            </label>

            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={dateCls}
            />
          </div>

          <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              To Date *
            </label>

            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={dateCls}
            />
          </div>

          <MultiSelect
            label="Products"
            options={facets.products}
            selected={sel.products}
            onChange={(v) =>
              setSel((prev) => ({ ...prev, products: v }))
            }
          />

          <MultiSelect
            label="Item Category"
            options={facets.categories}
            selected={sel.cats}
            onChange={(v) =>
              setSel((prev) => ({ ...prev, cats: v }))
            }
          />

          <MultiSelect
            label="Location"
            options={facets.locations}
            selected={sel.locs}
            onChange={(v) =>
              setSel((prev) => ({ ...prev, locs: v }))
            }
            searchable={facets.locations.length > 8}
          />

          <button
            type="button"
            onClick={() => run(sel)}
            disabled={loading}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
          >
            {loading ? "LOADING..." : "SEARCH"}
          </button>

          <button
            type="button"
            onClick={openPrint}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50"
          >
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
              {tags.map((t) => (
                <span
                  key={t.kind + t.id}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700"
                >
                  {t.k}: {t.v}

                  <button
                    type="button"
                    onClick={() => removeTag(t)}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    ×
                  </button>
                </span>
              ))}

              <span className="ml-auto text-sm text-slate-600">
                Total Row Count {rows.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[1000px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    {[
                      "So Date",
                      "Customer",
                      "So No",
                      "Item Name",
                      "Description",
                      "UOM",
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-3 py-2.5 font-semibold"
                      >
                        {h}
                      </th>
                    ))}

                    <th className="px-3 py-2.5 text-right font-semibold">
                      So Quantity
                    </th>

                    <th className="px-3 py-2.5 text-right font-semibold">
                      Store Balance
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
                        No sales order in this range
                      </td>
                    </tr>
                  )}

                  {groups.map(([date, list]) => (
                    <DateGroup
                      key={date}
                      date={date}
                      list={list}
                      sum={sum}
                    />
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td colSpan={6} className="px-3 py-2.5">
                        Report Total:
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        {sum(rows, "quantity")}
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        {sum(rows, "store_balance")}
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
        </span>
        . All Rights Reserved.
      </div>

      {preview && (
        <PrintSheet
          rows={rows}
          groups={groups}
          sum={sum}
          period={period}
          applied={applied}
          facets={facets}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}

/* ---------------- Date Group ---------------- */

function DateGroup({
  date,
  list,
  sum,
  print = false,
}) {
  return (
    <>
      {list.map((r, i) => (
        <tr
          key={`${r.order_id}-${r.product_id}-${i}`}
          className={
            print
              ? ""
              : "border-t border-[#e3e7ee] text-slate-900"
          }
        >
          <td className={print ? "" : "px-3 py-2"}>
            {fmtDate(r.so_date)}
          </td>

          <td className={print ? "" : "px-3 py-2"}>
            {r.customer || ""}
          </td>

          <td
            className={
              print
                ? "text-blue-600"
                : "px-3 py-2 text-blue-600"
            }
          >
            {r.order_number || ""}
          </td>

          <td className={print ? "" : "px-3 py-2"}>
            {r.item || ""}
          </td>

          <td className={print ? "" : "px-3 py-2"}>
            {r.item_description || ""}
          </td>

          <td className={print ? "" : "px-3 py-2"}>
            {r.uom || ""}
          </td>

          <td
            className={
              print ? "r" : "px-3 py-2 text-right"
            }
          >
            {r.quantity}
          </td>

          <td
            className={
              print ? "r" : "px-3 py-2 text-right"
            }
          >
            {r.store_balance}
          </td>
        </tr>
      ))}

      <tr
        className={
          print
            ? "ct"
            : "border-t border-[#e3e7ee] bg-[#f8f9fc] font-semibold text-slate-900"
        }
      >
        <td
          colSpan={6}
          className={print ? "" : "px-3 py-2"}
        >
          {fmtDate(date)} Total:
        </td>

        <td
          className={
            print ? "r" : "px-3 py-2 text-right"
          }
        >
          {sum(list, "quantity")}
        </td>

        <td
          className={
            print ? "r" : "px-3 py-2 text-right"
          }
        >
          {sum(list, "store_balance")}
        </td>
      </tr>
    </>
  );
}
