"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  Boxes,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FileText,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  X,
} from "lucide-react";

// ============================================================
// CONSTANTS
// ============================================================

const API_URL = "/api/item-receipts";
const PERMISSION_KEY = "item_receipts";

function getToday() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

const EMPTY_FORM = {
  sourceType: "MANUAL",
  supplierId: "",
  warehouseId: "",
  purchaseOrderId: "",
  pendingItemReceiptId: "",
  receiptDate: getToday(),
  remarks: "",
};

function createEmptyItem() {
  return {
    productId: "",
    purchaseOrderItemId: "",
    pendingItemReceiptItemId: "",
    itemDescription: "",
    uom: "PCS",
    quantityReceived: "1",
    unitCost: "0",
    remarks: "",
  };
}

const INPUT_CLASS =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const READONLY_INPUT_CLASS = INPUT_CLASS.replace(
  "bg-white",
  "bg-slate-100",
).replace("dark:bg-slate-800", "dark:bg-slate-700/50");

const LABEL_CLASS =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const PRIMARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const PAGE_CLASS =
  "item-receipts-page erp-listing-bg min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8";
System.Collections.Hashtable.FormClass

const HISTORY_TH_CLASS =
  "whitespace-nowrap px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300";

const ITEM_TH_CLASS =
  "whitespace-nowrap px-3 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

// ============================================================
// COLUMN DEFINITIONS
// ============================================================

const HISTORY_COLUMNS = [
  { key: "receipt", label: "Receipt Number", width: 170 },
  { key: "supplier", label: "Supplier", width: 190 },
  { key: "warehouse", label: "Warehouse", width: 170 },
  { key: "source", label: "Source", width: 190 },
  { key: "date", label: "Receipt Date", width: 140 },
  { key: "quantity", label: "Quantity", width: 120 },
  { key: "status", label: "Status", width: 130 },
  { key: "actions", label: "Actions", width: 290 },
];

const ITEM_COLUMNS = [
  { key: "rowNumber", label: "#", width: 56 },
  { key: "product", label: "Product", width: 240 },
  { key: "description", label: "Item Description", width: 210 },
  { key: "uom", label: "UOM", width: 100 },
  { key: "quantity", label: "Received Quantity", width: 150 },
  { key: "unitCost", label: "Unit Cost", width: 130 },
  { key: "lineTotal", label: "Line Total", width: 150 },
  { key: "remarks", label: "Item Remarks", width: 190 },
  { key: "action", label: "Action", width: 100 },
];

// ============================================================
// COLUMN VISIBILITY (localStorage via useSyncExternalStore)
// ============================================================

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

// ============================================================
// HELPERS
// ============================================================

async function readResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || data.error || "The request could not be completed.",
    );
  }

  return data;
}

function formatDate(value) {
  if (!value) return "-";

  const date = String(value).slice(0, 10);
  const [year, month, day] = date.split("-");

  if (!year || !month || !day) return date;

  return `${day}-${month}-${year}`;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 3,
  });
}

function formatCurrency(value) {
  return `PKR ${Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getSourceLabel(source) {
  const value = String(source || "").toUpperCase();

  if (value === "PURCHASE_ORDER") return "Purchase Order";

  if (value === "PENDING_ITEM_RECEIPT") {
    return "Pending Item Receipt";
  }

  return "Manual";
}

function getProductId(product) {
  return product.product_id ?? product.productId ?? product.id;
}

function getProductName(product) {
  return product.product_name || product.productName || product.name || "";
}

function getProductUnit(product) {
  return product.unit || product.purchase_unit || product.uom || "PCS";
}

function normalizeProducts(data) {
  const products = Array.isArray(data)
    ? data
    : data.products || data.data || data.items || [];

  return products.filter((product) => getProductId(product));
}

function normalizeReceiptItem(item) {
  return {
    productId: item.product_id ? String(item.product_id) : "",

    purchaseOrderItemId: item.purchase_order_item_id
      ? String(item.purchase_order_item_id)
      : "",

    pendingItemReceiptItemId: item.pending_item_receipt_item_id
      ? String(item.pending_item_receipt_item_id)
      : "",

    itemDescription: item.item_description || item.product_name || "",

    uom: item.uom || item.product_unit || "PCS",

    quantityReceived: String(
      item.quantity_received ?? item.quantityReceived ?? 1,
    ),

    unitCost: String(item.unit_cost ?? item.unitCost ?? 0),

    remarks: item.remarks || "",
  };
}

// ============================================================
// SMALL COMPONENTS
// ============================================================

function GlobalStyles() {
  return (
    <style jsx global>{`
      .item-receipts-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
      }

      html[data-theme="dark"] .item-receipts-page {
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

      .item-receipts-page * {
        box-sizing: border-box;
      }

      .item-receipts-page button {
        transition:
          background-color 160ms ease,
          box-shadow 160ms ease,
          transform 160ms ease;
      }

      .item-receipts-page button:not(:disabled):active {
        transform: translateY(1px);
      }

      .item-receipts-page input:not([readonly]),
      .item-receipts-page select,
      .item-receipts-page textarea:not([readonly]) {
        color: #1e293b;
        background-color: #fff;
      }

      html[data-theme="dark"] .item-receipts-page input:not([readonly]),
      html[data-theme="dark"] .item-receipts-page select,
      html[data-theme="dark"] .item-receipts-page textarea:not([readonly]) {
        color: #f1f5f9;
        background-color: #1e293b;
        border-color: #475569;
        color-scheme: dark;
      }

      html[data-theme="dark"] .item-receipts-page input::placeholder,
      html[data-theme="dark"] .item-receipts-page textarea::placeholder {
        color: #94a3b8;
      }

      .item-receipts-page input:focus,
      .item-receipts-page select:focus,
      .item-receipts-page textarea:focus {
        outline: none;
        border-color: #3b82f6;
        box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
      }

      .item-receipts-page table {
        border-collapse: separate;
        border-spacing: 0;
      }

      .item-receipts-page th {
        white-space: nowrap;
      }

      #receipt-preview {
        background: #fff;
        color: #0f172a;
        color-scheme: light;
      }

      @media print {
        @page {
          size: auto;
          margin: 12mm;
        }

        body * {
          visibility: hidden !important;
        }

        #receipt-preview,
        #receipt-preview * {
          visibility: visible !important;
        }

        #receipt-preview {
          position: absolute;
          inset: 0 auto auto 0;
          width: 100%;
          padding: 0 !important;
          background: #fff !important;
          color: #0f172a !important;
          box-shadow: none !important;
        }

        #receipt-preview table {
          width: 100%;
        }
      }
    `}</style>
  );
}

function Field({ label, required, children, hint, className = "" }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label className={LABEL_CLASS}>
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      {children}

      {hint && (
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      )}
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

function StatusBadge({ status }) {
  const value = String(status || "DRAFT").toUpperCase();

  const styles =
    value === "APPROVED"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30"
      : value === "CANCELLED"
        ? "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30"
        : "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30";

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${styles}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}

function SummaryCard({ title, value, description, icon: Icon, color = "blue" }) {
  const tiles = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
    emerald:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
    amber:
      "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
    violet:
      "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          {title}
        </p>

        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            tiles[color] || tiles.blue
          }`}
        >
          <Icon size={20} />
        </span>
      </div>

      <p className="mt-4 break-words text-3xl font-black tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
        {description}
      </p>
    </div>
  );
}

function AlertBanner({ type = "error", message, onClose }) {
  if (!message) return null;

  const isSuccess = type === "success";

  return (
    <div
      role={isSuccess ? "status" : "alert"}
      className={`flex items-start gap-3 rounded-2xl border p-4 text-sm shadow-sm ${
        isSuccess
          ? "border-emerald-200 bg-emerald-50 font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
          : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
      }`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          isSuccess
            ? "bg-emerald-100 dark:bg-emerald-900/70"
            : "bg-red-100 dark:bg-red-900/70"
        }`}
      >
        {isSuccess ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
      </span>

      <div className="min-w-0 flex-1 pt-1 leading-6">{message}</div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="rounded-lg p-1 opacity-70 hover:opacity-100"
        >
          <X size={16} />
        </button>
      )}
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
        <Eye size={16} />
        Columns
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          {state.visibleCount}/{columns.length}
        </span>
        <ChevronDown
          size={14}
          className={`transition ${open ? "rotate-180" : ""}`}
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

// ============================================================
// MAIN PAGE
// ============================================================

export default function ItemReceiptsPage() {
  // --------------------------------------------------------
  // STATE
  // --------------------------------------------------------

  const [receipts, setReceipts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [pendingReceipts, setPendingReceipts] = useState([]);
  const [products, setProducts] = useState([]);

  const [form, setForm] = useState({ ...EMPTY_FORM });

  // Saved-in-form items
  const [items, setItems] = useState([]);

  // Quick Item Entry fields
  const [newItem, setNewItem] = useState(createEmptyItem());
  const [newItemError, setNewItemError] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  const [mode, setMode] = useState("LIST");
  const [currentReceipt, setCurrentReceipt] = useState(null);
  const [editingId, setEditingId] = useState(null);

  const [permissions, setPermissions] = useState({
    canView: true,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  });

  // Column visibility (must stay above the early returns below)
  const historyCols = useColumnVisibility(
    "item-receipts.columns",
    HISTORY_COLUMNS,
  );
  const itemCols = useColumnVisibility(
    "item-receipt-items.columns",
    ITEM_COLUMNS,
  );

  // --------------------------------------------------------
  // PERMISSIONS
  // --------------------------------------------------------

  const loadPermissions = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/my-permissions", {
        cache: "no-store",
      });

      if (!response.ok) return;

      const data = await response.json();

      const permissionRows = Array.isArray(data)
        ? data
        : data.permissions || data.data || [];

      const permission = permissionRows.find(
        (item) =>
          item.permission_key === PERMISSION_KEY ||
          item.permissionKey === PERMISSION_KEY,
      );

      if (permission) {
        setPermissions({
          canView: permission.can_view ?? permission.canView ?? false,

          canCreate: permission.can_create ?? permission.canCreate ?? false,

          canUpdate: permission.can_update ?? permission.canUpdate ?? false,

          canDelete: permission.can_delete ?? permission.canDelete ?? false,
        });
      } else {
        setPermissions({
          canView: false,
          canCreate: false,
          canUpdate: false,
          canDelete: false,
        });
      }
    } catch (err) {
      console.error("Permission loading error:", err);
    }
  }, []);

  // --------------------------------------------------------
  // LOAD DATA
  // --------------------------------------------------------

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [receiptResponse, productResponse] = await Promise.all([
        fetch(API_URL, { cache: "no-store" }),
        fetch("/api/products", { cache: "no-store" }),
      ]);

      const data = await readResponse(receiptResponse);

      const productData = productResponse.ok
        ? await productResponse.json().catch(() => ({}))
        : {};

      setReceipts(data.receipts || []);
      setSuppliers(data.suppliers || []);
      setWarehouses(data.warehouses || []);
      setPurchaseOrders(data.purchaseOrders || []);
      setPendingReceipts(data.pendingReceipts || []);
      setProducts(normalizeProducts(productData));
    } catch (err) {
      setError(err.message || "Failed to load Item Receipts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const initializePage = async () => {
      if (cancelled) return;

      await Promise.all([loadPermissions(), fetchData()]);
    };

    initializePage();

    return () => {
      cancelled = true;
    };
  }, [loadPermissions, fetchData]);

  // --------------------------------------------------------
  // FORM HELPERS
  // --------------------------------------------------------

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function updateItem(index, field, value) {
    setItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  function updateNewItem(field, value) {
    setNewItem((previous) => ({
      ...previous,
      [field]: value,
    }));

    setNewItemError("");
  }

  // Product selection for an existing item row
  function selectProduct(index, productId) {
    const product = products.find(
      (item) => String(getProductId(item)) === String(productId),
    );

    setItems((previous) =>
      previous.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        if (!product) {
          return { ...item, productId: "" };
        }

        return {
          ...item,
          productId: String(getProductId(product)),
          itemDescription: getProductName(product),
          uom: getProductUnit(product),
          unitCost: String(
            product.cost_price ?? product.purchase_price ?? item.unitCost ?? 0,
          ),
        };
      }),
    );
  }

  // Product selection for Quick Item Entry
  function selectNewProduct(productId) {
    const product = products.find(
      (item) => String(getProductId(item)) === String(productId),
    );

    if (!product) {
      setNewItem((previous) => ({
        ...previous,
        productId: "",
      }));
      return;
    }

    setNewItem((previous) => ({
      ...previous,
      productId: String(getProductId(product)),
      itemDescription: getProductName(product),
      uom: getProductUnit(product),
      unitCost: String(
        product.cost_price ?? product.purchase_price ?? previous.unitCost ?? 0,
      ),
    }));

    setNewItemError("");
  }

  // Add completed item from Quick Item Entry
  function addItem() {
    setNewItemError("");

    if (
      form.sourceType === "PURCHASE_ORDER" ||
      form.sourceType === "PENDING_ITEM_RECEIPT"
    ) {
      setNewItemError(
        "Quick Item Entry is available for Manual receipts. Source-linked items are loaded from their source document.",
      );
      return;
    }

    if (!newItem.itemDescription.trim()) {
      setNewItemError("Please enter an item description.");
      return;
    }

    if (!newItem.uom.trim()) {
      setNewItemError("Please enter the unit of measurement.");
      return;
    }

    const quantity = Number(newItem.quantityReceived);
    const unitCost = Number(newItem.unitCost);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setNewItemError("Received quantity must be greater than zero.");
      return;
    }

    if (!Number.isFinite(unitCost) || unitCost < 0) {
      setNewItemError("Unit cost cannot be negative.");
      return;
    }

    const itemToAdd = {
      ...newItem,
      productId: newItem.productId || "",
      itemDescription: newItem.itemDescription.trim(),
      uom: newItem.uom.trim(),
      quantityReceived: String(quantity),
      unitCost: String(unitCost),
      remarks: newItem.remarks.trim(),
    };

    setItems((previous) => [...previous, itemToAdd]);
    setNewItem(createEmptyItem());
    setNewItemError("");

    setMessage("Item added to the receipt. Save the receipt to store it.");
  }

  function handleQuickKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault(); // stop Enter from submitting the receipt form
      addItem();
    }
  }

  function removeItem(index) {
    setItems((previous) =>
      previous.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  function resetForm() {
    setForm({
      ...EMPTY_FORM,
      receiptDate: getToday(),
    });

    setItems([]);
    setNewItem(createEmptyItem());
    setNewItemError("");
    setEditingId(null);
    setCurrentReceipt(null);
    setMode("LIST");
  }

  // --------------------------------------------------------
  // LOAD PENDING ITEM RECEIPT
  // --------------------------------------------------------

  async function loadPendingReceipt(pendingId) {
    if (!pendingId) return;

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/pending-item-receipts/${pendingId}`, {
        cache: "no-store",
      });

      const data = await readResponse(response);

      const receipt = data.receipt || data.pendingReceipt || data.data;

      const sourceItems = data.items || receipt?.items || [];

      if (!receipt) {
        throw new Error("Pending Item Receipt details were not returned.");
      }

      setForm((previous) => ({
        ...previous,
        sourceType: "PENDING_ITEM_RECEIPT",
        pendingItemReceiptId: String(pendingId),
        purchaseOrderId: "",
        supplierId: String(receipt.supplier_id || ""),
        receiptDate: getToday(),
        remarks: receipt.remarks || "",
      }));

      setItems(
        sourceItems.map((item) => ({
          productId: item.product_id ? String(item.product_id) : "",

          purchaseOrderItemId: item.purchase_order_item_id
            ? String(item.purchase_order_item_id)
            : "",

          pendingItemReceiptItemId: String(
            item.pending_item_receipt_item_id || item.id || "",
          ),

          itemDescription: item.item_description || item.product_name || "",

          uom: item.uom || "PCS",

          quantityReceived: String(item.quantity_expected ?? 1),

          unitCost: String(item.unit_cost ?? item.unit_price ?? 0),

          remarks: item.remarks || "",
        })),
      );

      setNewItem(createEmptyItem());

      setMessage(
        "Pending Item Receipt loaded. Review actual received quantities before saving.",
      );
    } catch (err) {
      setError(err.message || "Unable to load Pending Item Receipt.");
    } finally {
      setProcessing(false);
    }
  }

  // --------------------------------------------------------
  // FORM MODES
  // --------------------------------------------------------

  function openCreate() {
    if (!permissions.canCreate) {
      setError("You do not have permission to create Item Receipts.");
      return;
    }

    setError("");
    setMessage("");
    setEditingId(null);
    setCurrentReceipt(null);

    setForm({
      ...EMPTY_FORM,
      receiptDate: getToday(),
    });

    setItems([]);
    setNewItem(createEmptyItem());
    setNewItemError("");
    setMode("CREATE");
  }

  async function openEdit(receipt) {
    if (!permissions.canUpdate) {
      setError("You do not have permission to edit Item Receipts.");
      return;
    }

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/${receipt.item_receipt_id}`, {
        cache: "no-store",
      });

      const data = await readResponse(response);
      const detail = data.receipt;

      if (!detail) {
        throw new Error("Receipt details not found.");
      }

      if (String(detail.status).toUpperCase() !== "DRAFT") {
        throw new Error("Only draft receipts can be edited.");
      }

      setEditingId(detail.item_receipt_id);
      setCurrentReceipt(detail);

      setForm({
        sourceType: detail.source_type || "MANUAL",
        supplierId: String(detail.supplier_id || ""),
        warehouseId: String(detail.warehouse_id || ""),
        purchaseOrderId: String(detail.purchase_order_id || ""),
        pendingItemReceiptId: String(detail.pending_item_receipt_id || ""),
        receiptDate: String(detail.receipt_date).slice(0, 10),
        remarks: detail.remarks || "",
      });

      setItems((data.items || []).map(normalizeReceiptItem));
      setNewItem(createEmptyItem());
      setNewItemError("");
      setMode("EDIT");
    } catch (err) {
      setError(err.message || "Failed to load receipt.");
    } finally {
      setProcessing(false);
    }
  }

  async function openView(receipt) {
    setProcessing(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/${receipt.item_receipt_id}`, {
        cache: "no-store",
      });

      const data = await readResponse(response);

      setCurrentReceipt({
        ...data.receipt,
        items: data.items || [],
        summary: data.summary || {},
      });

      setMode("VIEW");
    } catch (err) {
      setError(err.message || "Failed to load receipt.");
    } finally {
      setProcessing(false);
    }
  }

  // --------------------------------------------------------
  // PURCHASE ORDER ITEM LOADING
  // --------------------------------------------------------

  async function handlePurchaseOrderChange(purchaseOrderId) {
    updateForm("purchaseOrderId", purchaseOrderId);

    setError("");
    setMessage("");
    setItems([]);
    setNewItem(createEmptyItem());

    if (!purchaseOrderId) {
      updateForm("supplierId", "");
      return;
    }

    const selected = purchaseOrders.find(
      (po) => String(po.purchase_order_id) === String(purchaseOrderId),
    );

    if (selected?.supplier_id) {
      updateForm("supplierId", String(selected.supplier_id));
    }

    setProcessing(true);

    try {
      const response = await fetch(
        `/api/purchase-orders/${encodeURIComponent(purchaseOrderId)}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load Purchase Order details.");
      }

      const purchaseOrder = data.purchaseOrder;

      if (!purchaseOrder) {
        throw new Error("Purchase Order details were not found.");
      }

      if (purchaseOrder.supplier_id) {
        updateForm("supplierId", String(purchaseOrder.supplier_id));
      }

      const orderItems = Array.isArray(purchaseOrder.items)
        ? purchaseOrder.items
        : [];

      if (orderItems.length === 0) {
        throw new Error("This Purchase Order does not contain any items.");
      }

      const populatedItems = orderItems
        .map((item) => {
          const remainingQuantity = Math.max(
            0,
            Number(item.remaining_quantity ?? item.quantity ?? 0),
          );

          return {
            productId: item.product_id ? String(item.product_id) : "",

            purchaseOrderItemId: String(item.purchase_order_item_id),

            pendingItemReceiptItemId: "",

            itemDescription: item.item_description || item.product_name || "",

            uom: item.uom || "PCS",

            quantityReceived: String(remainingQuantity),

            unitCost: String(item.unit_price ?? 0),

            remarks: item.remarks || "",
          };
        })
        .filter((item) => Number(item.quantityReceived) > 0);

      if (populatedItems.length === 0) {
        throw new Error(
          "All items in this Purchase Order have already been received.",
        );
      }

      setItems(populatedItems);

      setMessage(
        `${purchaseOrder.purchase_order_number} loaded successfully. ${populatedItems.length} remaining item(s) added.`,
      );
    } catch (err) {
      setItems([]);
      setError(err.message || "Unable to load Purchase Order items.");
    } finally {
      setProcessing(false);
    }
  }

  // --------------------------------------------------------
  // SAVE RECEIPT
  // --------------------------------------------------------

  async function saveReceipt(event) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (!form.supplierId) {
        throw new Error("Please select a supplier.");
      }

      if (!form.warehouseId) {
        throw new Error("Please select a warehouse.");
      }

      if (!form.receiptDate) {
        throw new Error("Receipt date is required.");
      }

      if (form.sourceType === "PURCHASE_ORDER" && !form.purchaseOrderId) {
        throw new Error("Please select a Purchase Order.");
      }

      if (
        form.sourceType === "PENDING_ITEM_RECEIPT" &&
        !form.pendingItemReceiptId
      ) {
        throw new Error("Please select a Pending Item Receipt.");
      }

      if (items.length === 0) {
        throw new Error("Please add at least one item.");
      }

      const validItems = items.filter(
        (item) =>
          item.itemDescription.trim() &&
          Number.isFinite(Number(item.quantityReceived)) &&
          Number(item.quantityReceived) > 0,
      );

      if (validItems.length !== items.length) {
        throw new Error(
          "Every item must have a description and a quantity greater than zero.",
        );
      }

      for (const item of validItems) {
        if (
          !Number.isFinite(Number(item.unitCost)) ||
          Number(item.unitCost) < 0
        ) {
          throw new Error(`Invalid unit cost for ${item.itemDescription}.`);
        }

        if (!item.uom.trim()) {
          throw new Error(`Please enter UOM for ${item.itemDescription}.`);
        }
      }

      const payload = {
        sourceType: form.sourceType,
        supplierId: Number(form.supplierId),
        warehouseId: Number(form.warehouseId),
        receiptDate: form.receiptDate,
        remarks: form.remarks,

        ...(form.sourceType === "PURCHASE_ORDER" && {
          purchaseOrderId: Number(form.purchaseOrderId),
        }),

        ...(form.sourceType === "PENDING_ITEM_RECEIPT" && {
          pendingItemReceiptId: Number(form.pendingItemReceiptId),
        }),

        items: validItems.map((item) => ({
          productId: item.productId ? Number(item.productId) : null,

          purchaseOrderItemId: item.purchaseOrderItemId
            ? Number(item.purchaseOrderItemId)
            : null,

          pendingItemReceiptItemId: item.pendingItemReceiptItemId
            ? Number(item.pendingItemReceiptItemId)
            : null,

          itemDescription: item.itemDescription.trim(),
          uom: item.uom,
          quantityReceived: Number(item.quantityReceived),
          unitCost: Number(item.unitCost || 0),
          remarks: item.remarks,
        })),
      };

      const isEditing = Boolean(editingId);

      const response = await fetch(
        isEditing ? `${API_URL}/${editingId}` : API_URL,
        {
          method: isEditing ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await readResponse(response);

      await fetchData();
      resetForm();

      setMessage(
        isEditing
          ? "Item Receipt updated successfully."
          : `Item Receipt ${data.receipt?.receipt_number || ""} created successfully as a draft.`,
      );
    } catch (err) {
      setError(err.message || "Unable to save Item Receipt.");
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------------
  // APPROVE RECEIPT
  // --------------------------------------------------------

  async function approveReceipt(receipt) {
    if (!permissions.canUpdate) {
      setError("You do not have permission to approve Item Receipts.");
      return;
    }

    const confirmed = window.confirm(
      `Approve ${receipt.receipt_number}?\n\nThis will increase warehouse stock and create inventory ledger transactions.`,
    );

    if (!confirmed) return;

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/${receipt.item_receipt_id}/approve`,
        { method: "POST" },
      );

      await readResponse(response);
      await fetchData();

      setCurrentReceipt(null);
      setMode("LIST");

      setMessage(
        `${receipt.receipt_number} approved successfully. Inventory has been updated.`,
      );
    } catch (err) {
      setError(err.message || "Unable to approve receipt.");
    } finally {
      setProcessing(false);
    }
  }

  // --------------------------------------------------------
  // DELETE RECEIPT
  // --------------------------------------------------------

  async function deleteReceipt(receipt) {
    if (!permissions.canDelete) {
      setError("You do not have permission to delete Item Receipts.");
      return;
    }

    if (String(receipt.status).toUpperCase() !== "DRAFT") {
      setError("Only draft receipts can be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Delete Item Receipt ${receipt.receipt_number}?\n\nThis action cannot be undone.`,
    );

    if (!confirmed) return;

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/${receipt.item_receipt_id}`, {
        method: "DELETE",
      });

      await readResponse(response);
      await fetchData();

      setMessage(`${receipt.receipt_number} deleted successfully.`);
    } catch (err) {
      setError(err.message || "Unable to delete receipt.");
    } finally {
      setProcessing(false);
    }
  }

  // --------------------------------------------------------
  // PRINT
  // --------------------------------------------------------

  function printReceipt(receipt) {
    if (!receipt) return;
    window.print();
  }

  // --------------------------------------------------------
  // FILTERS AND SUMMARY
  // --------------------------------------------------------

  const filteredReceipts = useMemo(() => {
    const searchValue = search.toLowerCase().trim();

    return receipts.filter((receipt) => {
      const matchesSearch =
        !searchValue ||
        [
          receipt.receipt_number,
          receipt.supplier_name,
          receipt.warehouse_name,
          receipt.purchase_order_number,
          receipt.pending_receipt_number,
        ].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(searchValue),
        );

      const matchesStatus =
        statusFilter === "ALL" ||
        String(receipt.status).toUpperCase() === statusFilter;

      const matchesSource =
        sourceFilter === "ALL" ||
        String(receipt.source_type).toUpperCase() === sourceFilter;

      return matchesSearch && matchesStatus && matchesSource;
    });
  }, [receipts, search, statusFilter, sourceFilter]);

  const summary = useMemo(
    () => ({
      total: receipts.length,

      draft: receipts.filter(
        (item) => String(item.status).toUpperCase() === "DRAFT",
      ).length,

      approved: receipts.filter(
        (item) => String(item.status).toUpperCase() === "APPROVED",
      ).length,

      totalQuantity: receipts.reduce(
        (total, item) => total + Number(item.total_quantity || 0),
        0,
      ),
    }),
    [receipts],
  );

  const formTotal = items.reduce(
    (total, item) =>
      total + Number(item.quantityReceived || 0) * Number(item.unitCost || 0),
    0,
  );

  const formQuantity = items.reduce(
    (total, item) => total + Number(item.quantityReceived || 0),
    0,
  );

  // --------------------------------------------------------
  // ITEM TABLE HELPERS
  // --------------------------------------------------------

  const displayedItemColumns = ITEM_COLUMNS.filter(
    (column) => itemCols.visible[column.key],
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
            <select
              className={`${INPUT_CLASS} min-w-[180px]`}
              value={item.productId}
              onChange={(event) => selectProduct(index, event.target.value)}
            >
              <option value="">Select Product</option>

              {products.map((product) => (
                <option
                  key={getProductId(product)}
                  value={getProductId(product)}
                >
                  {product.sku ? `${product.sku} - ` : ""}
                  {getProductName(product)}
                </option>
              ))}
            </select>
          </td>
        );

      case "description":
        return (
          <td key={key} className="min-w-[180px] px-2 py-2">
            <input
              className={`${INPUT_CLASS} min-w-[160px]`}
              value={item.itemDescription}
              onChange={(event) =>
                updateItem(index, "itemDescription", event.target.value)
              }
              required
            />
          </td>
        );

      case "uom":
        return (
          <td key={key} className="min-w-[90px] px-2 py-2">
            <input
              className={`${INPUT_CLASS} min-w-[80px]`}
              value={item.uom}
              onChange={(event) => updateItem(index, "uom", event.target.value)}
            />
          </td>
        );

      case "quantity":
        return (
          <td key={key} className="min-w-[120px] px-2 py-2">
            <input
              type="number"
              min="1"
              step="any"
              className={`${INPUT_CLASS} min-w-[110px]`}
              value={item.quantityReceived}
              onChange={(event) =>
                updateItem(index, "quantityReceived", event.target.value)
              }
              required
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
              className={`${INPUT_CLASS} min-w-[110px]`}
              value={item.unitCost}
              onChange={(event) =>
                updateItem(index, "unitCost", event.target.value)
              }
            />
          </td>
        );

      case "lineTotal":
        return (
          <td
            key={key}
            className="whitespace-nowrap px-3 py-4 font-bold text-slate-900 dark:text-white"
          >
            {formatCurrency(
              Number(item.quantityReceived || 0) * Number(item.unitCost || 0),
            )}
          </td>
        );

      case "remarks":
        return (
          <td key={key} className="min-w-[160px] px-2 py-2">
            <input
              className={`${INPUT_CLASS} min-w-[140px]`}
              value={item.remarks}
              onChange={(event) =>
                updateItem(index, "remarks", event.target.value)
              }
              placeholder="Optional item remarks"
            />
          </td>
        );

      case "action":
        return (
          <td key={key} className="px-2 py-3">
            <button
              type="button"
              onClick={() => removeItem(index)}
              title="Remove item"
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

  // --------------------------------------------------------
  // ACCESS CONTROL
  // --------------------------------------------------------

  if (!loading && !permissions.canView) {
    return (
      <main className={isFormMode ? FORM_PAGE_CLASS : PAGE_CLASS}>
        <GlobalStyles />

        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
              <AlertCircle size={30} />
            </div>

            <h2 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
              Access Restricted
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              You do not have permission to view Item Receipts. Please contact
              your administrator.
            </p>
          </div>
        </div>
      </main>
    );
  }

  // ========================================================
  // CREATE / EDIT FORM
  // ========================================================

  if (mode === "CREATE" || mode === "EDIT") {
    const isManual = form.sourceType === "MANUAL";

    return (
      <main className={isFormMode ? FORM_PAGE_CLASS : PAGE_CLASS}>
        <GlobalStyles />

        <AlertBanner message={error} onClose={() => setError("")} />

        <AlertBanner
          type="success"
          message={message}
          onClose={() => setMessage("")}
        />

        <form
          onSubmit={saveReceipt}
          onKeyDown={(event) => {
            // Pressing Enter inside a text field must never save the receipt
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
                <Package size={24} />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {mode === "EDIT" ? "Edit Item Receipt" : "Create Item Receipt"}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Record goods physically received from your supplier.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editingId && currentReceipt && (
                <>
                  <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      Receipt No.
                    </span>
                    <span className="text-slate-900 dark:text-white">
                      {currentReceipt.receipt_number}
                    </span>
                  </span>

                  <StatusBadge status={currentReceipt.status} />
                </>
              )}

              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className={SECONDARY_BUTTON}
              >
                Cancel
              </button>
            </div>
          </div>

          {/* 01 RECEIPT INFORMATION */}
          <section>
            <SectionHeading
              number="01"
              title="Receipt Information"
              subtitle="General supplier and warehouse details."
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="Receipt Number">
                <input
                  className={READONLY_INPUT_CLASS}
                  value={
                    currentReceipt?.receipt_number || "AUTO GENERATED ON SAVE"
                  }
                  readOnly
                />
              </Field>

              <Field label="Receipt Date" required>
                <input
                  type="date"
                  className={INPUT_CLASS}
                  value={form.receiptDate}
                  onChange={(event) =>
                    updateForm("receiptDate", event.target.value)
                  }
                  required
                />
              </Field>

              <Field label="Source Type" required>
                <select
                  className={INPUT_CLASS}
                  value={form.sourceType}
                  disabled={mode === "EDIT"}
                  onChange={(event) => {
                    const sourceType = event.target.value;

                    setForm((previous) => ({
                      ...previous,
                      sourceType,
                      purchaseOrderId: "",
                      pendingItemReceiptId: "",
                      supplierId: "",
                    }));

                    setItems([]);
                    setNewItem(createEmptyItem());
                    setNewItemError("");
                    setError("");
                    setMessage("");
                  }}
                  required
                >
                  <option value="MANUAL">Manual</option>
                  <option value="PURCHASE_ORDER">Purchase Order</option>
                  <option value="PENDING_ITEM_RECEIPT">
                    Pending Item Receipt
                  </option>
                </select>
              </Field>

              <Field label="Supplier" required>
                <select
                  className={INPUT_CLASS}
                  value={form.supplierId}
                  onChange={(event) =>
                    updateForm("supplierId", event.target.value)
                  }
                  required
                >
                  <option value="">Select Supplier</option>

                  {suppliers.map((supplier) => (
                    <option
                      key={supplier.supplier_id}
                      value={supplier.supplier_id}
                    >
                      {supplier.supplier_code
                        ? `${supplier.supplier_code} - `
                        : ""}
                      {supplier.supplier_name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Warehouse / Location" required>
                <select
                  className={INPUT_CLASS}
                  value={form.warehouseId}
                  onChange={(event) =>
                    updateForm("warehouseId", event.target.value)
                  }
                  required
                >
                  <option value="">Select Warehouse</option>

                  {warehouses.map((warehouse) => (
                    <option
                      key={warehouse.warehouse_id}
                      value={warehouse.warehouse_id}
                    >
                      {warehouse.warehouse_code
                        ? `${warehouse.warehouse_code} - `
                        : ""}
                      {warehouse.warehouse_name}
                    </option>
                  ))}
                </select>
              </Field>

              {form.sourceType === "PENDING_ITEM_RECEIPT" && (
                <Field label="Pending Item Receipt" required>
                  <select
                    className={INPUT_CLASS}
                    value={form.pendingItemReceiptId}
                    disabled={mode === "EDIT"}
                    onChange={(event) => {
                      const id = event.target.value;

                      updateForm("pendingItemReceiptId", id);

                      if (id) {
                        loadPendingReceipt(id);
                      } else {
                        setItems([]);
                      }
                    }}
                    required
                  >
                    <option value="">Select Pending Receipt</option>

                    {pendingReceipts.map((receipt) => (
                      <option
                        key={receipt.pending_item_receipt_id}
                        value={receipt.pending_item_receipt_id}
                      >
                        {receipt.receipt_number}
                        {" - "}
                        {receipt.supplier_name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {form.sourceType === "PURCHASE_ORDER" && (
                <Field
                  label="Purchase Order"
                  required
                  hint="Select an approved Purchase Order to load its remaining items."
                >
                  <select
                    className={INPUT_CLASS}
                    value={form.purchaseOrderId}
                    onChange={(event) =>
                      handlePurchaseOrderChange(event.target.value)
                    }
                    required
                  >
                    <option value="">Select Purchase Order</option>

                    {purchaseOrders.map((po) => (
                      <option
                        key={po.purchase_order_id}
                        value={po.purchase_order_id}
                      >
                        {po.purchase_order_number}
                        {" - "}
                        {po.supplier_name}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              <Field label="Remarks" className="md:col-span-2 xl:col-span-3">
                <textarea
                  rows={3}
                  className={INPUT_CLASS}
                  placeholder="Enter receipt notes or comments..."
                  value={form.remarks}
                  onChange={(event) =>
                    updateForm("remarks", event.target.value)
                  }
                />
              </Field>
            </div>
          </section>

          {/* 02 RECEIVED ITEMS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="02"
              title="Received Items"
              subtitle={
                isManual
                  ? "Enter one item, then press Enter or click Add."
                  : "Items are loaded from the selected source document."
              }
              tone="indigo"
            />

            {/* QUICK ITEM ENTRY */}
            {isManual && (
              <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Product</label>

                    <select
                      className={INPUT_CLASS}
                      value={newItem.productId}
                      onChange={(event) => selectNewProduct(event.target.value)}
                      onKeyDown={handleQuickKeyDown}
                    >
                      <option value="">Select Product (Optional)</option>

                      {products.map((product) => (
                        <option
                          key={getProductId(product)}
                          value={getProductId(product)}
                        >
                          {product.sku ? `${product.sku} - ` : ""}
                          {getProductName(product)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Item Description *</label>

                    <input
                      className={INPUT_CLASS}
                      value={newItem.itemDescription}
                      onChange={(event) =>
                        updateNewItem("itemDescription", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="Enter item description"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>UOM *</label>

                    <input
                      className={INPUT_CLASS}
                      value={newItem.uom}
                      onChange={(event) =>
                        updateNewItem("uom", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="PCS"
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,2fr)_auto] xl:items-end">
                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Received Quantity *</label>

                    <input
                      type="number"
                      min="1"
                      step="any"
                      className={INPUT_CLASS}
                      value={newItem.quantityReceived}
                      onChange={(event) =>
                        updateNewItem("quantityReceived", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Unit Cost</label>

                    <input
                      type="number"
                      min="0"
                      step="any"
                      className={INPUT_CLASS}
                      value={newItem.unitCost}
                      onChange={(event) =>
                        updateNewItem("unitCost", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Line Total</label>

                    <div className="flex h-[42px] items-center justify-end overflow-hidden rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                      <span className="truncate">
                        {formatCurrency(
                          Number(newItem.quantityReceived || 0) *
                            Number(newItem.unitCost || 0),
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="col-span-2 min-w-0 xl:col-span-1">
                    <label className={LABEL_CLASS}>Item Remarks</label>

                    <input
                      className={INPUT_CLASS}
                      value={newItem.remarks}
                      onChange={(event) =>
                        updateNewItem("remarks", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="Optional item remarks"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={addItem}
                    className="col-span-2 inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 xl:col-span-1"
                  >
                    <Plus size={16} />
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

            {/* ITEMS TOOLBAR */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {items.length} item{items.length === 1 ? "" : "s"} added
              </p>

              <ColumnsMenu columns={ITEM_COLUMNS} state={itemCols} />
            </div>

            {/* The scrollbar appears only when the visible columns are wider
                than the container. */}
            <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
              <table
                style={{ minWidth: `${itemTableMinWidth}px` }}
                className="w-full text-left text-sm"
              >
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {displayedItemColumns.map((column) => (
                      <th key={column.key} className={ITEM_TH_CLASS}>
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {items.map((item, index) => (
                    <tr
                      key={`${item.purchaseOrderItemId || item.pendingItemReceiptItemId || item.productId || "item"}-${index}`}
                      className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      {displayedItemColumns.map((column) =>
                        renderItemCell(column.key, item, index),
                      )}
                    </tr>
                  ))}

                  {items.length === 0 && (
                    <tr>
                      <td
                        colSpan={displayedItemColumns.length}
                        className="px-4 py-12 text-center"
                      >
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                          <Plus size={22} />
                        </div>

                        <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                          No items added
                        </p>

                        <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                          {isManual
                            ? "Use the item entry bar above to add your first item."
                            : "Select a source document to load its items."}
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 03 RECEIPT SUMMARY */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="03"
              title="Receipt Summary"
              subtitle="Review the received quantity and total amount before saving."
              tone="emerald"
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
              <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                Saving creates a draft. Stock changes only after approval, when
                received quantities are added to the selected warehouse and
                recorded in the inventory ledger.
              </p>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Receipt Summary
                  </h4>

                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    PKR
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Total Items</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {items.length}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Total Quantity</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatNumber(formQuantity)}
                    </span>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Total Amount
                      </span>
                      <span className="break-all text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                        {formatCurrency(formTotal)}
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
                onClick={resetForm}
                disabled={saving}
                className={SECONDARY_BUTTON}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || processing}
                className={`${PRIMARY_BUTTON} min-w-[170px]`}
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check size={16} />
                    {mode === "EDIT" ? "Update Receipt" : "Save as Draft"}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>

        {/* PROCESSING OVERLAY */}
        {processing && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
              <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Processing...
              </span>
            </div>
          </div>
        )}
      </main>
    );
  }

  // ========================================================
  // VIEW RECEIPT
  // ========================================================

  if (mode === "VIEW" && currentReceipt) {
    const viewItems = currentReceipt.items || [];

    return (
      <main className={isFormMode ? FORM_PAGE_CLASS : PAGE_CLASS}>
        <GlobalStyles />

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setCurrentReceipt(null);
                setMode("LIST");
              }}
              className={SECONDARY_BUTTON}
            >
              <ArrowLeft size={16} />
              Back
            </button>

            <div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                Item Receipt Details
              </h1>

              <p className="text-sm text-slate-500 dark:text-slate-400">
                {currentReceipt.receipt_number}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => printReceipt(currentReceipt)}
              className={SECONDARY_BUTTON}
            >
              <Printer size={16} />
              Print
            </button>

            {String(currentReceipt.status).toUpperCase() === "DRAFT" &&
              permissions.canUpdate && (
                <button
                  type="button"
                  onClick={() => openEdit(currentReceipt)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                >
                  <Pencil size={16} />
                  Edit
                </button>
              )}

            {String(currentReceipt.status).toUpperCase() === "DRAFT" &&
              permissions.canUpdate && (
                <button
                  type="button"
                  onClick={() => approveReceipt(currentReceipt)}
                  disabled={processing}
                  className={PRIMARY_BUTTON}
                >
                  <Check size={16} />
                  Approve
                </button>
              )}
          </div>
        </div>

        <div className="print:hidden">
          <AlertBanner message={error} onClose={() => setError("")} />
        </div>

        <section
          id="receipt-preview"
          className="rounded-3xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b-2 border-slate-900 pb-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <Package size={22} />
                </span>
                <h2 className="text-3xl font-black tracking-tight text-slate-900">
                  ITEM RECEIPT
                </h2>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Goods Receiving Document
              </p>
            </div>

            <div className="sm:text-right">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Receipt Number
              </p>

              <p className="mt-1 text-xl font-extrabold text-slate-900">
                {currentReceipt.receipt_number}
              </p>

              <div className="mt-2 sm:flex sm:justify-end">
                <StatusBadge status={currentReceipt.status} />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-b border-slate-200 py-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Supplier", currentReceipt.supplier_name],
              ["Warehouse", currentReceipt.warehouse_name],
              ["Receipt Date", formatDate(currentReceipt.receipt_date)],
              ["Source", getSourceLabel(currentReceipt.source_type)],
              ["Purchase Order", currentReceipt.purchase_order_number],
              ["Pending Receipt", currentReceipt.pending_receipt_number],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                  {label}
                </p>

                <p className="mt-2 font-bold text-slate-900">{value || "-"}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 w-full overflow-x-auto rounded-xl border border-slate-200 [scrollbar-width:thin]">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    #
                  </th>
                  <th className="px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Description
                  </th>
                  <th className="px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    UOM
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Received
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Unit Cost
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Total
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {viewItems.map((item, index) => (
                  <tr key={item.item_receipt_item_id || index}>
                    <td className="px-4 py-4 text-slate-500">{index + 1}</td>

                    <td className="px-4 py-4 font-bold text-slate-800">
                      {item.item_description || item.product_name || "-"}
                    </td>

                    <td className="px-4 py-4 text-slate-600">
                      {item.uom || "-"}
                    </td>

                    <td className="px-4 py-4 text-right font-semibold">
                      {formatNumber(item.quantity_received)}
                    </td>

                    <td className="px-4 py-4 text-right">
                      {formatCurrency(item.unit_cost)}
                    </td>

                    <td className="px-4 py-4 text-right font-bold">
                      {formatCurrency(item.line_total)}
                    </td>
                  </tr>
                ))}

                {viewItems.length === 0 && (
                  <tr>
                    <td
                      colSpan={6}
                      className="p-8 text-center text-slate-500"
                    >
                      No receipt items found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex justify-end">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between gap-3 text-slate-600">
                  <span>Total Quantity</span>

                  <span className="font-semibold text-slate-900">
                    {formatNumber(
                      currentReceipt.summary?.totalQuantity ??
                        viewItems.reduce(
                          (total, item) =>
                            total + Number(item.quantity_received || 0),
                          0,
                        ),
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  <span className="font-extrabold text-slate-900">
                    Total Amount
                  </span>

                  <span className="text-xl font-black text-blue-700">
                    {formatCurrency(
                      currentReceipt.summary?.totalAmount ??
                        viewItems.reduce(
                          (total, item) =>
                            total + Number(item.line_total || 0),
                          0,
                        ),
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {currentReceipt.remarks && (
            <div className="mt-6 border-t border-slate-200 pt-5">
              <p className="font-bold text-slate-900">Remarks</p>

              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                {currentReceipt.remarks}
              </p>
            </div>
          )}

          {currentReceipt.posted_at && (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 size={18} />
                Inventory Posted
              </div>

              <p className="mt-1 text-xs">
                Posted on {formatDate(currentReceipt.posted_at)}
              </p>
            </div>
          )}
        </section>
      </main>
    );
  }

  // ========================================================
  // RECEIPT LIST
  // ========================================================

  const hc = historyCols.visible;

  return (
    <main className={isFormMode ? FORM_PAGE_CLASS : PAGE_CLASS}>
      <GlobalStyles />

      {/* PAGE HEADER */}

      {mode === "LIST" && (
      <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
            Purchase Management
          </div>

          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Item Receipts
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
            Manage physical goods received from suppliers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className={SECONDARY_BUTTON}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          {permissions.canCreate && (
            <button
              type="button"
              onClick={openCreate}
              className={PRIMARY_BUTTON}
            >
              <Plus size={16} />
              Create Item Receipt
            </button>
          )}
        </div>
      </div>
      )}

      {/* ALERTS */}

      <AlertBanner message={error} onClose={() => setError("")} />

      <AlertBanner
        type="success"
        message={message}
        onClose={() => setMessage("")}
      />

      {/* SUMMARY */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title="Total Receipts"
          value={summary.total}
          description="All recorded Item Receipts"
          icon={ClipboardList}
          color="blue"
        />

        <SummaryCard
          title="Draft Receipts"
          value={summary.draft}
          description="Awaiting approval"
          icon={FileText}
          color="violet"
        />

        <SummaryCard
          title="Approved Receipts"
          value={summary.approved}
          description="Inventory posted"
          icon={CheckCircle2}
          color="emerald"
        />

        <SummaryCard
          title="Total Received Quantity"
          value={formatNumber(summary.totalQuantity)}
          description="Quantity across all receipts"
          icon={Boxes}
          color="blue"
        />
      </div>

      {/* RECEIPTS TABLE (no overflow-hidden, so the Columns dropdown is never clipped) */}

      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Item Receipt History
            </h2>

            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Search, review, and approve goods received from suppliers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {filteredReceipts.length} records
            </span>

            <ColumnsMenu columns={HISTORY_COLUMNS} state={historyCols} />
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6 md:grid-cols-[minmax(0,1fr)_200px_220px]">
          <input
            className={INPUT_CLASS}
            placeholder="Search receipt, supplier, warehouse..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            className={INPUT_CLASS}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="APPROVED">Approved</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            className={INPUT_CLASS}
            value={sourceFilter}
            onChange={(event) => setSourceFilter(event.target.value)}
          >
            <option value="ALL">All Sources</option>
            <option value="MANUAL">Manual</option>
            <option value="PURCHASE_ORDER">Purchase Order</option>
            <option value="PENDING_ITEM_RECEIPT">Pending Item Receipt</option>
          </select>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 p-16">
            <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Loading Item Receipts...
            </p>
          </div>
        ) : filteredReceipts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <Package size={28} />
            </div>

            <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
              No Item Receipts found
            </p>

            <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
              No receipts match your current filters. Create a manual receipt or
              convert a Pending Item Receipt.
            </p>

            {permissions.canCreate && (
              <button
                type="button"
                onClick={openCreate}
                className={`${PRIMARY_BUTTON} mt-4`}
              >
                <Plus size={16} />
                Create Item Receipt
              </button>
            )}
          </div>
        ) : (
          /* The scrollbar appears only when the visible columns are wider
             than the container. */
          <div className="w-full overflow-x-auto [scrollbar-width:thin]">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  {hc.receipt && (
                    <th className={HISTORY_TH_CLASS}>Receipt Number</th>
                  )}
                  {hc.supplier && <th className={HISTORY_TH_CLASS}>Supplier</th>}
                  {hc.warehouse && (
                    <th className={HISTORY_TH_CLASS}>Warehouse</th>
                  )}
                  {hc.source && <th className={HISTORY_TH_CLASS}>Source</th>}
                  {hc.date && <th className={HISTORY_TH_CLASS}>Receipt Date</th>}
                  {hc.quantity && (
                    <th className={`${HISTORY_TH_CLASS} !text-right`}>
                      Quantity
                    </th>
                  )}
                  {hc.status && <th className={HISTORY_TH_CLASS}>Status</th>}
                  {hc.actions && (
                    <th className={`${HISTORY_TH_CLASS} !text-center`}>
                      Actions
                    </th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredReceipts.map((receipt) => {
                  const isDraft =
                    String(receipt.status).toUpperCase() === "DRAFT";

                  return (
                    <tr
                      key={receipt.item_receipt_id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      {hc.receipt && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            onClick={() => openView(receipt)}
                            className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                          >
                            {receipt.receipt_number}
                          </button>

                          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                            {receipt.item_count || 0} items
                          </p>
                        </td>
                      )}

                      {hc.supplier && (
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800 dark:text-slate-100">
                          {receipt.supplier_name || "-"}
                        </td>
                      )}

                      {hc.warehouse && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {receipt.warehouse_name || "-"}
                        </td>
                      )}

                      {hc.source && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {getSourceLabel(receipt.source_type)}
                          </span>

                          {receipt.purchase_order_number && (
                            <p className="mt-1 text-xs text-indigo-600 dark:text-indigo-300">
                              {receipt.purchase_order_number}
                            </p>
                          )}

                          {receipt.pending_receipt_number && (
                            <p className="mt-1 text-xs text-indigo-600 dark:text-indigo-300">
                              {receipt.pending_receipt_number}
                            </p>
                          )}
                        </td>
                      )}

                      {hc.date && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {formatDate(receipt.receipt_date)}
                        </td>
                      )}

                      {hc.quantity && (
                        <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                          {formatNumber(receipt.total_quantity)}
                        </td>
                      )}

                      {hc.status && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <StatusBadge status={receipt.status} />
                        </td>
                      )}

                      {hc.actions && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => openView(receipt)}
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                            >
                              View
                            </button>

                            {isDraft && permissions.canUpdate && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEdit(receipt)}
                                  className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                                >
                                  Edit
                                </button>

                                <button
                                  type="button"
                                  onClick={() => approveReceipt(receipt)}
                                  title="Approve and post inventory"
                                  className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                                >
                                  Approve
                                </button>
                              </>
                            )}

                            {isDraft && permissions.canDelete && (
                              <button
                                type="button"
                                onClick={() => deleteReceipt(receipt)}
                                className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <span>
            Showing {filteredReceipts.length} of {receipts.length} receipts
          </span>

          <span>
            Draft receipts do not affect stock. Approval adds received
            quantities to the selected warehouse.
          </span>
        </div>
      </section>

      {/* PROCESSING OVERLAY */}

      {processing && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <LoaderCircle
              size={20}
              className="animate-spin text-blue-600 dark:text-blue-400"
            />

            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Processing...
            </span>
          </div>
        </div>
      )}
    </main>
  );
}