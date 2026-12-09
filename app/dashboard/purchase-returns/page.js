"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  FileText,
  Lock,
  Plus,
  RotateCcw,
  Save,
  X,
} from "lucide-react";

const PERMISSION_KEY = "purchase_returns";

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10 dark:disabled:bg-slate-800/60";

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

function money(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function api(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || `Request failed (HTTP ${response.status}).`,
    );
  }

  return data;
}

function SectionHeading({ number, title, subtitle, tone = "blue", right }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    indigo:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    emerald:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  };

  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${
            tones[tone] || tones.blue
          }`}
        >
          {number}
        </span>
        <div>
          <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      {right}
    </div>
  );
}

function Field({ label, className = "", children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

export default function PurchaseReturnPage() {
  const [permissions, setPermissions] = useState({
    can_view: false,
    can_create: false,
  });
  const [permissionsLoading, setPermissionsLoading] = useState(true);

  const [invoices, setInvoices] = useState([]);
  const [purchaseId, setPurchaseId] = useState("");
  const [returnDate, setReturnDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [invoice, setInvoice] = useState(null);
  const [lines, setLines] = useState([]);
  const [returnQty, setReturnQty] = useState({});
  const [notes, setNotes] = useState("");
  const [savedReturns, setSavedReturns] = useState([]);
  const [loadingReturns, setLoadingReturns] = useState(false);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ------------------------------------------------------------
  // Permissions (reads the permission from the list correctly)
  // ------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;

    async function loadPermissions() {
      try {
        const res = await fetch(
          `/api/permissions/current?permissionKey=${PERMISSION_KEY}`,
          { cache: "no-store" },
        );
        const data = await res.json();
        if (!res.ok || data.success === false) throw new Error();

        const raw = data.permission ?? data.permissions ?? data;
        const permission = Array.isArray(raw)
          ? raw.find((p) => p.permission_key === PERMISSION_KEY) || {}
          : raw;

        if (!cancelled) {
          setPermissions({
            can_view:
              permission.can_view === true || permission.can_view === "true",
            can_create:
              permission.can_create === true ||
              permission.can_create === "true",
          });
        }
      } catch {
        if (!cancelled) setPermissions({ can_view: false, can_create: false });
      } finally {
        if (!cancelled) setPermissionsLoading(false);
      }
    }

    loadPermissions();
    return () => {
      cancelled = true;
    };
  }, []);

  // ------------------------------------------------------------
  // Approved purchase invoices (Purchase No. dropdown)
  // ------------------------------------------------------------
  const loadInvoices = useCallback(async () => {
    try {
      const data = await api("/api/purchase-returns");
      setInvoices(Array.isArray(data.invoices) ? data.invoices : []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  // Saved purchase returns (history)
  const loadReturns = useCallback(async () => {
    setLoadingReturns(true);
    try {
      const data = await api("/api/purchase-returns?list=1");
      setSavedReturns(Array.isArray(data.returns) ? data.returns : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingReturns(false);
    }
  }, []);

  useEffect(() => {
    if (permissions.can_view) {
      loadInvoices();
      loadReturns();
    }
  }, [permissions.can_view, loadInvoices, loadReturns]);

  function resetForm() {
    setPurchaseId("");
    setInvoice(null);
    setLines([]);
    setReturnQty({});
    setNotes("");
    setReturnDate(new Date().toISOString().slice(0, 10));
  }

  async function handlePurchaseChange(value) {
    setPurchaseId(value);
    setInvoice(null);
    setLines([]);
    setReturnQty({});
    setError("");
    setMessage("");

    if (!value) return;

    setLoadingInvoice(true);
    try {
      const data = await api(`/api/purchase-returns?id=${value}`);
      setInvoice(data.invoice);
      setLines(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingInvoice(false);
    }
  }

  function handleQtyChange(line, value) {
    const available = Number(line.quantity) - Number(line.returned_quantity);

    if (value === "") {
      setReturnQty((prev) => ({ ...prev, [line.purchase_item_id]: "" }));
      return;
    }

    let number = Number(value);
    if (!Number.isFinite(number) || number < 0) number = 0;
    if (number > available) number = available;

    setReturnQty((prev) => ({
      ...prev,
      [line.purchase_item_id]: String(number),
    }));
  }

  // ------------------------------------------------------------
  // Calculations (amounts are scaled in proportion to quantity)
  // ------------------------------------------------------------
  const rows = useMemo(
    () =>
      lines.map((line) => {
        const qty = Number(line.quantity);
        const unit = Number(line.unit_cost);
        const discount = Number(line.discount);
        const tax = Number(line.tax);
        const gross = qty * unit;
        const rq = Number(returnQty[line.purchase_item_id] || 0);
        const ratio = qty > 0 ? rq / qty : 0;

        return {
          ...line,
          gross,
          discountPct: gross > 0 ? (discount / gross) * 100 : 0,
          taxPct: gross - discount > 0 ? (tax / (gross - discount)) * 100 : 0,
          available: qty - Number(line.returned_quantity),
          rq,
          returnGross: rq * unit,
          returnTax: tax * ratio,
          returnNet: rq * unit - discount * ratio + tax * ratio,
        };
      }),
    [lines, returnQty],
  );

  const totals = useMemo(() => {
    const ret = rows.reduce(
      (acc, r) => ({
        gross: acc.gross + r.returnGross,
        tax: acc.tax + r.returnTax,
        net: acc.net + r.returnNet,
      }),
      { gross: 0, tax: 0, net: 0 },
    );

    return {
      retGross: ret.gross,
      retAmount: ret.net - ret.tax,
      retTax: ret.tax,
      retNet: ret.net,
      invGross: Number(invoice?.subtotal || 0),
      invAmount: Number(invoice?.total_amount || 0) - Number(invoice?.tax || 0),
      invTax: Number(invoice?.tax || 0),
      invNet: Number(invoice?.total_amount || 0),
    };
  }, [rows, invoice]);

  // ------------------------------------------------------------
  // Save
  // ------------------------------------------------------------
  async function handleSave() {
    setError("");
    setMessage("");

    const items = rows
      .filter((r) => r.rq > 0)
      .map((r) => ({
        purchaseItemId: r.purchase_item_id,
        returnQuantity: r.rq,
      }));

    if (!purchaseId) return setError("Select a purchase no.");
    if (!items.length)
      return setError("Enter a return quantity for at least one product.");

    setSaving(true);
    try {
      const data = await api("/api/purchase-returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purchaseId: Number(purchaseId),
          returnDate,
          notes,
          items,
        }),
      });

      setMessage(
        `${data.message} Return No: ${data.purchaseReturn?.return_number || ""}`,
      );
      resetForm();
      loadReturns();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // ------------------------------------------------------------
  // Loading / access states
  // ------------------------------------------------------------
  if (permissionsLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
      </div>
    );
  }

  if (!permissions.can_view) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 dark:bg-slate-950">
        <div className="mx-auto max-w-2xl rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm dark:border-red-900 dark:bg-slate-900">
          <Lock className="mx-auto mb-3 h-10 w-10 text-red-500" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Access Denied
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            You do not have permission to view Purchase Returns. Please contact
            your administrator if you need access.
          </p>
        </div>
      </div>
    );
  }

  const canSave =
    permissions.can_create && !saving && rows.some((r) => r.rq > 0);

  const thClass =
    "whitespace-nowrap px-4 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

  const summaryRow = (label, value) => (
    <div
      key={label}
      className="flex justify-between gap-3 text-slate-600 dark:text-slate-300"
    >
      <span>{label}</span>
      <span className="font-semibold text-slate-900 dark:text-white">
        {money(value)}
      </span>
    </div>
  );

  return (
    <div className="purchase-returns-page erp-listing-bg min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8">
      <style jsx global>{`
        .purchase-returns-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .purchase-returns-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(30, 64, 175, 0.14),
              transparent 28rem
            ),
            #020617;
          color: #e2e8f0;
          color-scheme: dark;
        }

        .purchase-returns-page * {
          box-sizing: border-box;
        }

        .purchase-returns-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .purchase-returns-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .purchase-returns-page input:not(:disabled):not([readonly]),
        .purchase-returns-page select:not(:disabled),
        .purchase-returns-page textarea:not(:disabled):not([readonly]) {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"]
          .purchase-returns-page
          input:not(:disabled):not([readonly]),
        html[data-theme="dark"] .purchase-returns-page select:not(:disabled),
        html[data-theme="dark"]
          .purchase-returns-page
          textarea:not(:disabled):not([readonly]) {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .purchase-returns-page input::placeholder,
        html[data-theme="dark"] .purchase-returns-page textarea::placeholder {
          color: #94a3b8;
        }

        .purchase-returns-page input:focus,
        .purchase-returns-page select:focus,
        .purchase-returns-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .purchase-returns-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .purchase-returns-page th {
          white-space: nowrap;
        }
      `}</style>

      {/* PAGE HEADER */}
      <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
            Purchase Management
          </div>

          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Purchase Return
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
            Return products to suppliers against approved purchase invoices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/dashboard/purchase-invoices"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
          >
            Supplier RMA
          </Link>

          {permissions.can_create && (
            <Link
              href="/dashboard/purchase-returns/manual"
              className={primaryButton}
            >
              <Plus className="h-4 w-4" />
              Manual Return
            </Link>
          )}
        </div>
      </div>

      {/* FEEDBACK */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span className="min-w-0 flex-1 pt-0.5">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="rounded-lg p-1 hover:bg-red-100 dark:hover:bg-red-900/60"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {message && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span className="min-w-0 flex-1 pt-0.5">{message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* RETURN FORM CARD */}
      <div className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        {/* Header card */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <RotateCcw className="h-6 w-6" />
            </div>

            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Create Purchase Return
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Select an approved purchase invoice, then enter the quantities
                to return.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              resetForm();
              setError("");
              setMessage("");
            }}
            className={secondaryButton}
          >
            Cancel
          </button>
        </div>

        {/* 01 RETURN INFORMATION */}
        <section>
          <SectionHeading
            number="01"
            title="Return Information"
            subtitle="Purchase invoice, return date, and supplier."
          />

          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Purchase No. *">
              <select
                className={inputClass}
                value={purchaseId}
                onChange={(e) => handlePurchaseChange(e.target.value)}
              >
                <option value="">Select...</option>
                {invoices.map((inv) => (
                  <option key={inv.purchase_id} value={inv.purchase_id}>
                    {inv.purchase_number}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Return Date">
              <input
                type="date"
                className={inputClass}
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
              />
            </Field>

            <Field label="Supplier">
              <input
                className={inputClass}
                value={invoice?.supplier_name || ""}
                placeholder="Select..."
                disabled
                readOnly
              />
            </Field>

            <Field label="Invoice Date">
              <input
                className={inputClass}
                value={formatDate(invoice?.purchase_date)}
                disabled
                readOnly
              />
            </Field>

            <Field label="Invoice No">
              <input
                className={inputClass}
                value={invoice?.purchase_number || ""}
                disabled
                readOnly
              />
            </Field>
          </div>
        </section>

        {/* 02 RETURN ITEMS */}
        <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
          <SectionHeading
            number="02"
            title="Return Items"
            subtitle="Enter the return quantity for each product."
            tone="indigo"
          />

          {!purchaseId ? (
            <div className="rounded-2xl border border-slate-200 px-4 py-12 text-center dark:border-slate-700">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                <ClipboardList className="h-6 w-6" />
              </div>

              <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                No purchase invoice selected
              </p>

              <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                Choose a Purchase No. above to load its products.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
              <table className="w-full min-w-[960px] text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className={thClass}>Product</th>
                    <th className={thClass}>Warehouse</th>
                    <th className={`${thClass} !text-right`}>Quantity</th>
                    <th className={`${thClass} !text-right`}>Returned</th>
                    <th className={`${thClass} !text-right`}>Return Qty</th>
                    <th className={`${thClass} !text-right`}>Rate</th>
                    <th className={`${thClass} !text-right`}>Discount %</th>
                    <th className={`${thClass} !text-right`}>Sales Tax %</th>
                    <th className={`${thClass} !text-right`}>Net Amount</th>
                    <th className={`${thClass} !text-right`}>
                      Return Net Amount
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loadingInvoice ? (
                    <tr>
                      <td colSpan={10} className="px-3 py-12 text-center">
                        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-3 py-14 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                          <ClipboardList className="h-6 w-6" />
                        </div>
                        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                          No products to display. Please select a purchase no.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr
                        key={r.purchase_item_id}
                        className="text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold">
                            {r.product_name || "—"}
                          </div>
                          {r.sku && (
                            <div className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                              {r.sku}
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300">
                          {invoice?.warehouse_name || "—"}
                        </td>

                        <td className="px-4 py-3 text-right">
                          {Number(r.quantity)}
                        </td>

                        <td className="px-4 py-3 text-right">
                          {Number(r.returned_quantity)}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <input
                            type="number"
                            min="0"
                            max={r.available}
                            step="any"
                            disabled={
                              r.available <= 0 || !permissions.can_create
                            }
                            className={`${inputClass} ml-auto w-28 text-right`}
                            value={returnQty[r.purchase_item_id] ?? ""}
                            placeholder={r.available <= 0 ? "Done" : "0"}
                            onChange={(e) => handleQtyChange(r, e.target.value)}
                          />
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          {money(r.unit_cost)}
                        </td>

                        <td className="px-4 py-3 text-right">
                          {r.discountPct.toFixed(2)}
                        </td>

                        <td className="px-4 py-3 text-right">
                          {r.taxPct.toFixed(2)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          {money(r.line_total)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900 dark:text-white">
                          {money(r.returnNet)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 03 NOTES AND SUMMARY */}
        <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
          <SectionHeading
            number="03"
            title="Notes and Summary"
            subtitle="Add an optional reason and review the return totals."
            tone="emerald"
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
            <Field label="Notes">
              <textarea
                rows={5}
                className={inputClass}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Reason for return (optional)"
              />
            </Field>

            <div className="space-y-4">
              {/* Return values */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h4 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <RotateCcw className="h-4 w-4 text-blue-600 dark:text-blue-300" />
                    Return Summary
                  </h4>
                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    PKR
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  {summaryRow("Return Gross Amount", totals.retGross)}
                  {summaryRow("Amount", totals.retAmount)}
                  {summaryRow("Tax Amount", totals.retTax)}

                  <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Return Net Amount
                      </span>
                      <span className="break-all text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                        {money(totals.retNet)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Invoice values */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h4 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
                    <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-300" />
                    Purchase Invoice Values
                  </h4>
                </div>

                <div className="space-y-3 text-sm">
                  {summaryRow("Total Gross Amount", totals.invGross)}
                  {summaryRow("Amount", totals.invAmount)}
                  {summaryRow("Tax Amount", totals.invTax)}

                  <div className="flex items-center justify-between gap-3 border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Total Net Amount
                    </span>
                    <span className="break-all font-extrabold text-slate-900 dark:text-white">
                      {money(totals.invNet)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Fields marked with * are required.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setError("");
                setMessage("");
              }}
              className={secondaryButton}
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={!canSave}
              className={`${primaryButton} min-w-[170px]`}
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save Return
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* SAVED RETURNS (shown until a purchase no. is selected) */}
      {!purchaseId && (
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Saved Purchase Returns
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Browse the purchase returns already recorded.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {savedReturns.length} records
            </span>
          </div>

          <div className="w-full overflow-x-auto [scrollbar-width:thin]">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className={`${thClass} !px-5 !py-4`}>Return No</th>
                  <th className={`${thClass} !px-5 !py-4`}>Date</th>
                  <th className={`${thClass} !px-5 !py-4`}>Source</th>
                  <th className={`${thClass} !px-5 !py-4`}>Vendor</th>
                  <th className={`${thClass} !px-5 !py-4`}>Purchase No</th>
                  <th className={`${thClass} !px-5 !py-4`}>Location</th>
                  <th className={`${thClass} !px-5 !py-4`}>Reference</th>
                  <th className={`${thClass} !px-5 !py-4`}>Type</th>
                  <th className={`${thClass} !px-5 !py-4 !text-right`}>
                    Amount
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loadingReturns ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-16 text-center">
                      <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
                    </td>
                  </tr>
                ) : savedReturns.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-16 text-center">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        <ClipboardList className="h-7 w-7" />
                      </div>
                      <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                        No purchase returns saved yet
                      </p>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Select a purchase no. or use Manual Return.
                      </p>
                    </td>
                  </tr>
                ) : (
                  savedReturns.map((r) => (
                    <tr
                      key={r.purchase_return_id}
                      className="text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                    >
                      <td className="whitespace-nowrap px-5 py-4 font-extrabold text-blue-700 dark:text-blue-300">
                        {r.return_number}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {formatDate(r.return_date)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        {r.is_manual ? (
                          <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Manual
                          </span>
                        ) : (
                          <span className="inline-flex rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            Purchase Invoice
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-semibold">
                        {r.supplier_name || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {r.purchase_number || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {r.warehouse_name || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {r.reference_no || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {r.is_manual
                          ? r.return_type === "CASH"
                            ? "Cash"
                            : "Credit"
                          : "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                        {money(r.net_amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
            <span>
              Showing {savedReturns.length} return
              {savedReturns.length === 1 ? "" : "s"}
            </span>
            <span>Amounts displayed in PKR format.</span>
          </div>
        </section>
      )}
    </div>
  );
}
