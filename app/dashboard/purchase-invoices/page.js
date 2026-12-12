"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const emptyForm = {
  purchaseId: null,
  supplierId: "",
  warehouseId: "",
  purchaseDate: new Date().toISOString().slice(0, 10),
  sourceType: "MANUAL",
  itemReceiptId: "",
  discount: "0",
  tax: "0",
  notes: "",
  items: [],
};

const emptyItem = {
  productId: "",
  itemReceiptItemId: "",
  description: "",
  uom: "PCS",
  quantity: "1",
  unitCost: "0",
  discount: "0",
  tax: "0",
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const readonlyInputClass = inputClass
  .replace("bg-white", "bg-slate-100")
  .replace("dark:bg-slate-800", "dark:bg-slate-700/50");

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const historyThClass =
  "whitespace-nowrap px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300";

const itemThClass =
  "whitespace-nowrap px-3 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

/* =========================================================
   COLUMN DEFINITIONS
========================================================= */

const HISTORY_COLUMNS = [
  { key: "invoice", label: "Invoice Number", width: 170 },
  { key: "supplier", label: "Supplier", width: 190 },
  { key: "warehouse", label: "Warehouse", width: 170 },
  { key: "date", label: "Date", width: 130 },
  { key: "source", label: "Source", width: 150 },
  { key: "total", label: "Total", width: 150 },
  { key: "documentStatus", label: "Document Status", width: 160 },
  { key: "paymentStatus", label: "Payment Status", width: 150 },
  { key: "actions", label: "Actions", width: 260 },
];

const ITEM_COLUMNS = [
  { key: "rowNumber", label: "#", width: 56 },
  { key: "product", label: "Product", width: 230 },
  { key: "description", label: "Description", width: 200 },
  { key: "uom", label: "UOM", width: 100 },
  { key: "quantity", label: "Quantity", width: 120 },
  { key: "unitCost", label: "Unit Cost", width: 130 },
  { key: "discount", label: "Discount", width: 120 },
  { key: "tax", label: "Tax", width: 110 },
  { key: "lineTotal", label: "Line Total", width: 130 },
  { key: "action", label: "Action", width: 100 },
];

/* =========================================================
   COLUMN VISIBILITY (localStorage via useSyncExternalStore)
========================================================= */

const columnListeners = new Set();

function subscribeColumns(callback) {
  columnListeners.add(callback);
  window.addEventListener("storage", callback);

  return () => {
    columnListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function readColumns(storageKey) {
  try {
    return localStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

function writeColumns(storageKey, value) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch (error) {
    console.error("Unable to save column preferences:", error);
  }

  columnListeners.forEach((listener) => listener());
}

function parseColumns(raw, columns) {
  let parsed = {};

  if (raw) {
    try {
      const result = JSON.parse(raw);
      if (result && typeof result === "object" && !Array.isArray(result)) {
        parsed = result;
      }
    } catch {
      parsed = {};
    }
  }

  const visible = Object.fromEntries(
    columns.map(({ key }) => [key, parsed[key] !== false]),
  );

  if (!columns.some(({ key }) => visible[key])) {
    visible[columns[0].key] = true;
  }

  return visible;
}

function useColumnVisibility(storageKey, columns) {
  const raw = useSyncExternalStore(
    subscribeColumns,
    () => readColumns(storageKey),
    () => "",
  );

  const visible = useMemo(() => parseColumns(raw, columns), [raw, columns]);

  const visibleCount = columns.filter((column) => visible[column.key]).length;

  const toggle = useCallback(
    (key) => {
      const current = parseColumns(readColumns(storageKey), columns);
      const count = columns.filter((column) => current[column.key]).length;

      // The last visible column can't be hidden
      if (current[key] && count <= 1) return;

      writeColumns(storageKey, { ...current, [key]: !current[key] });
    },
    [storageKey, columns],
  );

  const showAll = useCallback(() => {
    writeColumns(
      storageKey,
      Object.fromEntries(columns.map(({ key }) => [key, true])),
    );
  }, [storageKey, columns]);

  return { visible, visibleCount, toggle, showAll };
}

/* =========================================================
   HELPERS
========================================================= */

function money(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getArray(data, keys) {
  if (Array.isArray(data)) return data;

  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }

  return [];
}

function getId(item, ...keys) {
  for (const key of keys) {
    if (item?.[key] !== undefined && item?.[key] !== null) {
      return String(item[key]);
    }
  }

  return "";
}

function normalizeProduct(product) {
  return {
    id: getId(product, "product_id", "id"),
    name: product.product_name || product.name || "Unnamed Product",
    sku: product.sku || "",
    unit: product.purchase_unit || product.unit || "PCS",
    cost: Number(
      product.cost_price ?? product.purchase_price ?? product.unit_cost ?? 0,
    ),
    itemType: product.item_type || "Stock Item",
    active: product.is_active !== false,
  };
}

function normalizeReceiptItem(item) {
  return {
    productId: getId(item, "product_id"),
    itemReceiptItemId: getId(item, "item_receipt_item_id"),
    description: item.item_description || item.product_name || "",
    uom: item.uom || item.unit || "PCS",
    quantity: String(item.quantity_received ?? item.quantity ?? 0),
    unitCost: String(item.unit_cost ?? item.unit_price ?? 0),
    discount: "0",
    tax: "0",
  };
}

function normalizeInvoiceItem(item) {
  return {
    productId: getId(item, "product_id"),
    itemReceiptItemId: getId(item, "item_receipt_item_id"),
    description: item.item_description || item.product_name || "",
    uom: item.uom || "PCS",
    quantity: String(item.quantity ?? 1),
    unitCost: String(item.unit_cost ?? 0),
    discount: String(item.discount ?? 0),
    tax: String(item.tax ?? 0),
  };
}

/* =========================================================
   UI COMPONENTS
========================================================= */

function Icon({ name, className = "h-4 w-4" }) {
  const paths = {
    plus: <path d="M12 5v14M5 12h14" />,
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 9h18M16 14h.01M7 5V3h10v2" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    chevron: <path d="m6 9 6 6 6-6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </>
    ),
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
      {paths[name] || paths.file}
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

function StatusBadge({ status }) {
  const value = String(status || "UNKNOWN").toUpperCase();

  const styles = {
    DRAFT:
      "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30",
    APPROVED:
      "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30",
    CANCELLED:
      "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30",
    UNPAID:
      "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30",
    PARTIAL:
      "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30",
    PAID: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${
        styles[value] ||
        "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30"
      }`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}

function SummaryCard({ label, value, description, icon, accent }) {
  const tiles = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
    green:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
    purple:
      "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          {label}
        </p>

        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            tiles[accent] || tiles.blue
          }`}
        >
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>

      <p className="mt-4 break-words text-2xl font-black tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
        {description}
      </p>
    </div>
  );
}

function ColumnsMenu({ columns, state }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onPointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-label="Choose visible columns"
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <Icon name="eye" className="h-4 w-4" />
        Columns
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          {state.visibleCount}/{columns.length}
        </span>
        <Icon
          name="chevron"
          className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-[100] mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Show columns
            </p>

            <button
              type="button"
              onClick={state.showAll}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
            >
              Show all
            </button>
          </div>

          <div className="max-h-72 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
            {columns.map((column) => {
              const checked = Boolean(state.visible[column.key]);
              const isLastVisible = checked && state.visibleCount === 1;

              return (
                <label
                  key={column.key}
                  aria-disabled={isLastVisible}
                  title={
                    isLastVisible
                      ? "At least one column must stay visible"
                      : undefined
                  }
                  className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 ${
                    isLastVisible
                      ? "cursor-default bg-blue-50 dark:bg-blue-500/10"
                      : "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      if (!isLastVisible) state.toggle(column.key);
                    }}
                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-blue-600"
                  />

                  {column.label}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function PurchaseInvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);
  const [receipts, setReceipts] = useState([]);

  const [form, setForm] = useState(emptyForm);

  // QUICK ITEM ENTRY
  const [newItem, setNewItem] = useState({ ...emptyItem });
  const [newItemError, setNewItemError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [viewingInvoice, setViewingInvoice] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // Column visibility (must stay above the early returns below)
  const historyCols = useColumnVisibility(
    "purchase-invoices.columns",
    HISTORY_COLUMNS,
  );
  const itemCols = useColumnVisibility(
    "purchase-invoice-items.columns",
    ITEM_COLUMNS,
  );

  // ========================================================
  // PURCHASE INVOICE USER RIGHTS
  // ========================================================

  const [permissions, setPermissions] = useState({
    can_view: false,
    can_create: false,
    can_update: false,
    can_delete: false,
  });

  const canView = permissions.can_view === true;
  const canCreate = permissions.can_create === true;
  const canUpdate = permissions.can_update === true;
  const canDelete = permissions.can_delete === true;

  const canSaveForm = isEditing ? canUpdate : canCreate;

  // ========================================================
  // API HELPER
  // ========================================================

  const api = useCallback(async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.message || data.error || `Request failed (${response.status})`,
      );
    }

    return data;
  }, []);

  // ========================================================
  // LOAD CURRENT USER'S PERMISSIONS AND PAGE DATA
  // ========================================================

  const loadData = useCallback(async () => {
    setLoading(true);
    setPermissionsLoading(true);
    setError("");
    setMessage("");

    try {
      const permissionData = await api("/api/auth/my-permissions");

      const permissionRows = getArray(permissionData, ["permissions"]);

      const purchasePermission = permissionRows.find(
        (item) =>
          String(item.permission_key || "")
            .trim()
            .toLowerCase() === "purchase_invoices",
      );

      const currentPermissions = {
        can_view: purchasePermission?.can_view === true,
        can_create: purchasePermission?.can_create === true,
        can_update: purchasePermission?.can_update === true,
        can_delete: purchasePermission?.can_delete === true,
      };

      setPermissions(currentPermissions);
      setPermissionsLoading(false);

      if (!currentPermissions.can_view) {
        setInvoices([]);
        setSuppliers([]);
        setWarehouses([]);
        setProducts([]);
        setReceipts([]);
        setLoading(false);
        setShowForm(false);
        setViewingInvoice(null);
        return;
      }

      const requests = await Promise.allSettled([
        api("/api/purchase-invoices"),
        api("/api/suppliers"),
        api("/api/warehouses"),
        api("/api/products"),
        api("/api/item-receipts"),
      ]);

      const [
        invoiceResult,
        supplierResult,
        warehouseResult,
        productResult,
        receiptResult,
      ] = requests;

      const getResponse = (result, endpoint) => {
        if (result.status === "fulfilled") {
          return result.value;
        }

        console.error(`Failed to load ${endpoint}:`, result.reason);

        return null;
      };

      // PURCHASE INVOICES
      const invoiceData = getResponse(invoiceResult, "purchase invoices");

      if (invoiceData) {
        setInvoices(getArray(invoiceData, ["invoices", "purchases"]));
      } else {
        setInvoices([]);
      }

      // SUPPLIERS
      const supplierData = getResponse(supplierResult, "suppliers");

      if (supplierData) {
        const supplierList = getArray(supplierData, ["suppliers"]);

        setSuppliers(
          supplierList.filter((supplier) => supplier.is_active !== false),
        );
      } else {
        setSuppliers([]);
      }

      // WAREHOUSES
      const warehouseData = getResponse(warehouseResult, "warehouses");

      if (warehouseData) {
        const warehouseList = getArray(warehouseData, ["warehouses"]);

        setWarehouses(
          warehouseList.filter((warehouse) => warehouse.is_active !== false),
        );
      } else {
        setWarehouses([]);
      }

      // PRODUCTS
      const productData = getResponse(productResult, "products");

      if (productData) {
        const productList = getArray(productData, ["products"]);

        setProducts(
          productList.map(normalizeProduct).filter((product) => product.active),
        );
      } else {
        setProducts([]);
      }

      // APPROVED ITEM RECEIPTS
      const receiptData = getResponse(receiptResult, "item receipts");

      if (receiptData) {
        const receiptList = getArray(receiptData, [
          "receipts",
          "itemReceipts",
          "item_receipts",
        ]);

        setReceipts(
          receiptList.filter(
            (receipt) =>
              String(receipt.status ?? receipt.document_status ?? "")
                .trim()
                .toUpperCase() === "APPROVED",
          ),
        );
      } else {
        setReceipts([]);
      }

      const failedEndpoints = requests
        .map((result, index) => {
          if (result.status === "fulfilled") {
            return null;
          }

          return [
            "Purchase Invoices",
            "Suppliers",
            "Warehouses",
            "Products",
            "Item Receipts",
          ][index];
        })
        .filter(Boolean);

      if (failedEndpoints.length > 0) {
        setError(
          `Some data could not be loaded: ${failedEndpoints.join(", ")}. Check the browser console.`,
        );
      }
    } catch (err) {
      console.error("PURCHASE INVOICE DATA / PERMISSION ERROR:", err);

      setPermissions({
        can_view: false,
        can_create: false,
        can_update: false,
        can_delete: false,
      });

      setInvoices([]);
      setSuppliers([]);
      setWarehouses([]);
      setProducts([]);
      setReceipts([]);

      setError(err.message || "Failed to load Purchase Invoice permissions.");
    } finally {
      setPermissionsLoading(false);
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    let isActive = true;

    const loadInitialData = async () => {
      if (!isActive) return;
      await loadData();
    };

    // Defer the call so state updates do not run synchronously
    // inside the effect body.
    Promise.resolve().then(loadInitialData);

    return () => {
      isActive = false;
    };
  }, [loadData]);

  // ========================================================
  // FORM HELPERS
  // ========================================================

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function updateItem(index, field, value) {
    if (!canSaveForm) return;

    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeItem(index) {
    if (!canSaveForm || form.sourceType !== "MANUAL") {
      return;
    }

    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function selectProduct(index, productId) {
    if (!canSaveForm) return;

    const product = products.find((item) => item.id === String(productId));

    if (!product) {
      updateItem(index, "productId", "");
      return;
    }

    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              productId: product.id,
              description: product.name,
              uom: product.unit,
              unitCost: String(product.cost),
            }
          : item,
      ),
    }));
  }

  // ========================================================
  // QUICK ITEM ENTRY
  // ========================================================

  function updateNewItem(field, value) {
    setNewItem((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function selectNewProduct(productId) {
    const product = products.find((item) => item.id === String(productId));

    if (!product) {
      setNewItem((previous) => ({
        ...previous,
        productId: "",
      }));
      return;
    }

    setNewItem((previous) => ({
      ...previous,
      productId: product.id,
      description: product.name,
      uom: product.unit,
      unitCost: String(product.cost),
    }));

    setNewItemError("");
  }

  function addItem() {
    if (!canSaveForm || form.sourceType !== "MANUAL") {
      return;
    }

    setNewItemError("");

    const quantity = Number(newItem.quantity);
    const unitCost = Number(newItem.unitCost);
    const discount = Number(newItem.discount);
    const tax = Number(newItem.tax);

    if (!newItem.productId) {
      setNewItemError("Please select a product.");
      return;
    }

    if (!newItem.description.trim()) {
      setNewItemError("Please enter an item description.");
      return;
    }

    if (!newItem.uom.trim()) {
      setNewItemError("Please enter the unit of measure.");
      return;
    }

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setNewItemError("Quantity must be greater than zero.");
      return;
    }

    if (
      !Number.isFinite(unitCost) ||
      unitCost < 0 ||
      !Number.isFinite(discount) ||
      discount < 0 ||
      !Number.isFinite(tax) ||
      tax < 0
    ) {
      setNewItemError(
        "Unit cost, discount and tax must be valid non-negative numbers.",
      );
      return;
    }

    const lineTotal = quantity * unitCost - discount + tax;

    if (lineTotal < 0) {
      setNewItemError("Line total cannot be negative.");
      return;
    }

    const itemToAdd = {
      productId: newItem.productId,
      itemReceiptItemId: "",
      description: newItem.description.trim(),
      uom: newItem.uom.trim(),
      quantity: String(quantity),
      unitCost: String(unitCost),
      discount: String(discount),
      tax: String(tax),
    };

    setForm((previous) => ({
      ...previous,
      items: [...previous.items, itemToAdd],
    }));

    setNewItem({ ...emptyItem });
    setNewItemError("");
  }

  function handleQuickKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault(); // stop Enter from submitting the invoice form
      addItem();
    }
  }

  // ========================================================
  // ITEM TOTALS
  // ========================================================

  function getLineTotal(item) {
    const quantity = Number(item.quantity || 0);
    const unitCost = Number(item.unitCost || 0);
    const discount = Number(item.discount || 0);
    const tax = Number(item.tax || 0);

    return quantity * unitCost - discount + tax;
  }

  const subtotal = useMemo(
    () => form.items.reduce((total, item) => total + getLineTotal(item), 0),
    [form.items],
  );

  const grandTotal =
    subtotal - Number(form.discount || 0) + Number(form.tax || 0);

  // ========================================================
  // RESET AND OPEN FORM
  // ========================================================

  function openNewInvoice() {
    if (!canCreate) {
      setError("You do not have permission to create Purchase Invoices.");
      return;
    }

    setForm({
      ...emptyForm,
      purchaseDate: new Date().toISOString().slice(0, 10),
      items: [],
    });

    setNewItem({ ...emptyItem });
    setNewItemError("");

    setIsEditing(false);
    setViewingInvoice(null);
    setShowForm(true);
    setMessage("");
    setError("");
  }

  function closeForm() {
    setShowForm(false);
    setIsEditing(false);
    setViewingInvoice(null);

    setForm({
      ...emptyForm,
      items: [],
    });

    setNewItem({ ...emptyItem });
    setNewItemError("");
  }

  // ========================================================
  // LOAD ITEM RECEIPT DETAILS
  // ========================================================

  async function selectReceipt(receiptId) {
    if (!canSaveForm) return;

    updateForm("itemReceiptId", receiptId);

    if (!receiptId) {
      setForm((previous) => ({
        ...previous,
        itemReceiptId: "",
        supplierId: "",
        warehouseId: "",
        items: [],
      }));

      return;
    }

    setLoadingReceipt(true);
    setError("");

    try {
      const receiptData = await api(`/api/item-receipts/${receiptId}`);

      const receipt =
        receiptData.receipt || receiptData.itemReceipt || receiptData;

      const receiptItems = getArray(receiptData, [
        "items",
        "receiptItems",
        "item_receipt_items",
      ]);

      if (!receiptItems.length) {
        throw new Error(
          "No receipt items were returned. Check the Item Receipt GET API response.",
        );
      }

      const supplierId = getId(receipt, "supplier_id", "supplierId");

      const warehouseId = getId(receipt, "warehouse_id", "warehouseId");

      setForm((previous) => ({
        ...previous,
        sourceType: "ITEM_RECEIPT",
        itemReceiptId: String(receiptId),
        supplierId,
        warehouseId,
        items: receiptItems.map(normalizeReceiptItem),
      }));
    } catch (err) {
      setError(`Could not load Item Receipt: ${err.message}`);
    } finally {
      setLoadingReceipt(false);
    }
  }

  // ========================================================
  // SAVE DRAFT
  // ========================================================

  async function saveInvoice(event) {
    event.preventDefault();

    if (!canSaveForm) {
      setError(
        isEditing
          ? "You do not have permission to update Purchase Invoices."
          : "You do not have permission to create Purchase Invoices.",
      );
      return;
    }

    setError("");
    setMessage("");

    if (!form.supplierId || !form.warehouseId) {
      setError("Select a supplier and warehouse.");
      return;
    }

    if (form.items.length === 0) {
      setError("Add at least one invoice item.");
      return;
    }

    for (let index = 0; index < form.items.length; index++) {
      const item = form.items[index];

      if (!item.productId) {
        setError(`Select a product on line ${index + 1}.`);
        return;
      }

      if (!item.description?.trim()) {
        setError(`Enter a description on line ${index + 1}.`);
        return;
      }

      if (!item.uom?.trim()) {
        setError(`Enter a unit of measure on line ${index + 1}.`);
        return;
      }

      if (
        !Number.isFinite(Number(item.quantity)) ||
        Number(item.quantity) <= 0
      ) {
        setError(`Enter a valid quantity on line ${index + 1}.`);
        return;
      }

      if (
        !Number.isFinite(Number(item.unitCost)) ||
        !Number.isFinite(Number(item.discount)) ||
        !Number.isFinite(Number(item.tax))
      ) {
        setError(`Enter valid numeric values on line ${index + 1}.`);
        return;
      }

      if (
        Number(item.unitCost) < 0 ||
        Number(item.discount) < 0 ||
        Number(item.tax) < 0
      ) {
        setError(
          `Cost, discount and tax cannot be negative on line ${index + 1}.`,
        );
        return;
      }

      if (getLineTotal(item) < 0) {
        setError(`Line total cannot be negative on line ${index + 1}.`);
        return;
      }

      if (form.sourceType === "ITEM_RECEIPT" && !item.itemReceiptItemId) {
        setError(`Receipt reference is missing on line ${index + 1}.`);
        return;
      }
    }

    if (
      !Number.isFinite(Number(form.discount)) ||
      !Number.isFinite(Number(form.tax)) ||
      Number(form.discount) < 0 ||
      Number(form.tax) < 0
    ) {
      setError("Invoice discount and tax must be valid non-negative numbers.");
      return;
    }

    if (grandTotal < 0) {
      setError("Invoice total cannot be negative.");
      return;
    }

    const payload = {
      purchaseId: form.purchaseId,
      supplierId: Number(form.supplierId),
      warehouseId: Number(form.warehouseId),
      purchaseDate: form.purchaseDate,
      sourceType: form.sourceType,
      itemReceiptId:
        form.sourceType === "ITEM_RECEIPT" ? Number(form.itemReceiptId) : null,
      discount: Number(form.discount || 0),
      tax: Number(form.tax || 0),
      notes: form.notes,
      items: form.items.map((item) => ({
        productId: Number(item.productId),
        itemReceiptItemId:
          form.sourceType === "ITEM_RECEIPT"
            ? Number(item.itemReceiptItemId)
            : null,
        itemDescription: item.description,
        uom: item.uom,
        quantity: Number(item.quantity),
        unitCost: Number(item.unitCost),
        discount: Number(item.discount || 0),
        tax: Number(item.tax || 0),
      })),
    };

    setSaving(true);

    try {
      const result = await api("/api/purchase-invoices", {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });

      setMessage(result.message || "Purchase Invoice saved successfully.");

      closeForm();
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // ========================================================
  // EDIT INVOICE
  // ========================================================

  async function editInvoice(purchaseId) {
    if (!canUpdate) {
      setError("You do not have permission to update Purchase Invoices.");
      return;
    }

    setError("");
    setMessage("");

    try {
      const result = await api(`/api/purchase-invoices?id=${purchaseId}`);

      const invoice = result.invoice;
      const items = result.items || [];

      if (!invoice) {
        throw new Error("Purchase Invoice was not found.");
      }

      if (invoice.document_status !== "DRAFT") {
        throw new Error("Only draft invoices can be edited.");
      }

      setForm({
        purchaseId: invoice.purchase_id,
        supplierId: String(invoice.supplier_id),
        warehouseId: String(invoice.warehouse_id),
        purchaseDate: String(invoice.purchase_date).slice(0, 10),
        sourceType: invoice.source_type || "MANUAL",
        itemReceiptId: invoice.item_receipt_id
          ? String(invoice.item_receipt_id)
          : "",
        discount: String(invoice.discount || 0),
        tax: String(invoice.tax || 0),
        notes: invoice.notes || "",
        items: items.map(normalizeInvoiceItem),
      });

      setNewItem({ ...emptyItem });
      setNewItemError("");

      setIsEditing(true);
      setShowForm(true);
      setViewingInvoice(null);
    } catch (err) {
      setError(err.message);
    }
  }

  // ========================================================
  // VIEW INVOICE
  // ========================================================

  async function viewInvoice(purchaseId) {
    if (!canView) {
      setError("You do not have permission to view Purchase Invoices.");
      return;
    }

    setError("");

    try {
      const result = await api(`/api/purchase-invoices?id=${purchaseId}`);

      if (!result.invoice) {
        throw new Error("Purchase Invoice was not found.");
      }

      setViewingInvoice({
        ...result.invoice,
        items: result.items || [],
      });

      setShowForm(false);
    } catch (err) {
      setError(err.message);
    }
  }

  // ========================================================
  // APPROVE INVOICE
  // ========================================================

  async function approveInvoice(invoice) {
    if (!canUpdate) {
      setError("You do not have permission to approve Purchase Invoices.");
      return;
    }

    if (invoice.document_status !== "DRAFT") {
      setError("Only draft invoices can be approved.");
      return;
    }

    const confirmed = window.confirm(
      `Approve Purchase Invoice ${invoice.purchase_number}?\n\n` +
        "This will post accounting entries and, for manual invoices, update stock.",
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setSaving(true);

    try {
      const result = await api(
        `/api/purchase-invoices/${invoice.purchase_id}/approve`,
        {
          method: "POST",
          body: JSON.stringify({}),
        },
      );

      setMessage(result.message || "Purchase Invoice approved successfully.");

      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // ========================================================
  // DELETE DRAFT
  // ========================================================

  async function deleteInvoice(invoice) {
    if (!canDelete) {
      setError("You do not have permission to delete Purchase Invoices.");
      return;
    }

    if (invoice.document_status !== "DRAFT") {
      setError("Only draft invoices can be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Delete Purchase Invoice ${invoice.purchase_number}?`,
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setSaving(true);

    try {
      const result = await api(
        `/api/purchase-invoices?id=${invoice.purchase_id}`,
        {
          method: "DELETE",
        },
      );

      setMessage(result.message || "Purchase Invoice deleted successfully.");

      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  // ========================================================
  // FILTER INVOICES
  // ========================================================

  const filteredInvoices = useMemo(() => {
    return invoices.filter((invoice) => {
      const text = [
        invoice.purchase_number,
        invoice.supplier_name,
        invoice.warehouse_name,
        invoice.receipt_number,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch = text.includes(search.toLowerCase());

      const matchesStatus =
        statusFilter === "ALL" || invoice.document_status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [invoices, search, statusFilter]);

  const draftCount = invoices.filter(
    (item) => item.document_status === "DRAFT",
  ).length;

  const approvedCount = invoices.filter(
    (item) => item.document_status === "APPROVED",
  ).length;

  const totalValue = invoices
    .filter((item) => item.document_status === "APPROVED")
    .reduce((total, item) => total + Number(item.total_amount || 0), 0);

  // ========================================================
  // ITEM TABLE HELPERS
  // ========================================================

  const showItemActions = form.sourceType === "MANUAL" && canSaveForm;

  const displayedItemColumns = ITEM_COLUMNS.filter(
    (column) =>
      itemCols.visible[column.key] &&
      !(column.key === "action" && !showItemActions),
  );

  const itemTableMinWidth = displayedItemColumns.reduce(
    (total, column) => total + column.width,
    0,
  );

  function renderItemCell(key, item, index) {
    switch (key) {
      case "rowNumber":
        return (
          <td
            key={key}
            className="px-3 py-4 font-bold text-slate-500 dark:text-slate-400"
          >
            {index + 1}
          </td>
        );

      case "product":
        return (
          <td key={key} className="min-w-[200px] px-2 py-2">
            {form.sourceType === "MANUAL" ? (
              <select
                required
                value={item.productId}
                disabled={!canSaveForm}
                onChange={(event) => selectProduct(index, event.target.value)}
                className={`${inputClass} min-w-[180px]`}
              >
                <option value="">Select Product</option>

                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                    {product.sku ? ` (${product.sku})` : ""}
                  </option>
                ))}
              </select>
            ) : (
              <div className="min-w-[160px] px-1 py-2 font-semibold text-slate-800 dark:text-slate-100">
                {item.description}
              </div>
            )}
          </td>
        );

      case "description":
        return (
          <td key={key} className="min-w-[170px] px-2 py-2">
            <input
              value={item.description}
              disabled={!canSaveForm}
              onChange={(event) =>
                updateItem(index, "description", event.target.value)
              }
              className={`${inputClass} min-w-[150px]`}
            />
          </td>
        );

      case "uom":
        return (
          <td key={key} className="min-w-[90px] px-2 py-2">
            <input
              value={item.uom}
              disabled={!canSaveForm}
              onChange={(event) => updateItem(index, "uom", event.target.value)}
              className={`${inputClass} min-w-[80px]`}
            />
          </td>
        );

      case "quantity":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              type="number"
              min="1"
              step="any"
              required
              value={item.quantity}
              disabled={!canSaveForm || form.sourceType === "ITEM_RECEIPT"}
              onChange={(event) =>
                updateItem(index, "quantity", event.target.value)
              }
              className={`${inputClass} min-w-[100px]`}
            />
          </td>
        );

      case "unitCost":
        return (
          <td key={key} className="min-w-[115px] px-2 py-2">
            <input
              type="number"
              min="0"
              step="any"
              value={item.unitCost}
              disabled={!canSaveForm}
              onChange={(event) =>
                updateItem(index, "unitCost", event.target.value)
              }
              className={`${inputClass} min-w-[115px]`}
            />
          </td>
        );

      case "discount":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              type="number"
              min="0"
              step="any"
              value={item.discount}
              disabled={!canSaveForm}
              onChange={(event) =>
                updateItem(index, "discount", event.target.value)
              }
              className={`${inputClass} min-w-[100px]`}
            />
          </td>
        );

      case "tax":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              type="number"
              min="0"
              step="any"
              value={item.tax}
              disabled={!canSaveForm}
              onChange={(event) => updateItem(index, "tax", event.target.value)}
              className={`${inputClass} min-w-[100px]`}
            />
          </td>
        );

      case "lineTotal":
        return (
          <td
            key={key}
            className="whitespace-nowrap px-3 py-4 font-bold text-slate-900 dark:text-white"
          >
            {money(getLineTotal(item))}
          </td>
        );

      case "action":
        return (
          <td key={key} className="px-2 py-3">
            <button
              type="button"
              onClick={() => removeItem(index)}
              className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
            >
              Remove
            </button>
          </td>
        );

      default:
        return null;
    }
  }

  // ========================================================
  // PAGE
  // ========================================================

  if (permissionsLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            Loading Purchase Invoice permissions...
          </p>
        </div>
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
            <Icon name="lock" className="h-8 w-8" />
          </div>

          <h1 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
            Access Restricted
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
            You do not have permission to view Purchase Invoices. Please contact
            your administrator.
          </p>

          {error && (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={loadData}
            className={`${primaryButton} mt-6`}
          >
            <Icon name="refresh" className="h-4 w-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const hc = historyCols.visible;

  return (
    <div className={`purchase-invoices-page min-h-screen space-y-6 ${showForm ? "-mx-4 -my-5 sm:-mx-6 sm:-my-7 xl:-mx-9 xl:-my-8 p-2 sm:p-3 lg:p-4 w-auto max-w-none text-slate-800 dark:text-slate-100" : "erp-listing-bg p-4 sm:p-6 lg:p-8 text-slate-800 dark:text-slate-100 dark:bg-slate-950"}`}>
      <style jsx global>{`
        .purchase-invoices-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .purchase-invoices-page {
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

        .purchase-invoices-page * {
          box-sizing: border-box;
        }

        .purchase-invoices-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .purchase-invoices-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .purchase-invoices-page input:not([readonly]),
        .purchase-invoices-page select,
        .purchase-invoices-page textarea:not([readonly]) {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .purchase-invoices-page input:not([readonly]),
        html[data-theme="dark"] .purchase-invoices-page select,
        html[data-theme="dark"]
          .purchase-invoices-page
          textarea:not([readonly]) {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .purchase-invoices-page input::placeholder,
        html[data-theme="dark"] .purchase-invoices-page textarea::placeholder {
          color: #94a3b8;
        }

        .purchase-invoices-page input:focus,
        .purchase-invoices-page select:focus,
        .purchase-invoices-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .purchase-invoices-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .purchase-invoices-page th {
          white-space: nowrap;
        }
      `}</style>

      {/* PAGE HEADER (the create / edit form has its own header card) */}

      {!showForm && (
        <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              Purchase Management
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Purchase Invoices
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Manage supplier invoices, drafts and approvals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadData}
              disabled={loading || saving}
              className={secondaryButton}
            >
              <Icon name="refresh" className="h-4 w-4" />
              Refresh
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={openNewInvoice}
                className={primaryButton}
              >
                <Icon name="plus" className="h-4 w-4" />
                Create Purchase Invoice
              </button>
            )}
          </div>
        </div>
      )}

      {/* ALERTS */}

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
            className="rounded-lg p-1 hover:bg-red-100 dark:hover:bg-red-900/60"
            aria-label="Dismiss error"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/70">
            <Icon name="check" className="h-4 w-4" />
          </span>

          <div className="min-w-0 flex-1 pt-1">{message}</div>

          <button
            type="button"
            onClick={() => setMessage("")}
            className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
            aria-label="Dismiss message"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* SUMMARY */}

      {!showForm && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total Invoices"
            value={invoices.length}
            description="Recorded purchase invoices"
            icon="file"
            accent="blue"
          />

          <SummaryCard
            label="Draft Invoices"
            value={draftCount}
            description="Awaiting approval"
            icon="clock"
            accent="purple"
          />

          <SummaryCard
            label="Approved Invoices"
            value={approvedCount}
            description="Approved and posted"
            icon="check"
            accent="green"
          />

          <SummaryCard
            label="Approved Invoice Value"
            value={`Rs. ${money(totalValue)}`}
            description="Value of approved invoices"
            icon="wallet"
            accent="blue"
          />
        </div>
      )}

      {/* INVOICE FORM */}

      {showForm && (
        <form
          onSubmit={saveInvoice}
          onKeyDown={(event) => {
            // Pressing Enter inside a text field must never save the invoice
            if (event.key === "Enter" && event.target.tagName === "INPUT") {
              event.preventDefault();
            }
          }}
          className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"
        >
          {/* HEADER CARD */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                <Icon name={isEditing ? "edit" : "file"} className="h-6 w-6" />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {isEditing
                    ? "Edit Purchase Invoice"
                    : "Create Purchase Invoice"}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Enter the invoice details and add your products. New invoices
                  are saved as drafts.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="DRAFT" />

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className={secondaryButton}
              >
                Cancel
              </button>
            </div>
          </div>

          {/* 01 INVOICE INFORMATION */}
          <section>
            <SectionHeading
              number="01"
              title="Invoice Information"
              subtitle="Invoice number, date, source, supplier, and warehouse."
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div>
                <label className={labelClass}>Invoice Number</label>

                <input
                  value={
                    isEditing
                      ? invoices.find(
                          (item) =>
                            Number(item.purchase_id) ===
                            Number(form.purchaseId),
                        )?.purchase_number || "Existing Invoice"
                      : "AUTO GENERATED"
                  }
                  readOnly
                  className={readonlyInputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Invoice Date *</label>

                <input
                  type="date"
                  required
                  value={form.purchaseDate}
                  disabled={!canSaveForm}
                  onChange={(event) =>
                    updateForm("purchaseDate", event.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Invoice Source *</label>

                <select
                  value={form.sourceType}
                  disabled={!canSaveForm || isEditing}
                  onChange={(event) => {
                    const sourceType = event.target.value;

                    setForm((previous) => ({
                      ...previous,
                      sourceType,
                      itemReceiptId: "",
                      items: [],
                    }));

                    setNewItem({ ...emptyItem });
                    setNewItemError("");
                  }}
                  className={inputClass}
                >
                  <option value="MANUAL">Manual Invoice</option>

                  <option value="ITEM_RECEIPT">From Item Receipt</option>
                </select>
              </div>

              {form.sourceType === "ITEM_RECEIPT" && (
                <div className="md:col-span-2 xl:col-span-3">
                  <label className={labelClass}>Approved Item Receipt *</label>

                  <select
                    value={form.itemReceiptId}
                    onChange={(event) => selectReceipt(event.target.value)}
                    disabled={!canSaveForm || isEditing}
                    required
                    className={inputClass}
                  >
                    <option value="">Select Approved Item Receipt</option>

                    {receipts.map((receipt) => (
                      <option
                        key={receipt.item_receipt_id}
                        value={receipt.item_receipt_id}
                      >
                        {receipt.receipt_number ||
                          `Receipt #${receipt.item_receipt_id}`}
                      </option>
                    ))}
                  </select>

                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Receipt-based invoices do not increase stock again.
                  </p>
                </div>
              )}

              <div>
                <label className={labelClass}>Supplier *</label>

                <select
                  required
                  value={form.supplierId}
                  onChange={(event) =>
                    updateForm("supplierId", event.target.value)
                  }
                  disabled={!canSaveForm || form.sourceType === "ITEM_RECEIPT"}
                  className={inputClass}
                >
                  <option value="">Select Supplier</option>

                  {suppliers.map((supplier) => (
                    <option
                      key={supplier.supplier_id}
                      value={supplier.supplier_id}
                    >
                      {supplier.supplier_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Warehouse *</label>

                <select
                  required
                  value={form.warehouseId}
                  onChange={(event) =>
                    updateForm("warehouseId", event.target.value)
                  }
                  disabled={!canSaveForm || form.sourceType === "ITEM_RECEIPT"}
                  className={inputClass}
                >
                  <option value="">Select Warehouse</option>

                  {warehouses.map((warehouse) => (
                    <option
                      key={warehouse.warehouse_id}
                      value={warehouse.warehouse_id}
                    >
                      {warehouse.warehouse_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 02 INVOICE ITEMS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="02"
              title="Invoice Items"
              subtitle={
                form.sourceType === "MANUAL"
                  ? "Select a product, enter its details, then press Enter or click Add."
                  : "Items are loaded from the selected Item Receipt."
              }
              tone="indigo"
            />

            {/* QUICK ITEM ENTRY */}
            {form.sourceType === "MANUAL" && canSaveForm && (
              <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <label className={labelClass}>Item / Product *</label>

                    <select
                      value={newItem.productId}
                      onChange={(event) => selectNewProduct(event.target.value)}
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    >
                      <option value="">Select Product</option>

                      {products.map((product) => (
                        <option key={product.id} value={product.id}>
                          {product.sku
                            ? `${product.sku} - ${product.name}`
                            : product.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label className={labelClass}>Description *</label>

                    <input
                      type="text"
                      value={newItem.description}
                      onChange={(event) =>
                        updateNewItem("description", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="Enter item description"
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={labelClass}>Unit of Measure *</label>

                    <input
                      type="text"
                      value={newItem.uom}
                      onChange={(event) =>
                        updateNewItem("uom", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="PCS"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-[repeat(5,minmax(0,1fr))_auto] xl:items-end">
                  <div className="min-w-0">
                    <label className={labelClass}>Quantity *</label>

                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={newItem.quantity}
                      onChange={(event) =>
                        updateNewItem("quantity", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={labelClass}>Unit Cost *</label>

                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={newItem.unitCost}
                      onChange={(event) =>
                        updateNewItem("unitCost", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={labelClass}>Discount</label>

                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={newItem.discount}
                      onChange={(event) =>
                        updateNewItem("discount", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={labelClass}>Tax</label>

                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={newItem.tax}
                      onChange={(event) =>
                        updateNewItem("tax", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={inputClass}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={labelClass}>Line Total</label>

                    <div className="flex h-[42px] items-center justify-end overflow-hidden rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                      <span className="truncate">
                        {money(
                          Number(newItem.quantity || 0) *
                            Number(newItem.unitCost || 0) -
                            Number(newItem.discount || 0) +
                            Number(newItem.tax || 0),
                        )}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={addItem}
                    disabled={!canSaveForm}
                    className="col-span-2 inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 xl:col-span-1"
                  >
                    <Icon name="plus" className="h-4 w-4" />
                    Add
                  </button>
                </div>

                {newItemError && (
                  <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                    {newItemError}
                  </p>
                )}
              </div>
            )}

            {loadingReceipt && (
              <p className="mb-3 text-sm font-medium text-indigo-600 dark:text-indigo-300">
                Loading receipt items...
              </p>
            )}

            {/* ITEMS TOOLBAR */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {form.items.length} item{form.items.length === 1 ? "" : "s"}{" "}
                added
              </p>

              <ColumnsMenu columns={ITEM_COLUMNS} state={itemCols} />
            </div>

            {/* The scrollbar appears only when the visible columns are wider
                than the container. */}
            {displayedItemColumns.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Only the Action column is selected, and it is not available
                right now. Choose another column from the Columns menu.
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
                <table
                  style={{ minWidth: `${itemTableMinWidth}px` }}
                  className="w-full text-left text-sm"
                >
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      {displayedItemColumns.map((column) => (
                        <th key={column.key} className={itemThClass}>
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {form.items.map((item, index) => (
                      <tr
                        key={`${index}-${item.itemReceiptItemId}`}
                        className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        {displayedItemColumns.map((column) =>
                          renderItemCell(column.key, item, index),
                        )}
                      </tr>
                    ))}

                    {form.items.length === 0 && (
                      <tr>
                        <td
                          colSpan={displayedItemColumns.length}
                          className="px-4 py-12 text-center"
                        >
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                            <Icon name="plus" className="h-6 w-6" />
                          </div>

                          <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                            No items added
                          </p>

                          <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                            {form.sourceType === "MANUAL"
                              ? "Use the item entry bar above to add your first item."
                              : "Select an approved Item Receipt to load its items."}
                          </p>
                        </td>
                      </tr>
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
              subtitle="Add optional notes and review the invoice totals."
              tone="emerald"
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
              <div>
                <label className={labelClass}>Notes</label>

                <textarea
                  rows={5}
                  value={form.notes}
                  disabled={!canSaveForm}
                  onChange={(event) => updateForm("notes", event.target.value)}
                  placeholder="Enter invoice notes..."
                  className={inputClass}
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Invoice Summary
                  </h4>
                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    PKR
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {money(subtotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <label htmlFor="invoice-discount">Invoice Discount</label>

                    <input
                      id="invoice-discount"
                      type="number"
                      min="0"
                      step="any"
                      value={form.discount}
                      disabled={!canSaveForm}
                      onChange={(event) =>
                        updateForm("discount", event.target.value)
                      }
                      className={`${inputClass} max-w-[140px] text-right`}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <label htmlFor="invoice-tax">Additional Tax</label>

                    <input
                      id="invoice-tax"
                      type="number"
                      min="0"
                      step="any"
                      value={form.tax}
                      disabled={!canSaveForm}
                      onChange={(event) =>
                        updateForm("tax", event.target.value)
                      }
                      className={`${inputClass} max-w-[140px] text-right`}
                    />
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Grand Total
                      </span>
                      <span className="break-all text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                        {money(grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* FORM FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Fields marked with * are required.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className={secondaryButton}
              >
                Cancel
              </button>

              {canSaveForm && (
                <button
                  type="submit"
                  disabled={saving || loadingReceipt}
                  className={`${primaryButton} min-w-[170px]`}
                >
                  {saving ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Icon name="check" className="h-4 w-4" />
                      {isEditing ? "Update Draft" : "Save Draft"}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      {/* VIEW INVOICE */}

      {viewingInvoice && (
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                <Icon name="file" className="h-6 w-6" />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {viewingInvoice.purchase_number}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Purchase Invoice Details
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setViewingInvoice(null)}
              className={secondaryButton}
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-2 xl:grid-cols-3">
            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Supplier
              </p>
              <p className="mt-2 font-bold text-slate-900 dark:text-white">
                {viewingInvoice.supplier_name}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Warehouse
              </p>
              <p className="mt-2 font-bold text-slate-900 dark:text-white">
                {viewingInvoice.warehouse_name}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Invoice Date
              </p>
              <p className="mt-2 font-bold text-slate-900 dark:text-white">
                {String(viewingInvoice.purchase_date).slice(0, 10)}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Document Status
              </p>
              <div className="mt-2">
                <StatusBadge status={viewingInvoice.document_status} />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Payment Status
              </p>
              <div className="mt-2">
                <StatusBadge status={viewingInvoice.status} />
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/70">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Source
              </p>
              <p className="mt-2 font-bold text-slate-900 dark:text-white">
                {viewingInvoice.source_type}
              </p>
            </div>
          </div>

          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className={itemThClass}>Product</th>
                  <th className={itemThClass}>UOM</th>
                  <th className={itemThClass}>Quantity</th>
                  <th className={itemThClass}>Unit Cost</th>
                  <th className={itemThClass}>Discount</th>
                  <th className={itemThClass}>Tax</th>
                  <th className={itemThClass}>Total</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {viewingInvoice.items.map((item) => (
                  <tr
                    key={item.purchase_item_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <td className="px-3 py-3 font-semibold text-slate-900 dark:text-white">
                      {item.product_name || item.item_description}
                    </td>
                    <td className="px-3 py-3">{item.uom}</td>
                    <td className="px-3 py-3">{item.quantity}</td>
                    <td className="px-3 py-3">{money(item.unit_cost)}</td>
                    <td className="px-3 py-3">{money(item.discount)}</td>
                    <td className="px-3 py-3">{money(item.tax)}</td>
                    <td className="px-3 py-3 font-bold text-slate-900 dark:text-white">
                      {money(item.line_total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {money(viewingInvoice.subtotal)}
                  </span>
                </div>

                <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                  <span>Discount</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {money(viewingInvoice.discount)}
                  </span>
                </div>

                <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                  <span>Tax</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {money(viewingInvoice.tax)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Grand Total
                  </span>
                  <span className="text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                    Rs. {money(viewingInvoice.total_amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INVOICE LIST (no overflow-hidden, so the Columns dropdown is never clipped) */}

      {!showForm && !viewingInvoice && (
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Purchase Invoice History
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                View and manage supplier invoices.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                {filteredInvoices.length} records
              </span>

              <ColumnsMenu columns={HISTORY_COLUMNS} state={historyCols} />
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
            <input
              type="search"
              placeholder="Search invoice, supplier..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={`${inputClass} flex-1`}
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={`${inputClass} sm:w-[200px]`}
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="APPROVED">Approved</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 p-16">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Loading Purchase Invoices...
              </p>
            </div>
          ) : (
            /* The scrollbar appears only when the visible columns are wider
               than the container. */
            <div className="w-full overflow-x-auto [scrollbar-width:thin]">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {hc.invoice && (
                      <th className={historyThClass}>Invoice Number</th>
                    )}
                    {hc.supplier && (
                      <th className={historyThClass}>Supplier</th>
                    )}
                    {hc.warehouse && (
                      <th className={historyThClass}>Warehouse</th>
                    )}
                    {hc.date && <th className={historyThClass}>Date</th>}
                    {hc.source && <th className={historyThClass}>Source</th>}
                    {hc.total && (
                      <th className={`${historyThClass} !text-right`}>Total</th>
                    )}
                    {hc.documentStatus && (
                      <th className={historyThClass}>Document Status</th>
                    )}
                    {hc.paymentStatus && (
                      <th className={historyThClass}>Payment Status</th>
                    )}
                    {hc.actions && (
                      <th className={`${historyThClass} !text-center`}>
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredInvoices.map((invoice) => (
                    <tr
                      key={invoice.purchase_id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      {hc.invoice && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            onClick={() => viewInvoice(invoice.purchase_id)}
                            className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                          >
                            {invoice.purchase_number}
                          </button>
                        </td>
                      )}

                      {hc.supplier && (
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800 dark:text-slate-100">
                          {invoice.supplier_name || "-"}
                        </td>
                      )}

                      {hc.warehouse && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {invoice.warehouse_name || "-"}
                        </td>
                      )}

                      {hc.date && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {String(invoice.purchase_date).slice(0, 10)}
                        </td>
                      )}

                      {hc.source && (
                        <td className="whitespace-nowrap px-5 py-4">
                          {invoice.source_type === "ITEM_RECEIPT" ? (
                            <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              ITEM_RECEIPT
                            </span>
                          ) : (
                            <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              {invoice.source_type || "MANUAL"}
                            </span>
                          )}
                        </td>
                      )}

                      {hc.total && (
                        <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                          Rs. {money(invoice.total_amount)}
                        </td>
                      )}

                      {hc.documentStatus && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <StatusBadge status={invoice.document_status} />
                        </td>
                      )}

                      {hc.paymentStatus && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <StatusBadge status={invoice.status} />
                        </td>
                      )}

                      {hc.actions && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => viewInvoice(invoice.purchase_id)}
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                            >
                              View
                            </button>

                            {invoice.document_status === "DRAFT" && (
                              <>
                                {canUpdate && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        editInvoice(invoice.purchase_id)
                                      }
                                      className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                                    >
                                      Edit
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => approveInvoice(invoice)}
                                      disabled={saving}
                                      className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                                    >
                                      Approve
                                    </button>
                                  </>
                                )}

                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => deleteInvoice(invoice)}
                                    disabled={saving}
                                    className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                                  >
                                    Delete
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}

                  {filteredInvoices.length === 0 && (
                    <tr>
                      <td
                        colSpan={historyCols.visibleCount}
                        className="px-6 py-16 text-center"
                      >
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                          <Icon name="file" className="h-7 w-7" />
                        </div>

                        <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                          No Purchase Invoices found
                        </p>

                        {canCreate && (
                          <>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                              Create a Purchase Invoice to get started.
                            </p>

                            <button
                              type="button"
                              onClick={openNewInvoice}
                              className={`${primaryButton} mt-4`}
                            >
                              <Icon name="plus" className="h-4 w-4" />
                              Create Purchase Invoice
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
            <span>
              Showing {filteredInvoices.length} of {invoices.length} invoices
            </span>

            <span>Amounts displayed in PKR format.</span>
          </div>
        </section>
      )}
    </div>
  );
}
