"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Lock, Plus, RotateCcw, Save, X } from "lucide-react";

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

async function api(url, options) {
  const response = await fetch(url, { cache: "no-store", ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || `Request failed (HTTP ${response.status}).`,
    );
  }
  return data;
}

// Keeps only digits and a single decimal point (for typed price / percent fields)
function decimalOnly(value) {
  const cleaned = String(value).replace(/[^0-9.]/g, "");
  const [whole, ...rest] = cleaned.split(".");
  return rest.length ? `${whole}.${rest.join("")}` : whole;
}

function selectAll(event) {
  event.target.select();
}

let lineCounter = 0;
function newLine() {
  lineCounter += 1;
  return {
    key: `line-${lineCounter}`,
    productId: "",
    description: "",
    quantity: "1",
    unitCost: "0",
    discountPct: "0",
    taxPct: "0",
  };
}

function Field({ label, className = "", children }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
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

export default function ManualPurchaseReturnPage() {
  const [permissions, setPermissions] = useState({
    can_view: false,
    can_create: false,
  });
  const [permissionsLoading, setPermissionsLoading] = useState(true);

  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [stockRows, setStockRows] = useState([]);

  const [supplierId, setSupplierId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");
  const [returnDate, setReturnDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [referenceNo, setReferenceNo] = useState("");
  const [memo, setMemo] = useState("");
  const [returnType, setReturnType] = useState("CREDIT");
  const [lines, setLines] = useState(() => [newLine()]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Permissions (reads the permission from the list correctly)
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

  // Vendors, items, locations and stock balances
  useEffect(() => {
    if (!permissions.can_view) return;
    let cancelled = false;

    async function loadLookups() {
      try {
        const [s, p, w, st] = await Promise.all([
          api("/api/suppliers"),
          api("/api/products"),
          api("/api/warehouses"),
          api("/api/stock"),
        ]);
        if (cancelled) return;

        setSuppliers((s.suppliers || []).filter((x) => x.is_active !== false));
        setProducts((p.products || []).filter((x) => x.is_active !== false));
        const activeWarehouses = (w.warehouses || []).filter(
          (x) => x.is_active !== false,
        );
        setWarehouses(activeWarehouses);
        setStockRows(st.stock || []);
        setWarehouseId(
          (current) =>
            current ||
            (activeWarehouses[0]
              ? String(activeWarehouses[0].warehouse_id)
              : ""),
        );
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    loadLookups();
    return () => {
      cancelled = true;
    };
  }, [permissions.can_view]);

  const productById = useMemo(
    () => new Map(products.map((p) => [String(p.product_id), p])),
    [products],
  );

  function balanceFor(productId) {
    if (!productId || !warehouseId) return null;
    return stockRows
      .filter(
        (r) =>
          String(r.product_id) === String(productId) &&
          String(r.warehouse_id) === String(warehouseId),
      )
      .reduce((sum, r) => sum + Number(r.quantity || 0), 0);
  }

  function updateLine(key, patch) {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  }

  function handleProductChange(key, productId) {
    const product = productById.get(String(productId));
    updateLine(key, {
      productId,
      description: product ? product.product_name : "",
      unitCost: product ? String(Number(product.cost_price || 0)) : "0",
    });
  }

  const computed = useMemo(
    () =>
      lines.map((l) => {
        const qty = Number(l.quantity) || 0;
        const unit = Number(l.unitCost) || 0;
        const gross = qty * unit;
        const discount = (gross * (Number(l.discountPct) || 0)) / 100;
        const amount = gross - discount;
        const tax = (amount * (Number(l.taxPct) || 0)) / 100;
        return { amount, tax, total: amount + tax };
      }),
    [lines],
  );

  const summary = useMemo(
    () =>
      computed.reduce(
        (acc, c) => ({
          totalAmount: acc.totalAmount + c.amount,
          taxAmount: acc.taxAmount + c.tax,
          grossAmount: acc.grossAmount + c.total,
        }),
        { totalAmount: 0, taxAmount: 0, grossAmount: 0 },
      ),
    [computed],
  );
  // Quantity requested per product across all lines (a product may appear twice)
  const requestedByProduct = useMemo(() => {
    const map = new Map();
    for (const l of lines) {
      if (!l.productId) continue;
      map.set(
        String(l.productId),
        (map.get(String(l.productId)) || 0) + (Number(l.quantity) || 0),
      );
    }
    return map;
  }, [lines]);

  function isOverStock(productId) {
    const balance = balanceFor(productId);
    if (balance === null) return false;
    return (requestedByProduct.get(String(productId)) || 0) > balance;
  }
  function resetForm() {
    setSupplierId("");
    setReferenceNo("");
    setMemo("");
    setReturnType("CREDIT");
    setReturnDate(new Date().toISOString().slice(0, 10));
    setLines([newLine()]);
  }

  async function handleCreate() {
    setError("");
    setMessage("");

    if (!supplierId) return setError("Select a vendor.");
    if (!warehouseId) return setError("Select a location.");

    const items = lines.filter((l) => l.productId);
    if (!items.length) return setError("Add at least one item line.");
    if (items.some((l) => !(Number(l.quantity) > 0))) {
      return setError("Quantity must be greater than zero on every line.");
    }
    if (summary.grossAmount <= 0)
      return setError("Return total must be greater than zero.");

    for (const l of items) {
      if (isOverStock(l.productId)) {
        const name =
          productById.get(String(l.productId))?.product_name || "item";
        return setError(
          `Return quantity for "${name}" (${requestedByProduct.get(String(l.productId))}) cannot exceed the available stock (${balanceFor(l.productId)}) at the selected location.`,
        );
      }
    }

    setSaving(true);
    try {
      const data = await api("/api/purchase-returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manual: true,
          supplierId: Number(supplierId),
          warehouseId: Number(warehouseId),
          returnDate,
          returnType,
          referenceNo,
          notes: memo,
          items: items.map((l) => ({
            productId: Number(l.productId),
            description: l.description,
            uom: productById.get(String(l.productId))?.unit || null,
            quantity: Number(l.quantity),
            unitCost: Number(l.unitCost),
            discountPct: Number(l.discountPct || 0),
            taxPct: Number(l.taxPct || 0),
          })),
        }),
      });

      setMessage(
        `${data.message} Return No: ${data.purchaseReturn?.return_number || ""}`,
      );
      resetForm();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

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

  const thClass =
    "whitespace-nowrap px-3 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

  const createDisabled = !permissions.can_create || saving;

  return (
    <div className="manual-purchase-return-page min-h-screen space-y-6 bg-slate-50/70 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8">
      <style jsx global>{`
        .manual-purchase-return-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f8fafc;
        }

        html[data-theme="dark"] .manual-purchase-return-page {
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

        .manual-purchase-return-page * {
          box-sizing: border-box;
        }

        .manual-purchase-return-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .manual-purchase-return-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .manual-purchase-return-page
          input:not(:disabled):not([readonly]):not([type="radio"]),
        .manual-purchase-return-page select:not(:disabled) {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"]
          .manual-purchase-return-page
          input:not(:disabled):not([readonly]):not([type="radio"]),
        html[data-theme="dark"]
          .manual-purchase-return-page
          select:not(:disabled) {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"]
          .manual-purchase-return-page
          input::placeholder {
          color: #94a3b8;
        }

        .manual-purchase-return-page input:not([type="radio"]):focus,
        .manual-purchase-return-page select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .manual-purchase-return-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .manual-purchase-return-page th {
          white-space: nowrap;
        }
      `}</style>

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

      <div className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        {/* HEADER CARD */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <RotateCcw className="h-6 w-6" />
            </div>

            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Manual Purchase Return
              </h1>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Enter the return details and add the items to return to the
                vendor.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                Return No.
              </span>
              <span className="text-slate-900 dark:text-white">
                TO BE GENERATED
              </span>
            </span>

            <Link
              href="/dashboard/purchase-returns"
              className={secondaryButton}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
          </div>
        </div>

        {/* 01 TRANSACTION INFORMATION */}
        <section>
          <SectionHeading
            number="01"
            title="Transaction Information"
            subtitle="Date, vendor, location, and return type."
          />

          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Transaction Date *">
              <input
                type="date"
                className={inputClass}
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
              />
            </Field>

            <Field label="Vendor *">
              <select
                className={inputClass}
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
              >
                <option value="">Select vendor...</option>
                {suppliers.map((s) => (
                  <option key={s.supplier_id} value={s.supplier_id}>
                    {s.supplier_code ? `${s.supplier_code} - ` : ""}
                    {s.supplier_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="From Location *">
              <select
                className={inputClass}
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
              >
                <option value="">Select location...</option>
                {warehouses.map((w) => (
                  <option key={w.warehouse_id} value={w.warehouse_id}>
                    {w.warehouse_code} - {w.warehouse_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Return Type *">
              <div className="flex h-[42px] items-center gap-6 text-sm text-slate-800 dark:text-slate-200">
                {["CASH", "CREDIT"].map((t) => (
                  <label
                    key={t}
                    className="flex cursor-pointer items-center gap-2"
                  >
                    <input
                      type="radio"
                      name="returnType"
                      checked={returnType === t}
                      onChange={() => setReturnType(t)}
                      className="h-4 w-4 accent-blue-600"
                    />
                    <span className={returnType === t ? "font-semibold" : ""}>
                      {t === "CASH" ? "Cash" : "Credit"}
                    </span>
                  </label>
                ))}
              </div>
            </Field>

            <Field label="Reference No">
              <input
                className={inputClass}
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Reference number"
              />
            </Field>

            <Field label="Memo">
              <input
                className={inputClass}
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                placeholder="Optional memo"
              />
            </Field>
          </div>
        </section>

        {/* 02 ITEM LINES */}
        <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
          <SectionHeading
            number="02"
            title="Item Lines"
            subtitle="Add the items being returned, with quantity and price."
            tone="indigo"
          />

          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {lines.length} line{lines.length === 1 ? "" : "s"}
            </p>

            <button
              type="button"
              onClick={() => setLines((prev) => [...prev, newLine()])}
              className={`${secondaryButton} !px-3 !py-2 !text-xs`}
            >
              <Plus className="h-4 w-4" />
              Add Row
            </button>
          </div>

          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className={thClass}>Item Name</th>
                  <th className={thClass}>Item Description</th>
                  <th className={`${thClass} !text-right`}>Item Balance</th>
                  <th className={thClass}>UOM</th>
                  <th className={`${thClass} !text-right`}>Quantity</th>
                  <th className={`${thClass} !text-right`}>Unit Price</th>
                  <th className={`${thClass} !text-right`}>Discount %</th>
                  <th className={`${thClass} !text-right`}>Amount</th>
                  <th className={`${thClass} !text-right`}>Tax %</th>
                  <th className={`${thClass} !text-right`}>Tax Amount</th>
                  <th className={`${thClass} !text-right`}>Gross Amount</th>
                  <th className={`${thClass} !text-center`}>Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {lines.map((l, i) => {
                  const product = productById.get(String(l.productId));
                  const balance = balanceFor(l.productId);
                  const c = computed[i];
                  const over = isOverStock(l.productId);

                  return (
                    <tr
                      key={l.key}
                      className="align-middle text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/60"
                    >
                      <td className="px-3 py-3">
                        <select
                          className={`${inputClass} min-w-[200px]`}
                          value={l.productId}
                          onChange={(e) =>
                            handleProductChange(l.key, e.target.value)
                          }
                        >
                          <option value="">Select item...</option>
                          {products.map((p) => (
                            <option key={p.product_id} value={p.product_id}>
                              {p.sku} - {p.product_name}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-3 py-3">
                        <input
                          className={`${inputClass} min-w-[170px]`}
                          value={l.description}
                          onChange={(e) =>
                            updateLine(l.key, { description: e.target.value })
                          }
                        />
                      </td>

                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {balance === null ? "—" : balance}
                      </td>

                      <td className="whitespace-nowrap px-3 py-3 text-slate-600 dark:text-slate-300">
                        {product?.unit || "—"}
                      </td>

                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          className={`${
                            over
                              ? inputClass
                                  .replace("border-slate-200", "border-red-500")
                                  .replace(
                                    "focus:border-blue-500",
                                    "focus:border-red-500",
                                  )
                                  .replace(
                                    "focus:ring-blue-500/10",
                                    "focus:ring-red-500/10",
                                  )
                              : inputClass
                          } ml-auto w-28 text-right`}
                          value={l.quantity}
                          onFocus={selectAll}
                          onChange={(e) =>
                            updateLine(l.key, { quantity: e.target.value })
                          }
                        />

                        {over && (
                          <p className="mt-1 text-[11px] font-medium text-red-600 dark:text-red-400">
                            Exceeds stock
                          </p>
                        )}
                      </td>

                      <td className="px-3 py-3 text-right">
                        <input
                          type="text"
                          inputMode="decimal"
                          className={`${inputClass} ml-auto w-32 text-right`}
                          value={l.unitCost}
                          onFocus={selectAll}
                          onChange={(e) =>
                            updateLine(l.key, {
                              unitCost: decimalOnly(e.target.value),
                            })
                          }
                        />
                      </td>

                      <td className="px-3 py-3 text-right">
                        <input
                          type="text"
                          inputMode="decimal"
                          className={`${inputClass} ml-auto w-24 text-right`}
                          value={l.discountPct}
                          onFocus={selectAll}
                          onChange={(e) =>
                            updateLine(l.key, {
                              discountPct: decimalOnly(e.target.value),
                            })
                          }
                        />
                      </td>

                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {money(c.amount)}
                      </td>

                      <td className="px-3 py-3 text-right">
                        <input
                          type="text"
                          inputMode="decimal"
                          className={`${inputClass} ml-auto w-24 text-right`}
                          value={l.taxPct}
                          onFocus={selectAll}
                          onChange={(e) =>
                            updateLine(l.key, {
                              taxPct: decimalOnly(e.target.value),
                            })
                          }
                        />
                      </td>

                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {money(c.tax)}
                      </td>

                      <td className="whitespace-nowrap px-3 py-3 text-right font-bold text-slate-900 dark:text-white">
                        {money(c.total)}
                      </td>

                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          disabled={lines.length === 1}
                          onClick={() =>
                            setLines((prev) =>
                              prev.filter((x) => x.key !== l.key),
                            )
                          }
                          className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-950/50"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 03 SUMMARY */}
        <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
          <SectionHeading
            number="03"
            title="Summary"
            subtitle="Review the return totals before creating."
            tone="emerald"
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
              Item Balance shows current stock at the selected location. Saving
              records the return only; it does not change stock.
            </p>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Return Summary
                </h4>
                <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                  PKR
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                  <span>Total Amount</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {money(summary.totalAmount)}
                  </span>
                </div>

                <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                  <span>Tax Amount</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    +{money(summary.taxAmount)}
                  </span>
                </div>

                <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Gross Amount
                    </span>
                    <span className="break-all text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                      {money(summary.grossAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-400 dark:text-slate-500">
            Fields marked with * are required.
          </p>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/purchase-returns"
              className={secondaryButton}
            >
              Cancel
            </Link>

            <button
              type="button"
              onClick={handleCreate}
              disabled={createDisabled}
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
                  Create Return
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
