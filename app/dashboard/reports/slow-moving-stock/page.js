"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Download,
  FileSpreadsheet,
  LockKeyhole,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";

import ReportPrintPreview from "@/components/ReportPrintPreview";

const PERMISSIONS_URL = "/api/permissions/current";
const REPORT_URL = "/api/reports/slow-moving-stock";
// Same permission as the other stock reports (Items Closing, Stock Movement...).
const PERMISSION_KEY = "stock_report";
const MAX_DAYS = 36500;
const XLSX_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const COLUMNS = [
  { header: "Code", align: "left" },
  { header: "Product Name", align: "left" },
  { header: "Warehouse", align: "left" },
  { header: "Unit", align: "left" },
  { header: "Qty on Hand", align: "right" },
  { header: "Stock Value", align: "right" },
  { header: "Last Movement", align: "left" },
  { header: "Days Idle", align: "right" },
  { header: "Status", align: "left" },
];

// ---- Styles (same family as the Profit & Loss page) ----
const CARD =
  "rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900";
const INPUT =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:disabled:bg-slate-800";
const LABEL = "mb-1.5 block text-xs font-bold text-slate-600 dark:text-slate-300";
const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-60";
const WHITE = `${BUTTON} bg-blue-600 text-white shadow-sm hover:bg-blue-700`;
const GHOST = `${BUTTON} border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800`;
const OUTLINE = `${BUTTON} border border-blue-200 bg-white text-blue-700 hover:bg-blue-50 dark:border-blue-500/40 dark:bg-slate-900 dark:text-blue-300 dark:hover:bg-slate-800`;

// ---- Helpers ----
function toBoolean(value) {
  return (
    value === true ||
    value === 1 ||
    value === "1" ||
    String(value).toLowerCase() === "true"
  );
}

function getErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : "Something went wrong while loading the report.";
}

function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

// "2026-12-09" -> "09-Dec-2026" (kept as a string, never a JS Date)
function formatDate(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "-";
  const [y, m, d] = value.split("-");
  return `${d}-${MONTHS[Number(m) - 1]}-${y}`;
}

function roundTo(value, decimals) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

function formatNumber(value, decimals) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "-";
  const text = Math.abs(n).toLocaleString("en-PK", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return n < 0 ? `<${text}>` : text;
}

const formatQty = (v) => formatNumber(v, 3);
const formatAmount = (v) => formatNumber(v, 2);

function statusTone(status) {
  return status === "Dead Stock" ? "neg" : "warn";
}

function AccessMessage({ title, message, icon: Icon = ShieldAlert, onRetry, retryLabel = "Try again", loading = false }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4 dark:bg-slate-950">
      <div className={`${CARD} w-full max-w-md p-7 text-center`}>
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          <Icon size={30} />
        </div>
        <h1 className="mt-5 text-xl font-bold text-slate-900 dark:text-white">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{message}</p>
        {onRetry && (
          <button type="button" onClick={onRetry} disabled={loading} className={`${WHITE} mt-6`}>
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            {loading ? "Checking..." : retryLabel}
          </button>
        )}
      </div>
    </main>
  );
}

function KpiCard({ title, value, tone = "slate" }) {
  const tones = {
    slate: "text-slate-900 dark:text-white",
    amber: "text-amber-600 dark:text-amber-300",
    red: "text-rose-600 dark:text-rose-300",
    blue: "text-blue-700 dark:text-blue-300",
  };
  return (
    <div className={`${CARD} p-4`}>
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</p>
      <p className={`mt-2 break-words text-xl font-extrabold tabular-nums ${tones[tone]}`}>{value}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const dead = status === "Dead Stock";
  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${
        dead
          ? "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
          : "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
      }`}
    >
      {status}
    </span>
  );
}

export default function SlowMovingStockPage() {
  // Permission state
  const [canView, setCanView] = useState(false);
  const [permissionLoading, setPermissionLoading] = useState(true);
  const [permissionError, setPermissionError] = useState("");

  // Report options (from the route with no params)
  const [company, setCompany] = useState("");
  const [warehouses, setWarehouses] = useState([]);

  // Filters
  const [asOn, setAsOn] = useState(todayString);
  const [warehouse, setWarehouse] = useState("");
  const [slowDays, setSlowDays] = useState("90");
  const [deadDays, setDeadDays] = useState("180");

  // Report state
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [xlsBusy, setXlsBusy] = useState(false);
  const [previewSpec, setPreviewSpec] = useState(null);

  // Pagination (in the browser; the route returns all rows at once)
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const permissionControllerRef = useRef(null);
  const reportControllerRef = useRef(null);

  const loadPermissions = useCallback(async () => {
    permissionControllerRef.current?.abort();
    const controller = new AbortController();
    permissionControllerRef.current = controller;

    try {
      const response = await fetch(PERMISSIONS_URL, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message || result?.error || `Permission request failed (${response.status}).`
        );
      }
      if (!Array.isArray(result?.permissions)) {
        throw new Error("Invalid permissions response: expected a permissions array.");
      }

      const permission = result.permissions.find(
        (item) => String(item.permission_key || "").trim().toLowerCase() === PERMISSION_KEY
      );

      if (controller.signal.aborted) return;

      // Deny access when the permission does not exist.
      setCanView(toBoolean(permission?.can_view));
      setPermissionError("");
    } catch (err) {
      if (err.name === "AbortError" || controller.signal.aborted) return;
      setCanView(false);
      setPermissionError(getErrorMessage(err));
    } finally {
      if (!controller.signal.aborted) setPermissionLoading(false);
    }
  }, []);

  // Initial permission check + refresh when User Rights change.
  useEffect(() => {
    let active = true;

    Promise.resolve().then(() => {
      if (active) void loadPermissions();
    });

    const onUpdated = () => void loadPermissions();
    window.addEventListener("erp-permissions-updated", onUpdated);

    return () => {
      active = false;
      permissionControllerRef.current?.abort();
      reportControllerRef.current?.abort();
      window.removeEventListener("erp-permissions-updated", onUpdated);
    };
  }, [loadPermissions]);

  // Company name + warehouse list (no report data) once access is confirmed.
  useEffect(() => {
    if (!canView) return;
    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch(REPORT_URL, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: { Accept: "application/json" },
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || result?.success === false) {
          throw new Error(result?.message || "Failed to load the report options.");
        }
        if (controller.signal.aborted) return;
        setCompany(result.company || "");
        setWarehouses(Array.isArray(result.warehouses) ? result.warehouses : []);
      } catch (err) {
        if (err.name === "AbortError" || controller.signal.aborted) return;
        setError(getErrorMessage(err));
      }
    })();

    return () => controller.abort();
  }, [canView]);

  async function handleGenerate() {
    setError("");

    const asOnValue = asOn.trim();
    if (!isRealDate(asOnValue)) {
      setError("As On Date must be a real date.");
      return;
    }
    if (!/^\d+$/.test(slowDays.trim()) || !/^\d+$/.test(deadDays.trim())) {
      setError("Slow Moving and Dead Stock days must be whole numbers.");
      return;
    }
    const slow = Number(slowDays);
    const dead = Number(deadDays);
    if (slow < 1 || dead < 1 || slow > MAX_DAYS || dead > MAX_DAYS) {
      setError(`Days must be between 1 and ${MAX_DAYS}.`);
      return;
    }
    if (dead < slow) {
      setError("Dead Stock days cannot be less than Slow Moving days.");
      return;
    }

    reportControllerRef.current?.abort();
    const controller = new AbortController();
    reportControllerRef.current = controller;

    setLoading(true);

    try {
      const query = new URLSearchParams({
        asOn: asOnValue,
        slowDays: String(slow),
        deadDays: String(dead),
      });
      if (warehouse) query.set("warehouse", warehouse);

      const response = await fetch(`${REPORT_URL}?${query.toString()}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || result?.success === false || !result) {
        throw new Error(result?.message || "Failed to load the Slow Moving Stock report.");
      }
      if (controller.signal.aborted) return;

      setData(result);
      setPage(1);
      if (result.company) setCompany(result.company);
    } catch (err) {
      if (err.name === "AbortError" || controller.signal.aborted) return;
      setData(null);
      setError(getErrorMessage(err));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function handleClear() {
    reportControllerRef.current?.abort();
    setAsOn(todayString());
    setWarehouse("");
    setSlowDays("90");
    setDeadDays("180");
    setData(null);
    setError("");
    setPage(1);
    setLoading(false);
  }

  const rows = useMemo(() => (Array.isArray(data?.rows) ? data.rows : []), [data]);
  const summary = data?.summary;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const companyName = data?.company || company;

  // Print + Excel use the filters the report was GENERATED with (from the
  // response), not whatever is typed in the boxes afterwards.
  function handlePrint() {
    if (!data || rows.length === 0) return;

    const spec = {
      companyName: companyName || undefined,
      fileName: `slow-moving-stock-${data.as_on}.pdf`,
      title: "Slow Moving Stock",
      badge: "SLOW MOVING STOCK REPORT",
      detailLabel: "SLOW MOVING AND DEAD STOCK DETAIL",
      periodRows: [
        ["As on date:", formatDate(data.as_on)],
        ["Warehouse:", data.warehouse || "All Warehouses"],
        ["Slow Moving after:", `${data.slow_days} days`],
        ["Dead Stock after:", `${data.dead_days} days`],
      ],
      summaryRows: [
        ["Total Rows:", String(summary.total_rows)],
        ["Slow Moving:", String(summary.slow_count)],
        ["Dead Stock:", String(summary.dead_count)],
        ["Total Stock Value:", formatAmount(summary.total_value)],
      ],
      columns: COLUMNS,
      rows: [
        ...rows.map((r) => ({
          type: "row",
          cells: [
            r.sku ?? "-",
            r.product_name ?? "-",
            r.location ?? "-",
            r.uom ?? "-",
            formatQty(r.quantity),
            formatAmount(r.stock_value),
            r.last_movement ? formatDate(r.last_movement) : "Never",
            r.days_idle == null ? "-" : String(r.days_idle),
            r.status,
          ],
          tones: [null, null, null, null, null, null, null, null, statusTone(r.status)],
        })),
        {
          type: "total",
          label: "Report Total:",
          span: 5,
          cells: [formatAmount(summary.total_value), "", "", ""],
        },
      ],
    };

    setPreviewSpec(spec);
  }

  async function handleDownloadXls() {
    if (!data || rows.length === 0 || xlsBusy) return;
    setXlsBusy(true);
    setError("");

    try {
      const mod = await import("exceljs");
      const ExcelJS = mod.default ?? mod;

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Slow Moving Stock");

      sheet.addRow([companyName || ""]).font = { bold: true, size: 13 };
      sheet.addRow(["Slow Moving Stock"]).font = { bold: true, size: 12 };
      sheet.addRow(["As on date", formatDate(data.as_on)]);
      sheet.addRow(["Warehouse", data.warehouse || "All Warehouses"]);
      sheet.addRow(["Slow Moving after (days)", data.slow_days]);
      sheet.addRow(["Dead Stock after (days)", data.dead_days]);
      sheet.addRow([]);

      const headerRow = sheet.addRow(COLUMNS.map((c) => c.header));
      headerRow.font = { bold: true };

      for (const r of rows) {
        sheet.addRow([
          r.sku ?? null,
          r.product_name ?? null,
          r.location ?? null,
          r.uom ?? null,
          roundTo(r.quantity, 3),
          roundTo(r.stock_value, 2),
          r.last_movement ? formatDate(r.last_movement) : "Never",
          r.days_idle == null ? null : Number(r.days_idle),
          r.status,
        ]);
      }

      const totalRow = sheet.addRow([
        "Report Total",
        null,
        null,
        null,
        null,
        roundTo(summary.total_value, 2),
        null,
        null,
        null,
      ]);
      totalRow.font = { bold: true };

      sheet.getColumn(5).numFmt = "#,##0.000";
      sheet.getColumn(6).numFmt = "#,##0.00";
      [14, 34, 24, 10, 14, 16, 16, 11, 14].forEach((width, i) => {
        sheet.getColumn(i + 1).width = width;
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: XLSX_TYPE });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `slow-moving-stock-${data.as_on}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(`Excel download failed: ${getErrorMessage(err)}`);
    } finally {
      setXlsBusy(false);
    }
  }

  // ---- Permission screens (fail closed) ----
  if (permissionLoading) {
    return (
      <AccessMessage
        title="Checking access permissions"
        message="Please wait while we verify your permission to view the Slow Moving Stock report."
        icon={RefreshCw}
        loading
      />
    );
  }

  if (permissionError) {
    return (
      <AccessMessage
        title="Unable to verify permissions"
        message={`${permissionError} Access to this report is blocked until your permissions can be verified.`}
        onRetry={() => {
          setPermissionLoading(true);
          void loadPermissions();
        }}
      />
    );
  }

  if (!canView) {
    return (
      <AccessMessage
        title="Access denied"
        message="You do not have permission to view the Slow Moving Stock report. Please contact your administrator if you need access."
        icon={LockKeyhole}
        onRetry={() => {
          setPermissionLoading(true);
          void loadPermissions();
        }}
        retryLabel="Check permissions again"
      />
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <div className={`${CARD} mx-auto max-w-[1600px] space-y-5 p-5 sm:p-7`}>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Slow Moving Stock
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Items with stock on hand whose last outgoing sale is older than the selected number of days.
          </p>
        </div>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/40">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div>
              <label className={LABEL}>Subsidiary</label>
              <input
                className={INPUT}
                value={company || "Company name unavailable"}
                readOnly
                disabled
                aria-label="Subsidiary"
              />
            </div>

            <div>
              <label className={LABEL} htmlFor="asOn">As On Date *</label>
              <input
                id="asOn"
                type="date"
                className={INPUT}
                value={asOn}
                onChange={(e) => setAsOn(e.target.value)}
              />
            </div>

            <div>
              <label className={LABEL} htmlFor="warehouse">Warehouse</label>
              <select
                id="warehouse"
                className={INPUT}
                value={warehouse}
                onChange={(e) => setWarehouse(e.target.value)}
              >
                <option value="">All Warehouses</option>
                {warehouses.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={LABEL} htmlFor="slowDays">Slow Moving after (days)</label>
              <input
                id="slowDays"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                className={INPUT}
                value={slowDays}
                onChange={(e) => setSlowDays(e.target.value)}
              />
            </div>

            <div>
              <label className={LABEL} htmlFor="deadDays">Dead Stock after (days)</label>
              <input
                id="deadDays"
                type="number"
                min="1"
                step="1"
                inputMode="numeric"
                className={INPUT}
                value={deadDays}
                onChange={(e) => setDeadDays(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={handleGenerate} disabled={loading} className={WHITE}>
              {loading ? <RefreshCw size={16} className="animate-spin" /> : <Search size={16} />}
              {loading ? "Generating..." : "Generate Report Data"}
            </button>

            <button type="button" onClick={handleClear} className={GHOST}>
              <X size={16} />
              Clear
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={!data || rows.length === 0}
              className={OUTLINE}
            >
              <Printer size={16} />
              Print
            </button>

            <button
              type="button"
              onClick={handleDownloadXls}
              disabled={!data || rows.length === 0 || xlsBusy}
              className={OUTLINE}
            >
              <FileSpreadsheet size={16} />
              {xlsBusy ? "Preparing..." : "Download XLS"}
            </button>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10"
          >
            <AlertCircle size={20} className="mt-0.5 shrink-0 text-rose-700 dark:text-rose-300" />
            <p className="text-sm font-semibold text-rose-800 dark:text-rose-200">{error}</p>
          </div>
        )}

        {!companyName && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            The company name could not be loaded, so the Subsidiary box and the printed report have no company name.
          </div>
        )}

        {!data && !loading && (
          <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center dark:border-slate-700">
            <p className="font-semibold text-slate-700 dark:text-slate-200">Choose your filters to begin</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Set the options above, then click Generate Report Data.
            </p>
          </div>
        )}

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        )}

        {data && !loading && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard title="Total Rows" value={summary.total_rows} />
              <KpiCard title="Slow Moving" value={summary.slow_count} tone="amber" />
              <KpiCard title="Dead Stock" value={summary.dead_count} tone="red" />
              <KpiCard title="Total Stock Value" value={formatAmount(summary.total_value)} tone="blue" />
            </section>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              As on {formatDate(data.as_on)} · {data.warehouse || "All Warehouses"} · Slow Moving after{" "}
              {data.slow_days} days · Dead Stock after {data.dead_days} days
            </p>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
                    {COLUMNS.map((c) => (
                      <th
                        key={c.header}
                        className={`px-4 py-3 font-bold ${c.align === "right" ? "text-right" : "text-left"}`}
                      >
                        {c.header}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pageRows.map((r) => (
                    <tr
                      key={`${r.product_id}-${r.location}`}
                      className="transition-colors hover:bg-blue-50/50 dark:hover:bg-slate-800/60"
                    >
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{r.sku || "-"}</td>
                      <td className="px-4 py-3 font-semibold">{r.product_name || "-"}</td>
                      <td className="px-4 py-3">{r.location}</td>
                      <td className="px-4 py-3">{r.uom || "-"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatQty(r.quantity)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatAmount(r.stock_value)}</td>
                      <td className="px-4 py-3">{r.last_movement ? formatDate(r.last_movement) : "Never"}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">
                        {r.days_idle == null ? "-" : r.days_idle}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}

                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={COLUMNS.length} className="px-4 py-12 text-center">
                        <p className="font-semibold text-slate-700 dark:text-slate-200">
                          No slow moving stock found
                        </p>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Nothing with stock on hand has been idle for {data.slow_days} days or more.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>

                {rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold dark:border-slate-700 dark:bg-slate-800/70">
                      <td colSpan={5} className="px-4 py-3">Report Total ({rows.length} rows)</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatAmount(summary.total_value)}</td>
                      <td colSpan={3} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {rows.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  Rows per page
                  <select
                    className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                  >
                    {[25, 50, 100].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className={`${GHOST} min-h-9 px-3 py-1.5`}
                    disabled={safePage <= 1}
                    onClick={() => setPage(safePage - 1)}
                  >
                    Prev
                  </button>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className={`${GHOST} min-h-9 px-3 py-1.5`}
                    disabled={safePage >= totalPages}
                    onClick={() => setPage(safePage + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {previewSpec && (
        <ReportPrintPreview spec={previewSpec} onClose={() => setPreviewSpec(null)} />
      )}
    </main>
  );
}