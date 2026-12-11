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
  Wallet,
  Warehouse,
  X,
} from "lucide-react";

// Reuses the Stock Report permission, same as Items Closing.
const PERMISSION_KEY = "stock_report";

const qtyFormat = new Intl.NumberFormat("en-PK", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});
const amtFormat = new Intl.NumberFormat("en-PK", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const toNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const fmtQty = (v) => qtyFormat.format(toNum(v));
const fmtAmt = (v) => amtFormat.format(toNum(v));

function pad(n) {
  return String(n).padStart(2, "0");
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function firstOfMonthISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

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

// A row with no opening balance and no movement in the period.
function isZeroRow(r) {
  return [
    r.opening_qty,
    r.opening_amt,
    r.receive_qty,
    r.receive_amt,
    r.issue_qty,
    r.issue_amt,
  ].every((v) => Math.abs(v) < 0.0005);
}

const fieldClass =
  "w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white";

const ghostBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60";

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
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {hint}
          </p>
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBox}`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function FilterSelect({ value, onChange, label, allLabel, options }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={fieldClass}
    >
      <option value="all">{allLabel}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

export default function StockMovementReportPage() {
  const [canView, setCanView] = useState(false);
  const [permissionLoading, setPermissionLoading] = useState(true);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [fromInput, setFromInput] = useState(firstOfMonthISO());
  const [toInput, setToInput] = useState(todayISO());
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [location, setLocation] = useState("all");
  const [brand, setBrand] = useState("all");
  const [model, setModel] = useState("all");
  const [color, setColor] = useState("all");
  const [hideZero, setHideZero] = useState(true);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [previewSpec, setPreviewSpec] = useState(null);

  const loadReport = useCallback(
    async (from, to, { silent = false } = {}) => {
      setError("");
      if (silent) setRefreshing(true);
      else setLoading(true);

      try {
        const qs = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
        const res = await fetch(`/api/reports/stock-movement${qs}`, {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });

        if (
          !(res.headers.get("content-type") || "").includes("application/json")
        ) {
          throw new Error("The server returned an invalid response.");
        }

        const json = await res.json();
        if (!res.ok || json.success === false) {
          throw new Error(
            json.message || json.error || "Unable to load the report.",
          );
        }

        setData(json);
        setAppliedFrom(json.from);
        setAppliedTo(json.to);
        setPage(1);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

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

        if (allowed) await loadReport(firstOfMonthISO(), todayISO());
        else setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to verify permissions.",
          );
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

  const rows = useMemo(
    () =>
      (data?.rows || []).map((r) => ({
        ...r,
        opening_qty: toNum(r.opening_qty),
        opening_amt: toNum(r.opening_amt),
        receive_qty: toNum(r.receive_qty),
        receive_amt: toNum(r.receive_amt),
        issue_qty: toNum(r.issue_qty),
        issue_amt: toNum(r.issue_amt),
        closing_qty: toNum(r.closing_qty),
        closing_amt: toNum(r.closing_amt),
        inventory_amt: toNum(r.inventory_amt),
      })),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return rows.filter((r) => {
      if (category !== "all" && r.category !== category) return false;
      if (location !== "all" && r.location !== location) return false;
      if (brand !== "all" && r.brand_name !== brand) return false;
      if (model !== "all" && r.model !== model) return false;
      if (color !== "all" && r.item_color !== color) return false;
      if (hideZero && isZeroRow(r)) return false;
      if (!q) return true;

      return [
        r.sku,
        r.product_name,
        r.location,
        r.category,
        r.brand_name,
        r.model,
        r.item_color,
        r.uom,
      ].some((v) =>
        String(v ?? "")
          .toLowerCase()
          .includes(q),
      );
    });
  }, [rows, search, category, location, brand, model, color, hideZero]);

  const totals = useMemo(() => {
    const sum = (key) => filtered.reduce((s, r) => s + r[key], 0);
    return {
      opening_qty: sum("opening_qty"),
      opening_amt: sum("opening_amt"),
      receive_qty: sum("receive_qty"),
      receive_amt: sum("receive_amt"),
      issue_qty: sum("issue_qty"),
      issue_amt: sum("issue_amt"),
      closing_qty: sum("closing_qty"),
      closing_amt: sum("closing_amt"),
      inventory_amt: sum("inventory_amt"),
      items: new Set(filtered.map((r) => r.product_id)).size,
      locations: new Set(filtered.map((r) => r.location)).size,
    };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageRows = filtered.slice(startIndex, startIndex + pageSize);

  const hasFilters =
    search ||
    category !== "all" ||
    location !== "all" ||
    brand !== "all" ||
    model !== "all" ||
    color !== "all" ||
    !hideZero;

  function clearFilters() {
    setSearch("");
    setCategory("all");
    setLocation("all");
    setBrand("all");
    setModel("all");
    setColor("all");
    setHideZero(true);
    setPage(1);
  }

  function applyDates() {
    const from = fromInput || firstOfMonthISO();
    const to = toInput || todayISO();
    if (from > to) {
      setError("From Date cannot be after To Date.");
      return;
    }
    loadReport(from, to);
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

  setPreviewSpec({
    fileName: `stock-movement-${appliedFrom}-to-${appliedTo}.pdf`,
    title: "Stock Movement",
    badge: "STOCK MOVEMENT REPORT",
    detailLabel: "STOCK MOVEMENT DETAIL",
    fontSize: 6.5,
    periodRows: [
      ["Date Range:", `${displayDate(appliedFrom)} - ${displayDate(appliedTo)}`],
      ["Item Category:", category === "all" ? "All" : category],
      ["Location:", location === "all" ? "All" : location],
      ["Hide zero rows:", hideZero ? "Yes" : "No"],
      ...(brand !== "all" ? [["Brand:", brand]] : []),
      ...(model !== "all" ? [["Model:", model]] : []),
      ...(color !== "all" ? [["Color:", color]] : []),
      ...(search.trim() ? [["Search:", search.trim()]] : []),
    ],
    summaryRows: [
      ["Total Rows:", fmtQty(filtered.length)],
      ["Items:", fmtQty(totals.items)],
      ["Locations:", fmtQty(totals.locations)],
      ["Opening Value:", fmtAmt(totals.opening_amt)],
      ["Received Value:", fmtAmt(totals.receive_amt)],
      ["Issued Value:", fmtAmt(totals.issue_amt)],
      ["Closing Value:", fmtAmt(totals.closing_amt)],
    ],
    columns: [
      { header: "Seq No", width: 12 },
      { header: "Location", width: 24 },
      { header: "Name", width: 24 },
      { header: "Item Description" },
      { header: "Uom", width: 12 },
      { header: "Opening Qty", align: "right" },
      { header: "Opening Amt", align: "right" },
      { header: "Receive Qty", align: "right" },
      { header: "Receive Amt", align: "right" },
      { header: "Issue Qty", align: "right" },
      { header: "Issue Amt", align: "right" },
      { header: "Closing Qty", align: "right" },
      { header: "Closing Amt", align: "right" },
      { header: "Inventory Amt", align: "right" },
    ],
    rows: [
      ...filtered.map((r, i) => ({
        type: "row",
        cells: [
          i + 1,
          r.location,
          r.sku || "-",
          r.product_name || "-",
          r.uom || "-",
          fmtQty(r.opening_qty),
          fmtAmt(r.opening_amt),
          fmtQty(r.receive_qty),
          fmtAmt(r.receive_amt),
          fmtQty(r.issue_qty),
          fmtAmt(r.issue_amt),
          fmtQty(r.closing_qty),
          fmtAmt(r.closing_amt),
          fmtAmt(r.inventory_amt),
        ],
        tones: [
          null, null, null, null, null,
          r.opening_qty < 0 ? "neg" : null,
          null, null, null, null, null,
          r.closing_qty < 0 ? "neg" : null,
        ],
      })),
      {
        type: "total",
        label: "Total",
        span: 5,
        cells: [
          fmtQty(totals.opening_qty),
          fmtAmt(totals.opening_amt),
          fmtQty(totals.receive_qty),
          fmtAmt(totals.receive_amt),
          fmtQty(totals.issue_qty),
          fmtAmt(totals.issue_amt),
          fmtQty(totals.closing_qty),
          fmtAmt(totals.closing_amt),
          fmtAmt(totals.inventory_amt),
        ],
      },
    ],
  });
}

  function downloadCSV() {
    if (filtered.length === 0) {
      setError("There are no rows to download with the current filters.");
      return;
    }

    const esc = (value) => {
      let text = String(value ?? "");
      if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g, '""')}"`;
    };

    const header = [
      "Seq No",
      "Location",
      "Name",
      "Item Description",
      "Category",
      "Brand",
      "Model",
      "Color",
      "Uom",
      "Opening Qty",
      "Opening Amount",
      "Receive Qty",
      "Receive Amount",
      "Issue Qty",
      "Issue Amount",
      "Closing Qty",
      "Closing Amount",
      "Inventory Amount",
    ];

    const lines = filtered.map((r, i) =>
      [
        i + 1,
        r.location,
        r.sku,
        r.product_name,
        r.category,
        r.brand_name,
        r.model,
        r.item_color,
        r.uom,
        r.opening_qty,
        r.opening_amt,
        r.receive_qty,
        r.receive_amt,
        r.issue_qty,
        r.issue_amt,
        r.closing_qty,
        r.closing_amt,
        r.inventory_amt,
      ]
        .map(esc)
        .join(","),
    );

    const csv = [header.map(esc).join(","), ...lines].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `stock-movement-${appliedFrom}-to-${appliedTo}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (permissionLoading || (loading && !data)) {
    return (
      <div className="space-y-6">
        <div className="h-56 animate-pulse rounded-3xl bg-gray-200 dark:bg-gray-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800"
            />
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
          <h1 className="mt-5 text-2xl font-bold text-gray-900 dark:text-white">
            Access Denied
          </h1>
          <p className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-400">
            {error ||
              "You do not have permission to view this report. Ask your administrator to enable View for Stock Report."}
          </p>
        </div>
      </div>
    );
  }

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
              Stock Movement
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50/90 sm:text-base">
              See what happened to each item in each location between two
              dates: what it started with, what came in, what went out and what
              was left. Figures come from the inventory ledger.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                loadReport(
                  appliedFrom || firstOfMonthISO(),
                  appliedTo || todayISO(),
                  { silent: true },
                )
              }
              disabled={refreshing}
              className={ghostBtn}
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={downloadCSV}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-emerald-800 shadow-lg transition hover:bg-emerald-50"
            >
              <Download className="h-4 w-4" />
              Download CSV
            </button>
            <button
              type="button"
              onClick={openPreview}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-emerald-800 shadow-lg transition hover:bg-emerald-50"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
          </div>
        </div>

        <dl className="relative mt-8 grid grid-cols-2 gap-5 border-t border-white/15 pt-5 sm:grid-cols-4">
          {[
            ["Total records", fmtQty(filtered.length)],
            ["Items", fmtQty(totals.items)],
            ["Locations", fmtQty(totals.locations)],
            [
              "Period",
              `${displayDate(appliedFrom)} to ${displayDate(appliedTo)}`,
            ],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-emerald-100/80">{label}</dt>
              <dd
                className={`mt-1 font-bold ${label === "Period" ? "text-lg" : "text-2xl"}`}
              >
                {value}
              </dd>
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
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Opening value"
          value={fmtAmt(totals.opening_amt)}
          hint={`Stock value before ${displayDate(appliedFrom)}`}
          icon={Wallet}
          tone="green"
        />
        <KpiCard
          label="Received in period"
          value={fmtAmt(totals.receive_amt)}
          hint={`${fmtQty(totals.receive_qty)} quantity came in`}
          icon={Package}
          tone="blue"
        />
        <KpiCard
          label="Issued in period"
          value={fmtAmt(totals.issue_amt)}
          hint={`${fmtQty(totals.issue_qty)} quantity went out`}
          icon={Boxes}
          tone="orange"
        />
        <KpiCard
          label="Closing value"
          value={fmtAmt(totals.closing_amt)}
          hint="Opening + received - issued"
          icon={Layers3}
          tone="teal"
        />
      </div>

      {/* Filters + table */}
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-bold">Stock movement details</h2>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Choose From and To dates, press Submit, then narrow the list by
              category, location, brand or item. Both dates are included.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[auto_1fr_1fr_1.4fr_auto]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="date"
                  value={fromInput}
                  onChange={(e) => setFromInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && applyDates()}
                  aria-label="From date"
                  title="From date"
                  className={`${fieldClass} pl-9`}
                />
              </div>
              <span className="text-sm text-gray-500">to</span>
              <div className="relative">
                <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="date"
                  value={toInput}
                  onChange={(e) => setToInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && applyDates()}
                  aria-label="To date"
                  title="To date"
                  className={`${fieldClass} pl-9`}
                />
              </div>
              <button
                type="button"
                onClick={applyDates}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                <Search className="h-4 w-4" />
                Submit
              </button>
            </div>

            <FilterSelect
              value={category}
              onChange={pick(setCategory)}
              label="Item category"
              allLabel="All categories"
              options={data?.categories || []}
            />

            <div className="relative">
              <Warehouse className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <select
                value={location}
                onChange={(e) => pick(setLocation)(e.target.value)}
                aria-label="Location"
                className={`${fieldClass} pl-9`}
              >
                <option value="all">All locations</option>
                {(data?.locations || []).map((l) => (
                  <option key={l} value={l}>
                    {l}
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
                placeholder="Search item code, description, location..."
                aria-label="Search items"
                className={`${fieldClass} pl-9`}
              />
            </div>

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

        

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-gray-600 dark:text-gray-300">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={hideZero}
                onChange={(e) => {
                  setHideZero(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-emerald-700"
              />
              Hide zero rows (no opening balance and no movement)
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1500px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-t border-gray-200 bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:bg-gray-800/70 dark:text-gray-300">
                <th colSpan={5} className="px-4 pt-3" />
                <th colSpan={2} className="px-4 pt-3 text-center">
                  Opening
                </th>
                <th colSpan={2} className="px-4 pt-3 text-center">
                  Receive
                </th>
                <th colSpan={2} className="px-4 pt-3 text-center">
                  Issue
                </th>
                <th colSpan={2} className="px-4 pt-3 text-center">
                  Closing
                </th>
                <th className="px-4 pt-3" />
              </tr>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-bold uppercase tracking-wider text-gray-500 dark:border-gray-800 dark:bg-gray-800/70 dark:text-gray-300">
                <th className="px-4 py-3">Seq No</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Item Description</th>
                <th className="px-4 py-3">Uom</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Qty</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Inventory Amount</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r, i) => (
                <tr
                  key={`${r.product_id}-${r.location}`}
                  className="border-b border-gray-100 transition-colors hover:bg-emerald-50/50 dark:border-gray-800 dark:hover:bg-gray-800/50"
                >
                  <td className="px-4 py-3.5 text-gray-500">
                    {startIndex + i + 1}
                  </td>
                  <td className="px-4 py-3.5">{r.location}</td>
                  <td className="px-4 py-3.5 font-semibold text-sky-700 dark:text-sky-300">
                    {r.sku || "-"}
                  </td>
                  <td className="px-4 py-3.5">{r.product_name || "-"}</td>
                  <td className="px-4 py-3.5">{r.uom || "-"}</td>
                  <td
                    className={`px-4 py-3.5 text-right tabular-nums ${
                      r.opening_qty < 0 ? "text-red-600 dark:text-red-400" : ""
                    }`}
                  >
                    {fmtQty(r.opening_qty)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {fmtAmt(r.opening_amt)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {fmtQty(r.receive_qty)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {fmtAmt(r.receive_amt)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {fmtQty(r.issue_qty)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {fmtAmt(r.issue_amt)}
                  </td>
                  <td
                    className={`px-4 py-3.5 text-right font-semibold tabular-nums ${
                      r.closing_qty < 0 ? "text-red-600 dark:text-red-400" : ""
                    }`}
                  >
                    {fmtQty(r.closing_qty)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums">
                    {fmtAmt(r.closing_amt)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {fmtAmt(r.inventory_amt)}
                  </td>
                </tr>
              ))}

              {pageRows.length === 0 && (
                <tr>
                  <td
                    colSpan={14}
                    className="px-6 py-16 text-center text-gray-500 dark:text-gray-400"
                  >
                    {rows.length === 0
                      ? `No stock movements were recorded on or before ${displayDate(appliedTo)}.`
                      : "No rows match your filters. Clear the filters or change the dates."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 text-sm dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-sky-700 dark:text-sky-300">
            <button
              type="button"
              onClick={downloadCSV}
              className="hover:underline"
            >
              Download
            </button>
            <span className="text-gray-300">|</span>
            <button
              type="button"
              onClick={openPreview}
              className="hover:underline"
            >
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
                    ? `row(s) 0 of 0`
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