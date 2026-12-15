"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  LockKeyhole,
  Printer,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

// Reuses the Stock Report permission, same as Items Closing and Stock Movement.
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
const optNum = (v) => (v === null || v === undefined || v === "" ? null : toNum(v));
const fmtRate = (v) => (v === null || v === undefined ? "-" : fmtAmt(v));
const fmtPct = (v) => (v === null || v === undefined ? "-" : `${v.toFixed(2)}%`);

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

// Sum a list of rows. Profit and margin use ONLY rows whose cost is known,
// so a missing cost is never shown as free goods.
function sumRows(list) {
  const t = {
    quantity: 0,
    cost_amount: 0,
    invoice_amount: 0,
    costed_invoice: 0,
    costed_cost: 0,
    missing: 0,
  };
  for (const r of list) {
    t.quantity += r.quantity;
    t.cost_amount += r.cost_amount;
    t.invoice_amount += r.invoice_amount;
    if (r.cost_missing) t.missing += 1;
    else {
      t.costed_invoice += r.invoice_amount;
      t.costed_cost += r.cost_amount;
    }
  }
  t.profit = t.costed_invoice - t.costed_cost;
  t.margin = Math.abs(t.costed_invoice) > 0.0005 ? (t.profit / t.costed_invoice) * 100 : null;
  return t;
}

function buildGroups(list) {
  const map = new Map();
  for (const r of list) {
    if (!map.has(r.customer)) map.set(r.customer, []);
    map.get(r.customer).push(r);
  }
  return [...map.entries()].map(([customer, rows]) => ({
    customer,
    rows,
    totals: sumRows(rows),
  }));
}

const fieldClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-gray-700 dark:bg-gray-800 dark:text-white";

const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold uppercase tracking-wide text-white transition hover:bg-blue-700 disabled:opacity-60";

const outlineBtn =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold uppercase tracking-wide text-gray-700 transition hover:bg-gray-50 disabled:opacity-40 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700";

function Field({ label, required, children, className = "" }) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-semibold text-gray-600 dark:text-gray-300">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
    </div>
  );
}

function FilterSelect({ value, onChange, label, allLabel, options }) {
  return (
    <Field label={label} className="min-w-[150px] flex-1">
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
    </Field>
  );
}

const uniq = (rows, key) =>
  [...new Set(rows.map((r) => r[key]).filter((v) => v !== null && v !== undefined && v !== ""))].sort((a, b) =>
    String(a).localeCompare(String(b)),
  );

export default function InventoryProfitMarginReportPage() {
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
  const [location, setLocation] = useState("all");
  const [customer, setCustomer] = useState("all");
  const [item, setItem] = useState("all");
  const [salesRep, setSalesRep] = useState("all");
  const [hideZero, setHideZero] = useState(true);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [printedBy, setPrintedBy] = useState("");

  useEffect(() => {
    if (!previewOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setPreviewOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [previewOpen]);

  const loadReport = useCallback(async (from, to, { silent = false } = {}) => {
    setError("");
    if (silent) setRefreshing(true);
    else setLoading(true);

    try {
      const qs = `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
      const res = await fetch(`/api/reports/inventory-profit-margin${qs}`, {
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
      setAppliedFrom(json.from);
      setAppliedTo(json.to);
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

        if (allowed) await loadReport(firstOfMonthISO(), todayISO());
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

  const rows = useMemo(
    () =>
      (data?.rows || []).map((r) => {
        const hasCost = r.cost_rate !== null && r.cost_rate !== undefined;
        const invoice_amount = toNum(r.invoice_amount);
        const cost_amount = hasCost ? toNum(r.cost_amount) : 0;
        return {
          ...r,
          quantity: toNum(r.quantity),
          cost_rate: hasCost ? toNum(r.cost_rate) : null,
          cost_amount,
          invoice_rate: toNum(r.invoice_rate),
          last_receive_rate: optNum(r.last_receive_rate),
          last_sale_rate: optNum(r.last_sale_rate),
          invoice_amount,
          cost_missing: !hasCost,
          profit: hasCost ? invoice_amount - cost_amount : null,
          margin:
            hasCost && Math.abs(invoice_amount) > 0.0005
              ? ((invoice_amount - cost_amount) / invoice_amount) * 100
              : null,
        };
      }),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (location !== "all" && r.location !== location) return false;
      if (customer !== "all" && r.customer !== customer) return false;
      if (item !== "all" && r.item_name !== item) return false;
      if (salesRep !== "all" && r.sales_rep !== salesRep) return false;
      if (
        hideZero &&
        Math.abs(r.quantity) < 0.0005 &&
        Math.abs(r.cost_amount) < 0.0005 &&
        Math.abs(r.invoice_amount) < 0.0005
      )
        return false;
      if (!q) return true;
      return [
        r.customer,
        r.transaction_number,
        r.location,
        r.item_name,
        r.description,
        r.category,
        r.uom,
        r.sales_rep,
      ].some((v) => String(v ?? "").toLowerCase().includes(q));
    });
  }, [rows, search, location, customer, item, salesRep, hideZero]);

  const groups = useMemo(() => buildGroups(filtered), [filtered]);
  const totals = useMemo(() => sumRows(filtered), [filtered]);

  const options = useMemo(
    () => ({
      locations: uniq(rows, "location"),
      customers: uniq(rows, "customer"),
      items: uniq(rows, "item_name"),
      reps: uniq(rows, "sales_rep"),
    }),
    [rows],
  );

  // Pagination works on the flat list (already sorted by customer).
  const flat = useMemo(() => groups.flatMap((g) => g.rows), [groups]);
  const totalPages = Math.max(1, Math.ceil(flat.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const pageRows = flat.slice(startIndex, startIndex + pageSize);
  const pageGroups = useMemo(() => {
    const full = new Map(groups.map((g) => [g.customer, g]));
    return buildGroups(pageRows).map((g) => {
      const whole = full.get(g.customer);
      return { ...g, complete: whole && whole.rows.length === g.rows.length, totals: whole ? whole.totals : g.totals };
    });
  }, [groups, pageRows]);

  const itemCount = useMemo(() => new Set(filtered.map((r) => r.item_name)).size, [filtered]);

  const hasFilters =
    search ||
    location !== "all" ||
    customer !== "all" ||
    item !== "all" ||
    salesRep !== "all" ||
    !hideZero;

  function clearFilters() {
    setSearch("");
    setLocation("all");
    setCustomer("all");
    setItem("all");
    setSalesRep("all");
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

  async function downloadXLS() {
    if (filtered.length === 0) {
      setError("There are no rows to download with the current filters.");
      return;
    }

    try {
      const ExcelJS = (await import("exceljs")).default;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("Inventory Profit Margin");

      const headers = [
        "Customer",
        "Transaction Number",
        "Trandate",
        "Location",
        "Item Name",
        "Description",
        "UOM",
        "Item Category",
        "Department",
        "Class",
        "Sales Rep",
        "Do Quantity",
        "Cost Rate",
        "Last Receive Rate",
        "Cost Amount",
        "Invoice Quantity",
        "Invoice Rate",
        "Last Sale Rate",
        "Invoice Amount",
        "Profit Margin",
        "Profit Percentage",
      ];

      ws.addRow([`Inventory Profit Margin: ${displayDate(appliedFrom)} to ${displayDate(appliedTo)}`]);
      ws.getRow(1).font = { bold: true, size: 13 };
      ws.addRow([]);
      const headRow = ws.addRow(headers);
      headRow.font = { bold: true };
      headRow.eachCell((c) => {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE6F4EE" } };
        c.border = { bottom: { style: "thin" } };
      });

      const pct = (v) => (v === null || v === undefined ? "-" : Number(v.toFixed(2)) / 100);
      const totalRow = (label, t) => {
        const row = ws.addRow([
          label, "", "", "", "", "", "", "", "", "", "",
          t.quantity, "", "", t.cost_amount, t.quantity, "", "", t.invoice_amount, t.profit, pct(t.margin),
        ]);
        row.font = { bold: true };
        return row;
      };

      for (const g of groups) {
        for (const r of g.rows) {
          ws.addRow([
            r.customer,
            r.transaction_number,
            r.transaction_date,
            r.location,
            r.item_name,
            r.description || "",
            r.uom || "",
            r.category || "",
            r.department || "",
            r.class_name || "",
            r.sales_rep || "",
            r.quantity,
            r.cost_missing ? "No cost" : r.cost_rate,
            r.last_receive_rate ?? "-",
            r.cost_missing ? "No cost" : r.cost_amount,
            r.quantity,
            r.invoice_rate,
            r.last_sale_rate ?? "-",
            r.invoice_amount,
            r.cost_missing ? "-" : r.profit,
            pct(r.margin),
          ]);
        }
        totalRow("Customer Total:", g.totals);
      }
      totalRow("Report Total:", totals);

      // Number formats (data rows start at row 4).
      const money = "#,##0.00";
      [13, 14, 15, 17, 18, 19, 20].forEach((c) => (ws.getColumn(c).numFmt = money));
      [12, 16].forEach((c) => (ws.getColumn(c).numFmt = "#,##0.###"));
      ws.getColumn(21).numFmt = "0.00%";
      [12, 13, 14, 15, 16, 17, 18, 19, 20, 21].forEach((c) => (ws.getColumn(c).alignment = { horizontal: "right" }));
      ws.columns.forEach((col, i) => {
        col.width = [24, 20, 13, 22, 20, 26, 9, 18, 16, 16, 16, 12, 12, 14, 14, 14, 12, 14, 15, 15, 16][i] || 14;
      });
      ws.views = [{ state: "frozen", ySplit: 3 }];

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `inventory-profit-margin-${appliedFrom}-to-${appliedTo}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? `Excel download failed: ${err.message}` : "Excel download failed.");
    }
  }

  // Print button: show the print preview. The "Printed by" name is loaded once.
  async function openPreview() {
    if (filtered.length === 0) {
      setError("There are no rows to print with the current filters.");
      return;
    }
    setError("");
    setPreviewOpen(true);

    if (!printedBy) {
      try {
        const res = await fetch("/api/reports/current-user", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        const json = await res.json();
        if (res.ok && json.success !== false) {
          const name = json.username || json.full_name || "";
          setPrintedBy(
            name ? (json.role_name ? `${name} (${json.role_name})` : name) : "-",
          );
        } else {
          setPrintedBy("-");
        }
      } catch {
        setPrintedBy("-");
      }
    }
  }

  // Builds the PDF (same content as the preview) and saves it to the user's computer.
  async function downloadPDF() {
    if (filtered.length === 0) {
      setError("There are no rows to print with the current filters.");
      return false;
    }

    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const W = doc.internal.pageSize.getWidth();
      const H = doc.internal.pageSize.getHeight();
      const M = 10;
      const navy = [30, 58, 138];

      // The built-in PDF font cannot draw non-Latin letters (for example Urdu).
      const txt = (v) => String(v ?? "").replace(/[^\u0000-\u00FF]/g, "?");

      const [ty, tm, td] = todayISO().split("-");
      const printDate = `${td}/${tm}/${ty}`;

      // ---- Header ----
      doc.setFont("times", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...navy);
      doc.text("Golden Lake ERP", M, 14);

      doc.setFontSize(18);
      doc.text("Inventory Profit Margin", W / 2, 16, { align: "center" });

      doc.setDrawColor(245, 158, 11);
      doc.setLineWidth(0.8);
      doc.line(W / 2 - 9, 19.5, W / 2 + 9, 19.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(30, 64, 175);
      const badge = "PROFIT MARGIN REPORT";
      const bw = doc.getTextWidth(badge) + 9;
      doc.setFillColor(239, 246, 255);
      doc.setDrawColor(191, 219, 254);
      doc.setLineWidth(0.2);
      doc.roundedRect(W / 2 - bw / 2, 22, bw, 5, 2.5, 2.5, "FD");
      doc.text(badge, W / 2, 25.5, { align: "center" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Printed by: ${txt(printedBy || "-")}`, W - M, 14, { align: "right" });
      doc.text(`Print Date: ${printDate}`, W - M, 18.5, { align: "right" });

      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.2);
      doc.line(M, 29.5, W - M, 29.5);

      // ---- Two information boxes ----
      const boxY = 33;
      const boxH = 36;
      const boxW = (W - 2 * M - 6) / 2;

      const drawBox = (x, title, rows) => {
        doc.setFillColor(247, 250, 255);
        doc.setDrawColor(219, 234, 254);
        doc.setLineWidth(0.3);
        doc.roundedRect(x, boxY, boxW, boxH, 2, 2, "FD");
        doc.setFillColor(226, 236, 252);
        doc.roundedRect(x, boxY, boxW, 8, 2, 2, "F");
        doc.rect(x, boxY + 4, boxW, 4, "F");
        doc.setFont("times", "bold");
        doc.setFontSize(9);
        doc.setTextColor(...navy);
        doc.text(title, x + 4, boxY + 5.5);
        doc.setFontSize(7.5);
        rows.forEach(([k, v], i) => {
          const ry = boxY + 13.5 + i * 4.4;
          doc.setFont("helvetica", "normal");
          doc.setTextColor(71, 85, 105);
          doc.text(k, x + 4, ry);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(15, 23, 42);
          doc.text(txt(v), x + 34, ry);
        });
      };

      drawBox(M, "Report Period:", [
        ["Date Range:", `${displayDate(appliedFrom)} - ${displayDate(appliedTo)}`],
        ["Location:", location === "all" ? "All" : location],
        ["Customer:", customer === "all" ? "All" : customer],
        ["Item:", item === "all" ? "All" : item],
        ["Sales Rep:", salesRep === "all" ? "All" : salesRep],
      ]);

      drawBox(M + boxW + 6, "Summary:", [
        ["Total Rows:", fmtQty(filtered.length)],
        ["Customers:", fmtQty(groups.length)],
        ["Total Sales:", fmtAmt(totals.invoice_amount)],
        ["Total Cost:", fmtAmt(totals.cost_amount)],
        ["Gross Profit:", fmtAmt(totals.profit)],
        ["Margin %:", fmtPct(totals.margin)],
      ]);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(30, 64, 175);
      doc.text("PROFIT MARGIN DETAIL", M, boxY + boxH + 6);

      // ---- Detail table ----
      const body = [];
      const types = [];

      for (const g of groups) {
        for (const r of g.rows) {
          body.push([
            txt(r.customer),
            txt(r.transaction_number) + (r.doc_type === "Return" ? " (Return)" : ""),
            displayDate(r.transaction_date),
            txt(r.location),
            txt(r.item_name),
            txt(r.description || "-"),
            txt(r.uom || "-"),
            fmtQty(r.quantity),
            r.cost_missing ? "No cost" : fmtAmt(r.cost_rate),
            fmtRate(r.last_receive_rate),
            r.cost_missing ? "No cost" : fmtAmt(r.cost_amount),
            fmtAmt(r.invoice_rate),
            fmtRate(r.last_sale_rate),
            fmtAmt(r.invoice_amount),
            r.cost_missing ? "-" : fmtAmt(r.profit),
            fmtPct(r.margin),
          ]);
          types.push("row");
        }

        body.push([
          { content: "Customer Total:", colSpan: 7 },
          fmtQty(g.totals.quantity),
          "",
          "",
          fmtAmt(g.totals.cost_amount),
          "",
          "",
          fmtAmt(g.totals.invoice_amount),
          fmtAmt(g.totals.profit),
          fmtPct(g.totals.margin),
        ]);
        types.push("sub");
      }

      body.push([
        { content: "Report Total:", colSpan: 7 },
        fmtQty(totals.quantity),
        "",
        "",
        fmtAmt(totals.cost_amount),
        "",
        "",
        fmtAmt(totals.invoice_amount),
        fmtAmt(totals.profit),
        fmtPct(totals.margin),
      ]);
      types.push("total");

      const right = { halign: "right" };

      autoTable(doc, {
        startY: boxY + boxH + 8,
        head: [[
          "Customer", "Transaction No.", "Date", "Location", "Item Name",
          "Description", "UOM", "Qty", "Cost Rate", "Last Rcv. Rate", "Cost Amount",
          "Inv. Rate", "Last Sale Rate", "Invoice Amount", "Profit", "Profit %",
        ]],
        body,
        theme: "plain",
        showHead: "everyPage",
        rowPageBreak: "avoid",
        margin: { left: M, right: M, top: 14, bottom: 14 },
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: 1.2,
          textColor: [30, 41, 59],
          overflow: "linebreak",
          valign: "middle",
        },
        headStyles: {
          fillColor: [226, 236, 252],
          textColor: navy,
          fontStyle: "bold",
          fontSize: 7.5,
        },
        columnStyles: {
          0: { cellWidth: 16 },
          1: { cellWidth: 20 },
          2: { cellWidth: 18 },
          3: { cellWidth: 16 },
          4: { cellWidth: 16 },
          5: { cellWidth: "auto" },
          6: { cellWidth: 8 },
          7: { ...right, cellWidth: 12 },
          8: { ...right, cellWidth: 18 },
          9: { ...right, cellWidth: 18 },
          10: { ...right, cellWidth: 21 },
          11: { ...right, cellWidth: 18 },
          12: { ...right, cellWidth: 18 },
          13: { ...right, cellWidth: 21 },
          14: { ...right, cellWidth: 20 },
          15: { ...right, cellWidth: 17 },
        },
        didParseCell: (data) => {
          if (data.section !== "body") return;
          const t = types[data.row.index];
          if (t === "sub") {
            data.cell.styles.fillColor = [240, 246, 255];
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.textColor = navy;
          } else if (t === "total") {
            data.cell.styles.fillColor = [219, 234, 254];
            data.cell.styles.fontStyle = "bold";
            data.cell.styles.textColor = navy;
          }
        },
        didDrawCell: (data) => {
          if (data.section !== "body") return;
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(0.15);
          doc.line(
            data.cell.x,
            data.cell.y + data.cell.height,
            data.cell.x + data.cell.width,
            data.cell.y + data.cell.height,
          );
        },
      });

      if (totals.missing > 0) {
        let y = doc.lastAutoTable.finalY + 5;
        if (y > H - 18) {
          doc.addPage();
          y = 16;
        }
        doc.setFont("helvetica", "italic");
        doc.setFontSize(7.5);
        doc.setTextColor(180, 83, 9);
        doc.text(
          `Note: ${totals.missing} line(s) have no cost. They are included in sales but left out of cost, profit and margin.`,
          M,
          y,
        );
      }

      // ---- Footer on every page ----
      const pages = doc.getNumberOfPages();
      for (let i = 1; i <= pages; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(148, 163, 184);
        doc.text("Golden Lake ERP \u2014 Inventory Profit Margin", W / 2, H - 6, { align: "center" });
        doc.text(`Page ${i} of ${pages}`, W - M, H - 6, { align: "right" });
      }

      doc.save(`inventory-profit-margin-${appliedFrom}-to-${appliedTo}.pdf`);
      return true;
    } catch (err) {
      setError(err instanceof Error ? `PDF download failed: ${err.message}` : "PDF download failed.");
      return false;
    }
  }

  if (permissionLoading || (loading && !data)) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-gray-200 dark:bg-gray-800" />
        <div className="h-28 animate-pulse rounded-2xl bg-gray-200 dark:bg-gray-800" />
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

  const cell = "px-4 py-3";
  const num = `${cell} text-right tabular-nums`;
  const th = "whitespace-nowrap px-4 py-3 text-sm font-semibold text-gray-700 dark:text-gray-200";
  const thr = `${th} text-right`;

  return (
    <div className="w-full min-w-0 text-gray-900 dark:text-gray-100">
      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6">
        <h1 className="text-2xl font-bold">Inventory Profit Margin</h1>

        {/* Filters */}
        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-gray-800/50">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="From Date" required className="w-[170px]">
              <div className="relative">
                <input
                  type="date"
                  value={fromInput}
                  onChange={(e) => setFromInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && applyDates()}
                  aria-label="From date"
                  title="From date"
                  className={fieldClass}
                />
              </div>
            </Field>
            <Field label="To Date" required className="w-[170px]">
              <div className="relative">
                <input
                  type="date"
                  value={toInput}
                  onChange={(e) => setToInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && applyDates()}
                  aria-label="To date"
                  title="To date"
                  className={fieldClass}
                />
              </div>
            </Field>

            <FilterSelect value={location} onChange={pick(setLocation)} label="Location" allLabel="All locations" options={options.locations} />
            <FilterSelect value={customer} onChange={pick(setCustomer)} label="Customer" allLabel="All customers" options={options.customers} />
            <FilterSelect value={item} onChange={pick(setItem)} label="Item" allLabel="All items" options={options.items} />
            <FilterSelect value={salesRep} onChange={pick(setSalesRep)} label="Sales Rep" allLabel="All sales reps" options={options.reps} />

            <Field label="Search" className="min-w-[200px] flex-1">
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Customer, number, item..."
                aria-label="Search"
                className={fieldClass}
              />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-gray-600 dark:text-gray-300">
              <input
                type="checkbox"
                checked={hideZero}
                onChange={(e) => {
                  setHideZero(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-blue-600"
              />
              Hide zero rows (no quantity, no cost and no sales amount)
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={applyDates} disabled={loading} className={primaryBtn}>
                <Search className="h-4 w-4" />
                Search
              </button>
              <button type="button" onClick={clearFilters} disabled={!hasFilters} className={outlineBtn}>
                <X className="h-4 w-4" />
                Clear
              </button>
              <button
                type="button"
                onClick={() =>
                  loadReport(appliedFrom || firstOfMonthISO(), appliedTo || todayISO(), { silent: true })
                }
                disabled={refreshing}
                className={outlineBtn}
              >
                <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                Refresh
              </button>
              <button type="button" onClick={openPreview} className={outlineBtn}>
                <Printer className="h-4 w-4" />
                Print
              </button>
            </div>
          </div>
        </div>

        {/* Messages */}
        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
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

        {totals.missing > 0 && (
          <div
            role="status"
            className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              {totals.missing} line(s) have no cost (the item has no purchase receipts and no cost price). They are
              counted in sales but left out of cost, profit and margin, so profit is not overstated.
            </p>
          </div>
        )}

        {data && data.rep_available === false && (
          <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
            Sales Rep could not be read from sales orders, so the Sales Rep filter will be empty.
          </div>
        )}

        {/* Summary line */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600 dark:text-gray-300">
          <p className="inline-flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4 text-gray-400" />
              {displayDate(appliedFrom)} to {displayDate(appliedTo)}
            </span>
            <span>Customers {fmtQty(groups.length)}</span>
            <span>Items {fmtQty(itemCount)}</span>
          </p>
          <p>Total Row Count {fmtQty(filtered.length)}</p>
        </div>

        {/* Table */}
        <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
          <table className="w-full min-w-[1900px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gradient-to-b from-gray-50 to-gray-200 dark:border-gray-800 dark:from-gray-800 dark:to-gray-700">
                <th className={th}>Customer</th>
                <th className={th}>Transaction Number</th>
                <th className={th}>Trandate</th>
                <th className={th}>Location</th>
                <th className={th}>Item Name</th>
                <th className={th}>Description</th>
                <th className={th}>UOM</th>
                <th className={th}>Item Category</th>
                <th className={thr}>Do Quantity</th>
                <th className={thr}>Cost Rate</th>
                <th className={thr}>Last Receive Rate</th>
                <th className={thr}>Cost Amount</th>
                <th className={thr}>Invoice Quantity</th>
                <th className={thr}>Invoice Rate</th>
                <th className={thr}>Last Sale Rate</th>
                <th className={thr}>Invoice Amount</th>
                <th className={thr}>Profit Margin</th>
                <th className={thr}>Profit Percentage</th>
              </tr>
            </thead>
            <tbody>
              {pageGroups.map((g) => (
                <GroupRows key={g.customer} g={g} cell={cell} num={num} />
              ))}

              {pageRows.length === 0 && (
                <tr>
                  <td colSpan={18} className="px-6 py-16 text-center text-gray-500 dark:text-gray-400">
                    {rows.length === 0
                      ? `No sales were recorded between ${displayDate(appliedFrom)} and ${displayDate(appliedTo)}.`
                      : "No rows match your filters. Clear the filters or change the dates."}
                  </td>
                </tr>
              )}

              {pageRows.length > 0 && (
                <tr className="border-t border-gray-300 bg-gradient-to-b from-gray-100 to-gray-300 font-bold dark:border-gray-700 dark:from-gray-700 dark:to-gray-600">
                  <td className={cell} colSpan={11}>Report Total (all {fmtQty(filtered.length)} rows):</td>
                  <td className={num}>{fmtAmt(totals.cost_amount)}</td>
                  <td className={num}>{fmtQty(totals.quantity)}</td>
                  <td className={cell} />
                  <td className={cell} />
                  <td className={num}>{fmtAmt(totals.invoice_amount)}</td>
                  <td className={num}>{fmtAmt(totals.profit)}</td>
                  <td className={num}>{fmtPct(totals.margin)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Footer: links + paging */}
        <div className="mt-4 flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-blue-700 dark:text-sky-300">
            <button type="button" onClick={downloadXLS} className="hover:underline">
              Download
            </button>
            <span className="text-gray-400">|</span>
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
              className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm dark:border-gray-700 dark:bg-gray-800"
            >
              {[25, 50, 100, 200].map((n) => (
                <option key={n} value={n}>
                  {flat.length === 0
                    ? "row(s) 0 of 0"
                    : `row(s) ${startIndex + 1} - ${Math.min(startIndex + n, flat.length)} of ${flat.length} (${n}/page)`}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setPage(Math.max(1, safePage - 1))}
              disabled={safePage <= 1}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-gray-700"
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
              className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 font-semibold disabled:opacity-40 dark:border-gray-700"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {previewOpen && (
        <PrintPreview
          onClose={() => setPreviewOpen(false)}
          onDownload={downloadPDF}
          error={error}
          groups={groups}
          totals={totals}
          rowCount={filtered.length}
          period={`${displayDate(appliedFrom)} - ${displayDate(appliedTo)}`}
          filterInfo={[
            ["Location:", location === "all" ? "All" : location],
            ["Customer:", customer === "all" ? "All" : customer],
            ["Item:", item === "all" ? "All" : item],
            ["Sales Rep:", salesRep === "all" ? "All" : salesRep],
          ]}
          printedBy={printedBy}
          printDate={(() => {
            const [y, m, d] = todayISO().split("-");
            return `${d}/${m}/${y}`;
          })()}
        />
      )}
    </div>
  );
}

function GroupRows({ g, cell, num }) {
  return (
    <>
      {g.rows.map((r, i) => (
        <tr
          key={`${r.doc_type}-${r.transaction_number}-${r.item_name}-${i}`}
          className="border-b border-gray-100 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50"
        >
          <td className={cell}>{r.customer}</td>
          <td className={`${cell} font-medium text-blue-700 dark:text-sky-300`}>
            {r.transaction_number}
            {r.doc_type === "Return" && (
              <span className="ml-2 rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-600">RETURN</span>
            )}
          </td>
          <td className={`${cell} whitespace-nowrap`}>{displayDate(r.transaction_date)}</td>
          <td className={cell}>{r.location}</td>
          <td className={cell}>{r.item_name}</td>
          <td className={cell}>{r.description || "-"}</td>
          <td className={cell}>{r.uom || "-"}</td>
          <td className={cell}>{r.category || "-"}</td>
          <td className={num}>{fmtQty(r.quantity)}</td>
          <td className={num}>
            {r.cost_missing ? <span className="text-amber-600">No cost</span> : fmtAmt(r.cost_rate)}
          </td>
          <td className={num}>{fmtRate(r.last_receive_rate)}</td>
          <td className={num}>
            {r.cost_missing ? <span className="text-amber-600">No cost</span> : fmtAmt(r.cost_amount)}
          </td>
          <td className={num}>{fmtQty(r.quantity)}</td>
          <td className={num}>{fmtAmt(r.invoice_rate)}</td>
          <td className={num}>{fmtRate(r.last_sale_rate)}</td>
          <td className={num}>{fmtAmt(r.invoice_amount)}</td>
          <td className={`${num} ${r.profit !== null && r.profit < 0 ? "text-red-600" : ""}`}>
            {r.cost_missing ? "-" : fmtAmt(r.profit)}
          </td>
          <td className={`${num} ${r.margin !== null && r.margin < 0 ? "text-red-600" : ""}`}>{fmtPct(r.margin)}</td>
        </tr>
      ))}
      {g.complete && (
        <tr className="border-b border-gray-200 bg-gradient-to-b from-gray-50 to-gray-100 font-bold dark:border-gray-800 dark:from-gray-800 dark:to-gray-800/70">
          <td className={cell} colSpan={11}>Customer Total:</td>
          <td className={num}>{fmtAmt(g.totals.cost_amount)}</td>
          <td className={num}>{fmtQty(g.totals.quantity)}</td>
          <td className={cell} />
          <td className={cell} />
          <td className={num}>{fmtAmt(g.totals.invoice_amount)}</td>
          <td className={num}>{fmtAmt(g.totals.profit)}</td>
          <td className={num}>{fmtPct(g.totals.margin)}</td>
        </tr>
      )}
    </>
  );
}

// Print preview: a paper-style view of the report with a Download PDF button.
function PrintPreview({
  onClose,
  onDownload,
  error,
  groups,
  totals,
  rowCount,
  period,
  filterInfo,
  printedBy,
  printDate,
}) {
  const [busy, setBusy] = useState(false);

  async function handleDownload() {
    setBusy(true);
    try {
      await onDownload();
    } finally {
      setBusy(false);
    }
  }

  const th = "px-2 py-2 text-[10px] font-bold uppercase text-blue-900";
  const td = "px-2 py-1.5";
  const tdr = `${td} text-right tabular-nums`;

  return (
    <div
      className="fixed inset-0 z-[300] overflow-y-auto bg-slate-900/70 p-3 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Print preview"
    >
      <div className="mx-auto max-w-[1180px]">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleDownload}
            disabled={busy || !printedBy}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-blue-700 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {busy ? "Preparing PDF..." : "Download PDF"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-blue-200 bg-white px-5 py-2.5 text-sm font-bold text-blue-700 shadow transition hover:bg-blue-50"
          >
            Close
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <article className="overflow-hidden border-t-4 border-t-blue-500 bg-white p-5 text-slate-800 shadow-2xl sm:p-8">
          {/* Header */}
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-3">
            <p className="font-serif text-base font-bold text-blue-900">Golden Lake ERP</p>
            <div className="text-center">
              <h2 className="font-serif text-2xl font-bold text-blue-900">Inventory Profit Margin</h2>
              <div className="mx-auto mt-2 h-0.5 w-10 bg-amber-500" />
              <span className="mt-3 inline-block rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[9px] font-bold tracking-[0.2em] text-blue-700">
                PROFIT MARGIN REPORT
              </span>
            </div>
            <div className="text-xs text-slate-600 sm:text-right">
              <p>Printed by: {printedBy || "..."}</p>
              <p>Print Date: {printDate}</p>
            </div>
          </div>

          <hr className="my-5 border-slate-200" />

          {/* Info boxes */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="overflow-hidden rounded-lg border border-blue-100 bg-blue-50/40">
              <h3 className="bg-blue-100/70 px-4 py-2.5 font-serif text-sm font-bold text-blue-900">
                Report Period:
              </h3>
              <dl className="space-y-1.5 px-4 py-3 text-xs">
                {[["Date Range:", period], ...filterInfo].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-bold text-slate-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="overflow-hidden rounded-lg border border-blue-100 bg-blue-50/40">
              <h3 className="bg-blue-100/70 px-4 py-2.5 font-serif text-sm font-bold text-blue-900">
                Summary:
              </h3>
              <dl className="space-y-1.5 px-4 py-3 text-xs">
                {[
                  ["Total Rows:", fmtQty(rowCount)],
                  ["Customers:", fmtQty(groups.length)],
                  ["Total Sales:", fmtAmt(totals.invoice_amount)],
                  ["Total Cost:", fmtAmt(totals.cost_amount)],
                  ["Gross Profit:", fmtAmt(totals.profit)],
                  ["Margin %:", fmtPct(totals.margin)],
                ].map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-bold text-slate-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>

          <p className="mb-2 mt-6 text-[10px] font-bold tracking-[0.2em] text-blue-700">
            PROFIT MARGIN DETAIL
          </p>

          {/* Detail table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b-2 border-blue-300 bg-blue-100/70">
                  <th className={th}>Customer</th>
                  <th className={th}>Transaction No.</th>
                  <th className={th}>Date</th>
                  <th className={th}>Location</th>
                  <th className={th}>Item Name</th>
                  <th className={th}>Description</th>
                  <th className={th}>UOM</th>
                  <th className={`${th} text-right`}>Qty</th>
                  <th className={`${th} text-right`}>Cost Rate</th>
                  <th className={`${th} text-right`}>Last Rcv. Rate</th>
                  <th className={`${th} text-right`}>Cost Amount</th>
                  <th className={`${th} text-right`}>Inv. Rate</th>
                  <th className={`${th} text-right`}>Last Sale Rate</th>
                  <th className={`${th} text-right`}>Invoice Amount</th>
                  <th className={`${th} text-right`}>Profit</th>
                  <th className={`${th} text-right`}>Profit %</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <PreviewGroup key={g.customer} g={g} td={td} tdr={tdr} />
                ))}
                <tr className="border-t-2 border-blue-300 bg-blue-100 font-bold text-blue-900">
                  <td className={td} colSpan={7}>Report Total:</td>
                  <td className={tdr}>{fmtQty(totals.quantity)}</td>
                  <td className={td} />
                  <td className={td} />
                  <td className={tdr}>{fmtAmt(totals.cost_amount)}</td>
                  <td className={td} />
                  <td className={td} />
                  <td className={tdr}>{fmtAmt(totals.invoice_amount)}</td>
                  <td className={tdr}>{fmtAmt(totals.profit)}</td>
                  <td className={tdr}>{fmtPct(totals.margin)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {totals.missing > 0 && (
            <p className="mt-3 text-[11px] italic text-amber-700">
              Note: {totals.missing} line(s) have no cost. They are included in sales but left out of cost,
              profit and margin.
            </p>
          )}

          <p className="mt-6 text-center text-[10px] text-slate-400">
            Golden Lake ERP &mdash; Inventory Profit Margin
          </p>
        </article>
      </div>
    </div>
  );
}

function PreviewGroup({ g, td, tdr }) {
  return (
    <>
      {g.rows.map((r, i) => (
        <tr key={`${r.doc_type}-${r.transaction_number}-${r.item_name}-${i}`} className="border-b border-slate-200">
          <td className={td}>{r.customer}</td>
          <td className={td}>
            {r.transaction_number}
            {r.doc_type === "Return" ? " (Return)" : ""}
          </td>
          <td className={`${td} whitespace-nowrap`}>{displayDate(r.transaction_date)}</td>
          <td className={td}>{r.location}</td>
          <td className={td}>{r.item_name}</td>
          <td className={td}>{r.description || "-"}</td>
          <td className={td}>{r.uom || "-"}</td>
          <td className={tdr}>{fmtQty(r.quantity)}</td>
          <td className={tdr}>{r.cost_missing ? <span className="text-amber-700">No cost</span> : fmtAmt(r.cost_rate)}</td>
          <td className={tdr}>{fmtRate(r.last_receive_rate)}</td>
          <td className={tdr}>{r.cost_missing ? <span className="text-amber-700">No cost</span> : fmtAmt(r.cost_amount)}</td>
          <td className={tdr}>{fmtAmt(r.invoice_rate)}</td>
          <td className={tdr}>{fmtRate(r.last_sale_rate)}</td>
          <td className={tdr}>{fmtAmt(r.invoice_amount)}</td>
          <td className={`${tdr} ${r.profit !== null && r.profit < 0 ? "text-red-600" : ""}`}>
            {r.cost_missing ? "-" : fmtAmt(r.profit)}
          </td>
          <td className={`${tdr} ${r.margin !== null && r.margin < 0 ? "text-red-600" : ""}`}>{fmtPct(r.margin)}</td>
        </tr>
      ))}
      <tr className="border-b border-slate-200 bg-blue-50 font-bold text-blue-900">
        <td className={td} colSpan={7}>Customer Total:</td>
        <td className={tdr}>{fmtQty(g.totals.quantity)}</td>
        <td className={td} />
        <td className={td} />
        <td className={tdr}>{fmtAmt(g.totals.cost_amount)}</td>
        <td className={td} />
        <td className={td} />
        <td className={tdr}>{fmtAmt(g.totals.invoice_amount)}</td>
        <td className={tdr}>{fmtAmt(g.totals.profit)}</td>
        <td className={tdr}>{fmtPct(g.totals.margin)}</td>
      </tr>
    </>
  );
}