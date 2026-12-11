"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

function today() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const emptyItem = () => ({
  product_id: "",
  item_name: "",
  item_description: "",
  item_balance: 0,
  uom: "PCS",
  quantity: 1,
  unit_price: 0,
  tax_code: "",
  tax_rate: 0,
  memo: "",
});

const emptyQuickItem = () => ({
  search: "",
  quantity: "1",
  unitPrice: "0",
  tax: "0",
});

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const LINE_COLUMNS = [
  { key: "number", label: "#" },
  { key: "item_name", label: "Product" },
  { key: "quantity", label: "Quantity" },
  { key: "unit_price", label: "Unit Price" },
  { key: "amount", label: "Amount" },
  { key: "tax_rate", label: "Tax Rate (%)" },
  { key: "tax_amount", label: "Tax Amount" },
  { key: "gross_amount", label: "Line Total" },
  { key: "item_description", label: "Description" },
  { key: "item_balance", label: "Item Balance" },
  { key: "uom", label: "UOM" },
  { key: "tax_code", label: "Tax Code" },
  { key: "memo", label: "Memo" },
];

const DEFAULT_VISIBLE_COLUMNS = LINE_COLUMNS.reduce(
  (result, column) => ({
    ...result,
    [column.key]: true,
  }),
  {},
);

function calculateLine(line) {
  const quantity = Number(line.quantity || 0);
  const unitPrice = Number(line.unit_price || 0);
  const taxRate = Number(line.tax_rate || 0);

  const amount = Math.round(quantity * unitPrice * 100) / 100;

  const taxAmount = Math.round(amount * taxRate) / 100;

  return {
    ...line,
    amount,
    tax_amount: taxAmount,
    gross_amount: Math.round((amount + taxAmount) * 100) / 100,
  };
}

function calculateLineTotal({ quantity, unitPrice, tax }) {
  const amount = Number(quantity || 0) * Number(unitPrice || 0);

  const taxAmount = (amount * Number(tax || 0)) / 100;

  return Math.round((amount + taxAmount) * 100) / 100;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function Icon({ name, className = "h-4 w-4" }) {
  const paths = {
    truck: (
      <>
        <path d="M2 6h12v10H2z" />
        <path d="M14 9h4l4 4v3h-8" />
        <circle cx="7" cy="18" r="2" />
        <circle cx="17" cy="18" r="2" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
    plus: <path d="M12 5v14M5 12h14" />,
    back: <path d="M19 12H5m6-6-6 6 6 6" />,
    check: <path d="m5 12 4 4L19 6" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
  };

  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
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

function Field({ label, className = "", children }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export default function DeliveryChallanForm({ challanId = null }) {
  const router = useRouter();
  const editing = Boolean(challanId);

  const quickInputRef = useRef(null);
  const columnsMenuRef = useRef(null);

  const [lookups, setLookups] = useState({
    customers: [],
    warehouses: [],
    products: [],
    company: null,
  });

  const [form, setForm] = useState({
    transaction_date: today(),
    customer_id: "",
    warehouse_id: "",
    status: "APPROVED",
    subsidiary_name: "",
    department: "",
    challan_class: "Outbound Shipment",
    driver_name: "",
    driver_mobile_no: "",
    vehicle_no: "",
    project: "",
    reference_no: "",
    memo: "",
    currency: "PKR",
    exchange_rate: "1",
  });

  const [lines, setLines] = useState([]);

  const [quick, setQuick] = useState(emptyQuickItem());
  const [quickError, setQuickError] = useState("");

  const [transactionNumber, setTransactionNumber] = useState("TO BE GENERATED");

  const [activeTab, setActiveTab] = useState("Transaction Lines");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [columnsOpen, setColumnsOpen] = useState(false);

  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_VISIBLE_COLUMNS);

  // Close the column menu when clicking outside or pressing Escape.
  useEffect(() => {
    if (!columnsOpen) return;

    function handleOutsideClick(event) {
      if (
        columnsMenuRef.current &&
        !columnsMenuRef.current.contains(event.target)
      ) {
        setColumnsOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setColumnsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [columnsOpen]);

  // Load lookup data and existing challan when editing.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const lookupResponse = await fetch("/api/delivery-challans", {
          credentials: "same-origin",
          cache: "no-store",
        });

        const lookupData = await lookupResponse.json();

        if (!lookupResponse.ok || !lookupData.success) {
          throw new Error(lookupData.message || "Could not load form data.");
        }

        if (cancelled) return;

        const productList =
          lookupData.products ||
          lookupData.items ||
          lookupData.data?.products ||
          [];

        const normalizedProducts = productList
          .map((product) => ({
            ...product,

            product_id: String(product.product_id ?? product.id ?? ""),

            product_name:
              product.product_name ||
              product.item_name ||
              product.name ||
              product.description ||
              "",

            product_code:
              product.sku ||
              product.product_code ||
              product.item_code ||
              product.code ||
              "",

            description: product.description || product.item_description || "",

            sales_unit:
              product.sales_unit ||
              product.sale_unit ||
              product.unit ||
              product.uom ||
              "PCS",

            sale_price: Number(
              product.sale_price ??
                product.sales_price ??
                product.unit_price ??
                0,
            ),

            is_active: product.is_active !== false,
          }))
          .filter((product) => product.product_id && product.product_name);

        setLookups({
          customers: lookupData.customers || [],
          warehouses: lookupData.warehouses || [],
          products: normalizedProducts,
          company: lookupData.company || null,
        });

        setForm((previous) => ({
          ...previous,

          subsidiary_name:
            previous.subsidiary_name || lookupData.company?.company_name || "",

          currency:
            previous.currency === "PKR" && lookupData.company?.currency
              ? lookupData.company.currency
              : previous.currency,
        }));

        if (editing) {
          const response = await fetch(`/api/delivery-challans/${challanId}`, {
            credentials: "same-origin",
            cache: "no-store",
          });

          const result = await response.json();

          if (!response.ok || !result.success) {
            throw new Error(result.message || "Could not load challan.");
          }

          if (result.challan.status !== "DRAFT") {
            throw new Error("Only draft challans can be edited.");
          }

          if (result.challan.source_order_id) {
            throw new Error(
              "Sales Order-based challans cannot be edited through the manual form.",
            );
          }

          if (cancelled) return;

          const c = result.challan;

          setTransactionNumber(c.transaction_number || "TO BE GENERATED");

          setForm({
            transaction_date: String(c.transaction_date || today()).slice(
              0,
              10,
            ),

            customer_id: c.customer_id ? String(c.customer_id) : "",

            warehouse_id: c.warehouse_id ? String(c.warehouse_id) : "",

            status: c.status || "DRAFT",
            subsidiary_name: c.subsidiary_name || "",
            department: c.department || "",

            challan_class: c.challan_class || "Outbound Shipment",

            driver_name: c.driver_name || "",
            driver_mobile_no: c.driver_mobile_no || "",
            vehicle_no: c.vehicle_no || "",
            project: c.project || "",
            reference_no: c.reference_no || "",
            memo: c.memo || "",
            currency: c.currency || "PKR",
            exchange_rate: String(c.exchange_rate || 1),
          });

          setLines(
            (result.items || []).map((item) =>
              calculateLine({
                product_id: item.product_id ? String(item.product_id) : "",

                item_name: item.item_name || "",

                item_description: item.item_description || "",

                item_balance: Number(item.item_balance || 0),

                uom: item.uom || "PCS",

                quantity: Number(item.quantity || 1),

                unit_price: Number(item.unit_price || 0),

                tax_code: item.tax_code || "",

                tax_rate: Number(item.tax_rate || 0),

                memo: item.memo || "",
              }),
            ),
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Could not load the form.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [challanId, editing]);

  function change(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function setQuickField(name, value) {
    setQuick((previous) => ({
      ...previous,
      [name]: value,
    }));

    setQuickError("");
  }

  // Find a product from its SKU, code, or name.
  function findQuickProduct(searchValue) {
    const search = String(searchValue || "").trim();

    if (!search) return null;

    const normalizedSearch = search.toLowerCase();

    return (
      lookups.products.find((product) => {
        const fullLabel = product.product_code
          ? `${product.product_code} - ${product.product_name}`
          : product.product_name;

        return (
          fullLabel.toLowerCase() === normalizedSearch ||
          product.product_name.toLowerCase() === normalizedSearch ||
          product.product_code.toLowerCase() === normalizedSearch ||
          String(product.product_id) === search
        );
      }) || null
    );
  }

  function handleQuickProductChange(value) {
    setQuick((previous) => ({
      ...previous,
      search: value,
    }));

    setQuickError("");
  }

  // Add the product from the quick-add bar.
  function addQuickItem() {
    const product = findQuickProduct(quick.search);

    if (!product) {
      setQuickError("Please select a valid product from the product list.");

      quickInputRef.current?.focus();
      return;
    }

    const quantity = Number(quick.quantity);
    const unitPrice = Number(quick.unitPrice);
    const taxRate = Number(quick.tax);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setQuickError("Quantity must be greater than zero.");
      return;
    }

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setQuickError("Unit price cannot be negative.");
      return;
    }

    if (!Number.isFinite(taxRate) || taxRate < 0) {
      setQuickError("Tax rate cannot be negative.");
      return;
    }

    const newItem = calculateLine({
      ...emptyItem(),

      product_id: String(product.product_id),
      item_name: product.product_name,
      item_description: product.description || "",
      uom: product.sales_unit || "PCS",
      item_balance: Number(
        product.stock_quantity ??
          product.quantity_on_hand ??
          product.item_balance ??
          0,
      ),

      quantity,
      unit_price: unitPrice,
      tax_rate: taxRate,
    });

    setLines((previous) => [...previous, newItem]);

    setQuick(emptyQuickItem());
    setQuickError("");
    setError("");

    quickInputRef.current?.focus();
  }

  function handleQuickKeyDown(event) {
    if (event.key !== "Enter") return;

    event.preventDefault();
    addQuickItem();
  }

  // Update an existing product row.
  function updateLine(index, name, value) {
    setLines((previous) =>
      previous.map((line, lineIndex) => {
        if (lineIndex !== index) return line;

        const updated = {
          ...line,
          [name]: value,
        };

        if (name === "product_id") {
          const product = lookups.products.find(
            (item) => String(item.product_id) === String(value),
          );

          if (product) {
            updated.item_name = product.product_name;
            updated.item_description = product.description || "";

            updated.uom = product.sales_unit || "PCS";

            updated.unit_price = Number(product.sale_price || 0);

            updated.item_balance = Number(
              product.stock_quantity ??
                product.quantity_on_hand ??
                product.item_balance ??
                0,
            );
          } else {
            updated.item_name = "";
            updated.item_description = "";
            updated.uom = "PCS";
            updated.unit_price = 0;
            updated.item_balance = 0;
          }
        }

        return calculateLine(updated);
      }),
    );

    setError("");
  }

  function removeLine(index) {
    setLines((previous) =>
      previous.filter((_, lineIndex) => lineIndex !== index),
    );
  }

  function toggleColumn(key) {
    setVisibleColumns((previous) => {
      const currentlyVisible = Object.values(previous).filter(Boolean).length;

      if (previous[key] && currentlyVisible <= 1) {
        return previous;
      }

      return {
        ...previous,
        [key]: !previous[key],
      };
    });
  }

  function showAllColumns() {
    setVisibleColumns(DEFAULT_VISIBLE_COLUMNS);
  }

  const calculatedLines = useMemo(() => lines.map(calculateLine), [lines]);

  const totalAmount = calculatedLines.reduce(
    (sum, line) => sum + line.amount,
    0,
  );

  const taxAmount = calculatedLines.reduce(
    (sum, line) => sum + line.tax_amount,
    0,
  );

  const grossAmount = calculatedLines.reduce(
    (sum, line) => sum + line.gross_amount,
    0,
  );

  const visibleLineColumns = LINE_COLUMNS.filter(
    (column) => visibleColumns[column.key],
  );

  const visibleColumnCount = visibleLineColumns.length;

  async function save(event) {
    event.preventDefault();

    if (!form.customer_id) {
      setError("Please select a customer.");
      return;
    }

    if (!form.warehouse_id) {
      setError("Please select a location.");
      return;
    }

    if (lines.length === 0) {
      setError("Please add at least one product before saving.");

      setActiveTab("Transaction Lines");
      return;
    }

    for (const line of lines) {
      if (!line.product_id || !line.item_name) {
        setError("Please select a product for every transaction line.");

        setActiveTab("Transaction Lines");
        return;
      }

      if (
        !Number.isFinite(Number(line.quantity)) ||
        Number(line.quantity) <= 0
      ) {
        setError("Every product quantity must be greater than zero.");

        setActiveTab("Transaction Lines");
        return;
      }

      if (
        !Number.isFinite(Number(line.unit_price)) ||
        Number(line.unit_price) < 0
      ) {
        setError("Every product must have a valid unit price.");

        setActiveTab("Transaction Lines");
        return;
      }
    }

    if (
      !Number.isFinite(Number(form.exchange_rate)) ||
      Number(form.exchange_rate) <= 0
    ) {
      setError("Exchange rate must be greater than zero.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        ...form,

        customer_id: form.customer_id,
        warehouse_id: form.warehouse_id,

        exchange_rate: Number(form.exchange_rate || 1),

        items: calculatedLines.map((line) => ({
          product_id: line.product_id || null,

          item_name: line.item_name,

          item_description: line.item_description || "",

          item_balance: Number(line.item_balance || 0),

          uom: line.uom || "PCS",

          quantity: Number(line.quantity),

          unit_price: Number(line.unit_price),

          tax_code: line.tax_code || "",

          tax_rate: Number(line.tax_rate || 0),

          memo: line.memo || "",
        })),
      };

      const response = await fetch(
        editing
          ? `/api/delivery-challans/${challanId}`
          : "/api/delivery-challans",
        {
          method: editing ? "PUT" : "POST",

          headers: {
            "Content-Type": "application/json",
          },

          credentials: "same-origin",

          body: JSON.stringify(payload),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not save Delivery Challan.");
      }

      const savedId = result.challan?.delivery_challan_id || challanId;

      router.push(`/dashboard/delivery-challans/${savedId}`);

      router.refresh();
    } catch (err) {
      setError(err.message || "Could not save Delivery Challan.");
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    "Transaction Lines",
    "Accounting Lines",
    "Related Transactions",
    "System Information",
    "Attachments",
  ];

  if (loading) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
        <p className="text-sm font-medium">Loading Delivery Challan form…</p>
      </div>
    );
  }

  const statusChip =
    form.status === "APPROVED"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30"
      : "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30";

  return (
    <form
      onSubmit={save}
      className="delivery-challan-form space-y-6 text-slate-800 dark:text-slate-100"
    >
      <style jsx global>{`
        .delivery-challan-form * {
          box-sizing: border-box;
        }

        .delivery-challan-form button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .delivery-challan-form button:not(:disabled):active {
          transform: translateY(1px);
        }

        .delivery-challan-form input,
        .delivery-challan-form select,
        .delivery-challan-form textarea {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .delivery-challan-form input,
        html[data-theme="dark"] .delivery-challan-form select,
        html[data-theme="dark"] .delivery-challan-form textarea {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .delivery-challan-form input::placeholder,
        html[data-theme="dark"] .delivery-challan-form textarea::placeholder {
          color: #94a3b8;
        }

        .delivery-challan-form input:focus,
        .delivery-challan-form select:focus,
        .delivery-challan-form textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .delivery-challan-form table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .delivery-challan-form th {
          white-space: nowrap;
        }

        .delivery-challan-form tbody tr {
          transition: background-color 150ms ease;
        }
      `}</style>

      {/* ERROR MESSAGE */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/70">
            <Icon name="info" className="h-4 w-4" />
          </span>

          <div className="min-w-0 flex-1 pt-1">{error}</div>

          <button
            type="button"
            onClick={() => setError("")}
            className="rounded-lg p-1 transition hover:bg-red-100 dark:hover:bg-red-900/60"
            aria-label="Dismiss error"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        {/* HEADER CARD */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 lg:flex-row lg:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              <Icon name="truck" className="h-6 w-6" />
            </div>

            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {editing ? "Edit Delivery Challan" : "Create Delivery Challan"}
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Sales outbound shipment. Enter the delivery details and add your
                products.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="font-semibold text-slate-500 dark:text-slate-400">
                Transaction No.
              </span>
              <span className="text-slate-900 dark:text-white">
                {transactionNumber}
              </span>
            </span>

            <Link
              href="/dashboard/delivery-challans"
              className={secondaryButton}
            >
              <Icon name="back" className="h-4 w-4" />
              Back to Delivery Challans
            </Link>
          </div>
        </div>

        {/* 01 TRANSACTION INFORMATION */}
        <section>
          <SectionHeading
            number="01"
            title="Transaction Information"
            subtitle="Customer, location, and shipment details."
            right={
              <span
                className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusChip}`}
              >
                <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
                {form.status}
              </span>
            }
          />

          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Transaction Date *">
              <input
                required
                type="date"
                className={inputClass}
                value={form.transaction_date}
                onChange={(event) =>
                  change("transaction_date", event.target.value)
                }
              />
            </Field>

            <Field label="Customer *">
              <select
                required
                className={inputClass}
                value={form.customer_id}
                onChange={(event) => change("customer_id", event.target.value)}
              >
                <option value="">Select customer</option>

                {lookups.customers.map((customer) => (
                  <option
                    key={customer.customer_id}
                    value={customer.customer_id}
                  >
                    {customer.customer_name}
                    {customer.customer_code
                      ? ` (${customer.customer_code})`
                      : ""}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Subsidiary / Company">
              <input
                className={inputClass}
                value={form.subsidiary_name}
                onChange={(event) =>
                  change("subsidiary_name", event.target.value)
                }
                placeholder="Company name"
              />
            </Field>

            <Field label="Location *">
              <select
                required
                className={inputClass}
                value={form.warehouse_id}
                onChange={(event) => change("warehouse_id", event.target.value)}
              >
                <option value="">Select location</option>

                {lookups.warehouses.map((warehouse) => (
                  <option
                    key={warehouse.warehouse_id}
                    value={warehouse.warehouse_id}
                  >
                    {warehouse.warehouse_name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Status">
              <select
                className={inputClass}
                value={form.status}
                onChange={(event) => change("status", event.target.value)}
              >
                <option value="DRAFT">DRAFT</option>
                <option value="APPROVED">APPROVED</option>
              </select>

              {editing && (
                <span className="mt-1.5 block text-xs font-normal text-amber-600">
                  Editing requires DRAFT status.
                </span>
              )}
            </Field>

            <Field label="Class">
              <select
                className={inputClass}
                value={form.challan_class}
                onChange={(event) =>
                  change("challan_class", event.target.value)
                }
              >
                <option>Outbound Shipment</option>
                <option>Customer Delivery</option>
                <option>Other</option>
              </select>
            </Field>

            <Field label="Department">
              <input
                className={inputClass}
                value={form.department}
                onChange={(event) => change("department", event.target.value)}
                placeholder="Department"
              />
            </Field>

            <Field label="Project">
              <input
                className={inputClass}
                value={form.project}
                onChange={(event) => change("project", event.target.value)}
                placeholder="Project name"
              />
            </Field>

            <Field label="Reference Number">
              <input
                className={inputClass}
                value={form.reference_no}
                onChange={(event) => change("reference_no", event.target.value)}
                placeholder="Reference number"
              />
            </Field>

            <Field label="Driver Name">
              <input
                className={inputClass}
                value={form.driver_name}
                onChange={(event) => change("driver_name", event.target.value)}
                placeholder="Driver full name"
              />
            </Field>

            <Field label="Driver Mobile">
              <input
                className={inputClass}
                value={form.driver_mobile_no}
                onChange={(event) =>
                  change("driver_mobile_no", event.target.value)
                }
                placeholder="03xx-xxxxxxx"
              />
            </Field>

            <Field label="Vehicle Number">
              <input
                className={inputClass}
                value={form.vehicle_no}
                onChange={(event) => change("vehicle_no", event.target.value)}
                placeholder="Vehicle registration"
              />
            </Field>

            <Field label="Currency">
              <input
                className={inputClass}
                value={form.currency}
                onChange={(event) =>
                  change("currency", event.target.value.toUpperCase())
                }
                maxLength={10}
              />
            </Field>

            <Field label="Exchange Rate">
              <input
                className={inputClass}
                type="number"
                min="1"
                step="any"
                required
                value={form.exchange_rate}
                onChange={(event) =>
                  change("exchange_rate", event.target.value)
                }
              />
            </Field>

            <Field label="Memo" className="md:col-span-2 xl:col-span-3">
              <textarea
                rows={3}
                className={inputClass}
                value={form.memo}
                onChange={(event) => change("memo", event.target.value)}
                placeholder="Additional delivery instructions..."
              />
            </Field>
          </div>
        </section>

        {/* TABS + 02 TRANSACTION ITEMS */}
        <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
          <div className="mb-5 flex flex-wrap gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold ${
                  activeTab === tab
                    ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-900"
                    : "text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {activeTab === "Transaction Lines" ? (
            <div>
              <SectionHeading
                number="02"
                title="Transaction Items"
                subtitle="Search or scan a product, enter its details, then press Enter or click Add."
                tone="indigo"
              />

              {/* QUICK ADD BAR */}
              <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-[minmax(0,2.2fr)_repeat(3,minmax(0,1fr))_minmax(0,1.2fr)_auto] xl:items-end">
                  <Field label="Product" className="col-span-2 xl:col-span-1">
                    <input
                      ref={quickInputRef}
                      list="quick-product-list"
                      value={quick.search}
                      onChange={(event) =>
                        handleQuickProductChange(event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="Search or scan SKU, barcode or name..."
                      autoComplete="off"
                      className={inputClass}
                    />

                    <datalist id="quick-product-list">
                      {lookups.products
                        .filter((product) => product.is_active)
                        .map((product) => (
                          <option
                            key={product.product_id}
                            value={
                              product.product_code
                                ? `${product.product_code} - ${product.product_name}`
                                : product.product_name
                            }
                          />
                        ))}
                    </datalist>
                  </Field>

                  <Field label="Quantity">
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={quick.quantity}
                      onChange={(event) =>
                        setQuickField("quantity", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Unit Price">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={quick.unitPrice}
                      onChange={(event) =>
                        setQuickField("unitPrice", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Tax (%)">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={quick.tax}
                      onChange={(event) =>
                        setQuickField("tax", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    />
                  </Field>

                  <div className="min-w-0">
                    <span className={labelClass}>Line Total</span>

                    <div className="flex h-[42px] items-center justify-end overflow-hidden rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                      <span className="truncate">
                        {form.currency}{" "}
                        {formatNumber(
                          calculateLineTotal({
                            quantity: quick.quantity,
                            unitPrice: quick.unitPrice,
                            tax: quick.tax,
                          }),
                        )}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={addQuickItem}
                    className={`${primaryButton} col-span-2 h-[42px] xl:col-span-1`}
                  >
                    <Icon name="plus" className="h-4 w-4" />
                    Add
                  </button>
                </div>

                {quickError && (
                  <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                    {quickError}
                  </p>
                )}
              </div>

              {/* ITEMS TOOLBAR */}
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {lines.length} item{lines.length === 1 ? "" : "s"} added
                </p>

                <div className="relative" ref={columnsMenuRef}>
                  <button
                    type="button"
                    onClick={() => setColumnsOpen((previous) => !previous)}
                    aria-expanded={columnsOpen}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Icon name="eye" className="h-4 w-4" />
                    Columns
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                      {visibleColumnCount}/{LINE_COLUMNS.length}
                    </span>
                    <Icon
                      name="chevron"
                      className={`h-3.5 w-3.5 transition ${
                        columnsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {columnsOpen && (
                    <div className="absolute right-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                      <div className="flex items-center justify-between px-2 pb-2 pt-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Show columns
                        </p>

                        <button
                          type="button"
                          onClick={showAllColumns}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
                        >
                          Show all
                        </button>
                      </div>

                      <div className="max-h-72 overflow-y-auto [scrollbar-width:thin]">
                        {LINE_COLUMNS.map((column) => (
                          <label
                            key={column.key}
                            className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(visibleColumns[column.key])}
                              onChange={() => toggleColumn(column.key)}
                              className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                            />

                            {column.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* EDITABLE PRODUCT TABLE */}
              <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
                <table className="w-full min-w-max text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      {visibleLineColumns.map((column) => (
                        <th
                          key={column.key}
                          className={`px-4 py-3 font-bold text-slate-500 dark:text-slate-300 ${
                            column.key === "amount" ||
                            column.key === "tax_amount" ||
                            column.key === "gross_amount"
                              ? "text-right"
                              : "text-left"
                          }`}
                        >
                          {column.label}
                        </th>
                      ))}

                      <th className="sticky right-0 bg-slate-50 px-4 py-3 text-center font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {calculatedLines.map((line, index) => (
                      <tr
                        key={`${line.product_id}-${index}`}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        {visibleLineColumns.map((column) => {
                          const key = column.key;

                          let cell;

                          if (key === "number") {
                            cell = (
                              <span className="font-semibold text-slate-500">
                                {index + 1}
                              </span>
                            );
                          } else if (key === "item_name") {
                            cell = (
                              <select
                                value={line.product_id}
                                onChange={(event) =>
                                  updateLine(
                                    index,
                                    "product_id",
                                    event.target.value,
                                  )
                                }
                                className={`${inputClass} min-w-[230px]`}
                                required
                              >
                                <option value="">Select Product</option>

                                {lookups.products
                                  .filter(
                                    (product) =>
                                      product.is_active ||
                                      String(product.product_id) ===
                                        String(line.product_id),
                                  )
                                  .map((product) => (
                                    <option
                                      key={product.product_id}
                                      value={product.product_id}
                                    >
                                      {product.product_code
                                        ? `${product.product_code} - ${product.product_name}`
                                        : product.product_name}
                                    </option>
                                  ))}
                              </select>
                            );
                          } else if (
                            [
                              "quantity",
                              "unit_price",
                              "tax_rate",
                              "item_balance",
                            ].includes(key)
                          ) {
                            cell = (
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={line[key] ?? 0}
                                onChange={(event) =>
                                  updateLine(index, key, event.target.value)
                                }
                                className={`${inputClass} min-w-[105px]`}
                                required={key === "quantity"}
                              />
                            );
                          } else if (
                            [
                              "item_description",
                              "uom",
                              "tax_code",
                              "memo",
                            ].includes(key)
                          ) {
                            cell = (
                              <input
                                type="text"
                                value={line[key] ?? ""}
                                onChange={(event) =>
                                  updateLine(index, key, event.target.value)
                                }
                                className={`${inputClass} min-w-[125px]`}
                              />
                            );
                          } else if (
                            ["amount", "tax_amount", "gross_amount"].includes(
                              key,
                            )
                          ) {
                            cell = (
                              <span className="whitespace-nowrap font-bold tabular-nums text-slate-800 dark:text-slate-100">
                                {formatNumber(line[key])}
                              </span>
                            );
                          }

                          return (
                            <td
                              key={key}
                              className={`whitespace-nowrap px-3 py-3 ${
                                [
                                  "amount",
                                  "tax_amount",
                                  "gross_amount",
                                ].includes(key)
                                  ? "text-right"
                                  : ""
                              }`}
                            >
                              {cell}
                            </td>
                          );
                        })}

                        <td className="sticky right-0 bg-white px-3 py-3 text-center dark:bg-slate-900">
                          <button
                            type="button"
                            onClick={() => removeLine(index)}
                            className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    ))}

                    {!lines.length && (
                      <tr>
                        <td
                          colSpan={visibleLineColumns.length + 1}
                          className="px-4 py-12 text-center"
                        >
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                            <Icon name="plus" className="h-6 w-6" />
                          </div>

                          <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                            No products added
                          </p>

                          <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                            Use the product field above to add your first
                            product.
                          </p>
                        </td>
                      </tr>
                    )}
                  </tbody>

                  <tfoot className="bg-slate-50 dark:bg-slate-800/60">
                    <tr>
                      <td
                        colSpan={visibleLineColumns.length + 1}
                        className="px-4 py-4 text-right"
                      >
                        <span className="mr-3 text-sm font-bold text-slate-500 dark:text-slate-400">
                          Lines Gross Total
                        </span>

                        <span className="text-base font-black text-blue-700 dark:text-blue-300">
                          {form.currency} {formatNumber(grossAmount)}
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-800/70">
              <h3 className="font-bold text-slate-900 dark:text-white">
                {activeTab}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                {activeTab === "Accounting Lines"
                  ? "Accounting integration is not enabled for Delivery Challans. Saving this document does not post a journal entry."
                  : activeTab === "Related Transactions"
                    ? "Sales Order references are shown on the saved challan. This form is for manual challans."
                    : activeTab === "System Information"
                      ? "System timestamps and transaction identifiers are assigned by the database when you save."
                      : "Attachment upload is not connected yet. You can add an attachment workflow separately."}
              </p>
            </div>
          )}
        </section>

        {/* 03 TRANSACTION SUMMARY */}
        <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
          <SectionHeading
            number="03"
            title="Transaction Summary"
            subtitle="Review the total amount and tax before saving."
            tone="emerald"
          />

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70 lg:ml-auto lg:max-w-[340px]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h4 className="font-bold text-slate-900 dark:text-white">
                Challan Summary
              </h4>

              <span className="flex items-center gap-2">
                <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                  {lines.length} item{lines.length === 1 ? "" : "s"}
                </span>

                <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                  {form.currency}
                </span>
              </span>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                <span>Total Amount</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {formatNumber(totalAmount)}
                </span>
              </div>

              <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                <span>Tax Amount</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  +{formatNumber(taxAmount)}
                </span>
              </div>

              <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Gross Amount
                  </span>
                  <span className="break-all text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                    {formatNumber(grossAmount)}
                  </span>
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
              href="/dashboard/delivery-challans"
              className={secondaryButton}
            >
              <Icon name="back" className="h-4 w-4" />
              Back
            </Link>

            <button
              type="button"
              onClick={() => router.push("/dashboard/delivery-challans")}
              className={secondaryButton}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || loading}
              className={`${primaryButton} min-w-[190px]`}
            >
              {saving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Saving…
                </>
              ) : (
                <>
                  <Icon name="check" className="h-4 w-4" />
                  {editing
                    ? "Update Delivery Challan"
                    : "Save Delivery Challan"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
