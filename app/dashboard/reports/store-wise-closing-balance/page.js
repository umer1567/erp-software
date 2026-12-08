
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ReportPrintPreview from "@/components/ReportPrintPreview";
import {
  AlertTriangle,
  Boxes,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Layers3,
  LockKeyhole,
  Package,
  Printer,
  RefreshCw,
  Search,
  Warehouse,
  X,
} from "lucide-react";

// Reuses the Stock Report permission, same as Items Closing, Stock Movement
// and Inventory Profit Margin.
const PERMISSION_KEY = "stock_report";

const qtyFormat = new Intl.NumberFormat("en-PK", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const round3 = (v) => Math.round(toNum(v) * 1000) / 1000;
const fmtQty = (v) => qtyFormat.format(round3(v));

function pad(n) {
  return String(n).padStart(2, "0");
}
// Local calendar date as plain YYYY-MM-DD text (no toISOString, no day shift).
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Dates stay plain YYYY-MM-DD text. Never converted with new Date().
function displayDate(iso) {
  if (!iso) return "-";
  const [y, m, d] = String(iso).split("-");
  return `${d}-${MONTHS[Number(m) - 1] || m}-${y}`;
}

function normalizePermission(data) {
  const p =
    data?.permission ||
    data?.permissions?.find((i) => i.permission_key === PERMISSION_KEY) ||
    null;
  return { can_view: p?.can_view === true || p?.can_view === "true" };
}



const fieldClass =
  "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white";

const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60";

const whiteBtn =
  "inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-emerald-800 shadow-lg transition hover:bg-emerald-50";

function KpiCard({ label, value, hint, icon: Icon, tone }) {
  const tones = {
    green: ["border-t-emerald-500", "bg-emerald-50 text-emerald-600"],
    blue: ["border-t-blue-500", "bg-blue-50 text-blue-600"],
    orange: ["border-t-orange-400", "bg-orange-50 text-orange-500"],
    teal: ["border-t-cyan-500", "bg-cyan-50 text-cyan-600"],
  };
  const [border, iconBox] = tones[tone];

  return (
    <div
      className={`rounded-2xl border border-gray-200 border-t-4 ${border} bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
          <p className="mt-3 break-words text-2xl font-bold tabular-nums text-gray-900 dark:text-white">
            {value}
          </p>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{hint}</p>
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBox}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export default function StoreWiseClosingBalanceReportPage() {
  const [canView, setCanView] = useState(false);
  const [permissionLoading, setPermissionLoading] = useState(true);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
 

  const [asOnInput, setAsOnInput] = useState(todayISO());
  const [appliedAsOn, setAppliedAsOn] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [itemFilter, setItemFilter] = useState("all");
  const [location, setLocation] = useState("all");
  const [hideZero, setHideZero] = useState(true);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [previewSpec, setPreviewSpec] = useState(null);


  const loadReport = useCallback(async (date, { silent = false } = {}) => {
    setError("");
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const qs = date ? `?asOn=${encodeURIComponent(date)}` : "";
      const res = await fetch(`/api/reports/store-wise-closing-balance${qs}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });

      if (!(res.headers.get("content-type") || "").includes("application/json")) {
        throw new Error("The server returned an invalid response.");
      }

      const json = await res.json();
      if (!res.ok || json.success === false) {
        throw new Error(json.message || json.error || "Unable to load the report.");
      }

      setData(json);
      setAppliedAsOn(json.as_on);
      setPage(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Check permission first, then load the report.
  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const res = await fetch(
          `/api/permissions/current?permissionKey=${encodeURIComponent(PERMISSION_KEY)}`,
          { cache: "no-store", headers: { Accept: "application/json" } },
        );
        const json = await res.json();
        if (!res.ok || json.success === false) {
          throw new Error(json.message || "Unable to verify permissions.");
        }

        const allowed = normalizePermission(json).can_view;
        if (cancelled) return;

        setCanView(allowed);
        setPermissionLoading(false);

        if (allowed) await loadReport(todayISO());
        else setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to verify permissions.");
          setPermissionLoading(false);
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [loadReport]);

  const allStores = useMemo(() => data?.stores || [], [data]);

  // Long rows (item, store, qty) -> one object per item with a cells map.
  const pivotRows = useMemo(() => {
    const cellsByProduct = new Map();
    for (const b of data?.balances || []) {
      const key = String(b.product_id);
      if (!cellsByProduct.has(key)) cellsByProduct.set(key, {});
      cellsByProduct.get(key)[b.location] = toNum(b.qty);
    }
    return (data?.items || []).map((it) => ({
      key: String(it.product_id),
      sku: it.sku || "",
      product_name: it.product_name || "",
      category: it.category || "",
      cells: cellsByProduct.get(String(it.product_id)) || {},
    }));
  }, [data]);

  // Store columns shown. A store filter keeps only that one column.
  const visibleStores = useMemo(
    () => (location === "all" ? allStores : allStores.filter((s) => s === location)),
    [allStores, location],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const out = [];

    for (const r of pivotRows) {
      if (category !== "all" && r.category !== category) continue;
      if (itemFilter !== "all" && r.key !== itemFilter) continue;

      // Zero row = no non-zero balance in any shown store.
      // (+5 in one store and -5 in another is NOT a zero row.)
      let hasBalance = false;
      let total = 0;
      for (const s of visibleStores) {
        const v = r.cells[s];
        if (v !== undefined && v !== 0) {
          hasBalance = true;
          total += v;
        }
      }
      if (hideZero && !hasBalance) continue;

      if (q) {
        const hit = [r.sku, r.product_name, r.category].some((v) =>
          String(v ?? "").toLowerCase().includes(q),
        );
        if (!hit) continue;
      }

      out.push({ ...r, total: round3(total) });
    }
    return out;
  }, [pivotRows, visibleStores, search, category, itemFilter, hideZero]);

  const totals = useMemo(() => {
    const perStore = {};
    let grand = 0;
    let negative = 0;
    for (const s of visibleStores) perStore[s] = 0;
    for (const r of filtered) {
      for (const s of visibleStores) {
        const v = r.cells[s];
        if (v === undefined) continue;
        perStore[s] += v;
        if (v < 0) negative += 1;
      }
      grand += r.total;
    }
    for (const s of visibleStores) perStore[s] = round3(perStore[s]);
    return { perStore, grand: round3(grand), negative };
  }, [filtered, visibleStores]);

  const options = useMemo(() => {
    const cats = [...new Set(pivotRows.map((r) => r.category).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b),
    );
    const items = pivotRows.map((r) => ({
      value: r.key,
      label: `${r.sku || "-"} - ${r.product_name || ""}`.trim(),
    }));
    return { cats, items };
  }, [pivotRows]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageRows = filtered.slice(startIndex, startIndex + pageSize);

  const hasFilters =
    search || category !== "all" || itemFilter !== "all" || location !== "all" || !hideZero;

  function clearFilters() {
    setSearch("");
    setCategory("all");
    setItemFilter("all");
    setLocation("all");
    setHideZero(true);
    setPage(1);
  }

  function applyDate() {
    loadReport(asOnInput || todayISO());
  }

  function pick(setter) {
    return (value) => {
      setter(value);
      setPage(1);
    };
  }

  function openPreview() {
  if (filtered.length === 0) {
    setError("There are no rows to print with the current filters.");
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  setError("");

  const n = visibleStores.length;
  const itemLabel =
    itemFilter === "all" ? "All" : options.items.find((o) => o.value === itemFilter)?.label || "";

  setPreviewSpec({
    fileName: `store-wise-closing-balance-${appliedAsOn}.pdf`,
    title: "Store Wise Closing Balance",
    badge: "STORE BALANCE REPORT",
    detailLabel: "CLOSING BALANCE BY STORE",
    fontSize: n <= 8 ? 7 : n <= 12 ? 6.5 : n <= 16 ? 6 : 5,
    periodRows: [
      ["As on date:", displayDate(appliedAsOn)],
      ["Item Category:", category === "all" ? "All" : category],
      ["Item:", itemLabel],
      ["Store:", location === "all" ? "All" : location],
      ["Hide zero rows:", hideZero ? "Yes" : "No"],
      ...(search.trim() ? [["Search:", search.trim()]] : []),
    ],
    summaryRows: [
      ["Item Rows:", fmtQty(filtered.length)],
      ["Stores:", fmtQty(n)],
      ["Total Quantity:", fmtQty(totals.grand)],
      ["Negative Cells:", fmtQty(totals.negative)],
    ],
    columns: [
      { header: "Name", width: 30 },
      { header: "Item Description", width: 55 },
      { header: "Total Qty", align: "right", width: 24 },
      ...visibleStores.map((s) => ({ header: s, align: "right" })),
    ],
    rows: [
      ...filtered.map((r) => ({
        type: "row",
        cells: [
          r.sku || "-",
          r.product_name || "-",
          fmtQty(r.total),
          ...visibleStores.map((s) => (r.cells[s] === undefined ? "" : fmtQty(r.cells[s]))),
        ],
        tones: [
          null,
          null,
          r.total < 0 ? "neg" : null,
          ...visibleStores.map((s) => (r.cells[s] !== undefined && r.cells[s] < 0 ? "neg" : null)),
        ],
      })),
      {
        type: "total",
        label: "Total",
        span: 2,
        cells: [fmtQty(totals.grand), ...visibleStores.map((s) => fmtQty(totals.perStore[s]))],
      },
    ],
  });
}

  async function downloadXLS() {
    if (filtered.length === 0) {
      setError("There are no rows to download with the current filters.");
      return;
    }

    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Store Wise Closing Balance");

      const info = [
        `As on ${displayDate(appliedAsOn)}`,
        category !== "all" ? `Category: ${category}` : "",
        itemFilter !== "all"
          ? `Item: ${options.items.find((o) => o.value === itemFilter)?.label || ""}`
          : "",
        location !== "all" ? `Store: ${location}` : "",
      ]
        .filter(Boolean)
        .join(" | ");

      ws.addRow(["Store Wise Closing Balance Report"]);
      ws.getRow(1).font = { bold: true, size: 13 };
      ws.addRow([info]);
      ws.addRow([]);

      const headRow = ws.addRow(["Name", "Item Description", "Total Quantity", ...visibleStores]);
      headRow.font = { bold: true };
      headRow.eachCell((c) => {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6F4EE" } };
        c.border = { bottom: { style: "thin" } };
      });

      for (const r of filtered) {
        ws.addRow([
          r.sku,
          r.product_name,
          r.total,
          ...visibleStores.map((s) => (r.cells[s] === undefined ? null : r.cells[s])),
        ]);
      }

      const totalRow = ws.addRow([
        "Total",
        "",
        totals.grand,
        ...visibleStores.map((s) => totals.perStore[s]),
      ]);
      totalRow.font = { bold: true };

      const qtyCols = visibleStores.length + 3;
      for (let c = 3; c <= qtyCols; c++) {
        ws.getColumn(c).numFmt = "#,##0.###";
        ws.getColumn(c).alignment = { horizontal: "right" };
      }
      ws.getColumn(1).width = 18;
      ws.getColumn(2).width = 34;
      ws.getColumn(3).width = 16;
      for (let c = 4; c <= qtyCols; c++) ws.getColumn(c).width = 18;
      ws.views = [{ state: "frozen", ySplit: 4 }];

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `store-wise-closing-balance-${appliedAsOn}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? `Excel download failed: ${err.message}` : "Excel download failed.");
    }
  }

  if (permissionLoading || (loading && !data)) {
    return (
      <div className="space-y-6">
        <div className="h-56 animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />
          ))}
        </div>
        <div className="h-96 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-4">
        <div className="max-w-md rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-xl dark:border-gray-800 dark:bg-gray-900">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-950/40">
            <LockKeyhole className="h-8 w-8 text-red-600" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-gray-900 dark:text-white">Access Denied</h1>
          <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-400">
            {error ||
              "You do not have permission to view this report. Ask your administrator to enable View for Stock Report."}
          </p>
        </div>
      </div>
    );
  }

  const cell = "px-4 py-3.5";
  const num = `${cell} text-right tabular-nums`;


  return (
    <div className="w-full min-w-0 space-y-6 text-gray-900 dark:text-gray-100">
      {/* Banner */}
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-sky-900 p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full border-[40px] border-white/5" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold tracking-widest">
              <Boxes className="h-3.5 w-3.5" />
              INVENTORY ANALYTICS
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Store Wise Closing Balance
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50/90 sm:text-base">
              See how much of each item was in every store at the end of a chosen day. One row per
              item, one column per store. Quantities come from the inventory ledger.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => loadReport(appliedAsOn || todayISO(), { silent: true })}
              disabled={refreshing}
              className={ghostBtn}
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <button type="button" onClick={downloadXLS} className={whiteBtn}>
              <Download className="h-4 w-4" />
              Download XLS
            </button>
            <button type="button" onClick={openPreview} className={whiteBtn}>
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        </div>

        <dl className="relative mt-8 grid grid-cols-2 gap-5 border-t border-white/15 pt-5 sm:grid-cols-4">
          {[
            ["Total records", fmtQty(filtered.length)],
            ["Items", fmtQty(filtered.length)],
            ["Stores", fmtQty(visibleStores.length)],
            ["As on date", displayDate(appliedAsOn)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-emerald-100/80">{label}</dt>
              <dd className="mt-1 text-2xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      </header>
  {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>{error}</p>
          </div>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {data && data.orphan_products > 0 && (
        <div
          role="status"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
        >
          {data.orphan_products} ledger item(s) no longer exist in the products list and are not shown.
        </div>
      )}

      {visibleStores.length > 16 && (
        <div
          role="status"
          className="rounded-2xl border border-gray-200 bg-white p-4 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300"
        >
          There are {visibleStores.length} store columns. They will be very small when printed on one
          page width. Pick one store, or use Download XLS for a readable copy.
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total quantity"
          value={fmtQty(totals.grand)}
          hint="Sum of the store columns for matching rows"
          icon={Package}
          tone="green"
        />
        <KpiCard
          label="Items"
          value={fmtQty(filtered.length)}
          hint="Item rows matching your filters"
          icon={Layers3}
          tone="blue"
        />
        <KpiCard
          label="Stores"
          value={fmtQty(visibleStores.length)}
          hint="Store columns shown"
          icon={Warehouse}
          tone="teal"
        />
        <KpiCard
          label="Negative stock rows"
          value={fmtQty(totals.negative)}
          hint="Item and store cells below zero"
          icon={AlertTriangle}
          tone="orange"
        />
      </div>

      {/* Filters + table */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-bold">Closing balance by store</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Choose a date, press Submit, then narrow the list by item, category or store. A blank cell
              means no balance in that store.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="date"
                value={asOnInput}
                onChange={(e) => setAsOnInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyDate()}
                aria-label="As on date"
                title="As on date"
                className={`${fieldClass} pl-9`}
              />
            </div>
            <button
              type="button"
              onClick={applyDate}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              <Search className="h-4 w-4" />
              Submit
            </button>
            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasFilters}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
            >
              <X className="h-4 w-4" />
              Clear
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <select
              value={itemFilter}
              onChange={(e) => pick(setItemFilter)(e.target.value)}
              aria-label="Item"
              className={fieldClass}
            >
              <option value="all">All items</option>
              {options.items.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <select
              value={category}
              onChange={(e) => pick(setCategory)(e.target.value)}
              aria-label="Item category"
              className={fieldClass}
            >
              <option value="all">All categories</option>
              {options.cats.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="relative">
              <Warehouse className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <select
                value={location}
                onChange={(e) => pick(setLocation)(e.target.value)}
                aria-label="Location"
                className={`${fieldClass} pl-9`}
              >
                <option value="all">All locations</option>
                {allStores.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search item code, description..."
                aria-label="Search items"
                className={`${fieldClass} pl-9`}
              />
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
            <input
              type="checkbox"
              checked={hideZero}
              onChange={(e) => {
                setHideZero(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 accent-emerald-700"
            />
            Hide zero rows (items with no balance in any shown store)
          </label>
        </div>

        <div className="overflow-x-auto">
          <table
            className="w-full border-collapse text-left text-sm"
            style={{ minWidth: 520 + visibleStores.length * 130 }}
          >
            <thead>
              <tr className="border-y border-gray-200 bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:bg-gray-800/70 dark:text-gray-300">
                <th className="px-4 py-3.5">Name</th>
                <th className="px-4 py-3.5">Item Description</th>
                <th className="px-4 py-3.5 text-right">Total Quantity</th>
                {visibleStores.map((s) => (
                  <th key={s} className="px-4 py-3.5 text-right">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr
                  key={r.key}
                  className="border-b border-gray-100 transition-colors hover:bg-emerald-50/50 dark:border-gray-800 dark:hover:bg-gray-800/50"
                >
                  <td className={`${cell} font-semibold text-sky-700 dark:text-sky-300`}>{r.sku || "-"}</td>
                  <td className={cell}>{r.product_name || "-"}</td>
                  <td
                    className={`${num} font-semibold ${r.total < 0 ? "text-red-600 dark:text-red-400" : ""}`}
                  >
                    {fmtQty(r.total)}
                  </td>
                  {visibleStores.map((s) => {
                    const v = r.cells[s];
                    return (
                      <td
                        key={s}
                        className={`${num} ${v !== undefined && v < 0 ? "text-red-600 dark:text-red-400" : ""}`}
                      >
                        {v === undefined ? "" : fmtQty(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {pageRows.length === 0 && (
                <tr>
                  <td
                    colSpan={3 + visibleStores.length}
                    className="px-6 py-16 text-center text-gray-500 dark:text-gray-400"
                  >
                    {pivotRows.length === 0
                      ? "No items were found."
                      : (data?.balances || []).length === 0
                        ? `No stock movements were recorded on or before ${displayDate(appliedAsOn)}.`
                        : "No rows match your filters. Clear the filters or change the date."}
                  </td>
                </tr>
              )}

              {filtered.length > 0 && (
                <tr className="bg-emerald-50/60 font-bold dark:bg-emerald-950/20">
                  <td className={cell} colSpan={2}>
                    Total (all {fmtQty(filtered.length)} rows)
                  </td>
                  <td className={num}>{fmtQty(totals.grand)}</td>
                  {visibleStores.map((s) => (
                    <td key={s} className={num}>
                      {fmtQty(totals.perStore[s])}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 text-sm dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-sky-700 dark:text-sky-300">
            <button type="button" onClick={downloadXLS} className="hover:underline">
              Download XLS
            </button>
            <span className="text-gray-300">|</span>
            <button type="button" onClick={openPreview} className="hover:underline">
              Print
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-gray-600 dark:text-gray-300">
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              aria-label="Rows per page"
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800"
            >
              {[25, 50, 100, 200].map((n) => (
                <option key={n} value={n}>
                  {filtered.length === 0
                    ? "row(s) 0 of 0"
                    : `row(s) ${startIndex + 1} - ${Math.min(startIndex + n, filtered.length)} of ${filtered.length} (${n}/page)`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-gray-700"
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </button>
            <span className="text-xs">
              Page {safePage} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage >= totalPages}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-gray-700"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {previewSpec && (
        <ReportPrintPreview spec={previewSpec} onClose={() => setPreviewSpec(null)} />
      )}
    </div>
  );
}
