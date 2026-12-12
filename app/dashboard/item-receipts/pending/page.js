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
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FileText,
  Package,
  Plus,
  RefreshCw,
  ShoppingCart,
  X,
} from "lucide-react";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const today = () => {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const toDateInputValue = (value) => {
  if (!value) return "";

  const text = String(value).trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);

  return match ? match[1] : "";
};

const dateFormat = (value) => {
  const dateValue = toDateInputValue(value);

  if (!dateValue) return "-";

  const [year, month, day] = dateValue.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  if (Number.isNaN(date.getTime())) return dateValue;

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const emptyItem = () => ({
  purchaseOrderItemId: null,
  productId: "",
  description: "",
  uom: "PCS",
  quantityExpected: "1",
  remarks: "",
});

const emptyForm = () => ({
  sourceType: "MANUAL",
  supplierId: "",
  purchaseOrderId: "",
  documentDate: today(),
  expectedReceiptDate: "",
  status: "PENDING",
  remarks: "",
  items: [],
});

const numberFormat = (value) =>
  Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 4,
  });

const getErrorMessage = (data, fallback) =>
  data?.message || data?.error || fallback;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });

const readJsonResponse = async (response) => {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error(
      `The server returned an invalid response. HTTP ${response.status}.`,
    );
  }
};

/* -------------------------------------------------------------------------- */
/* Styles and column definitions                                              */
/* -------------------------------------------------------------------------- */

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
  "pending-receipts-page min-h-screen space-y-6 bg-slate-50/70 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8";
System.Collections.Hashtable.FormClass

const HISTORY_TH_CLASS =
  "whitespace-nowrap px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300";

const ITEM_TH_CLASS =
  "whitespace-nowrap px-3 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

const HISTORY_COLUMNS = [
  { key: "receipt", label: "Receipt Number", width: 170 },
  { key: "date", label: "Date", width: 130 },
  { key: "supplier", label: "Supplier", width: 200 },
  { key: "purchaseOrder", label: "Purchase Order", width: 170 },
  { key: "expected", label: "Expected Receipt", width: 160 },
  { key: "source", label: "Source", width: 140 },
  { key: "items", label: "Items", width: 90 },
  { key: "status", label: "Status", width: 130 },
  { key: "actions", label: "Actions", width: 300 },
];

const ITEM_COLUMNS = [
  { key: "rowNumber", label: "#", width: 56 },
  { key: "product", label: "Product / Description", width: 280 },
  { key: "uom", label: "UOM", width: 110 },
  { key: "quantity", label: "Expected Quantity", width: 160 },
  { key: "remarks", label: "Remarks", width: 220 },
  { key: "action", label: "Action", width: 100 },
];

/* -------------------------------------------------------------------------- */
/* Column visibility (localStorage via useSyncExternalStore)                  */
/* -------------------------------------------------------------------------- */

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

/* -------------------------------------------------------------------------- */
/* Small components                                                           */
/* -------------------------------------------------------------------------- */

function GlobalStyles() {
  return (
    <style jsx global>{`
      .pending-receipts-page {
        background:
          radial-gradient(
            circle at 0% 0%,
            rgba(219, 234, 254, 0.6),
            transparent 28rem
          ),
          #f8fafc;
      }

      html[data-theme="dark"] .pending-receipts-page {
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

      .pending-receipts-page * {
        box-sizing: border-box;
      }

      .pending-receipts-page button {
        transition:
          background-color 160ms ease,
          box-shadow 160ms ease,
          transform 160ms ease;
      }

      .pending-receipts-page button:not(:disabled):active {
        transform: translateY(1px);
      }

      .pending-receipts-page input:not([readonly]),
      .pending-receipts-page select,
      .pending-receipts-page textarea:not([readonly]) {
        color: #1e293b;
        background-color: #fff;
      }

      html[data-theme="dark"] .pending-receipts-page input:not([readonly]),
      html[data-theme="dark"] .pending-receipts-page select,
      html[data-theme="dark"] .pending-receipts-page textarea:not([readonly]) {
        color: #f1f5f9;
        background-color: #1e293b;
        border-color: #475569;
        color-scheme: dark;
      }

      html[data-theme="dark"] .pending-receipts-page input::placeholder,
      html[data-theme="dark"] .pending-receipts-page textarea::placeholder {
        color: #94a3b8;
      }

      .pending-receipts-page input:focus,
      .pending-receipts-page select:focus,
      .pending-receipts-page textarea:focus {
        outline: none;
        border-color: #3b82f6;
        box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
      }

      .pending-receipts-page table {
        border-collapse: separate;
        border-spacing: 0;
      }

      .pending-receipts-page th {
        white-space: nowrap;
      }
    `}</style>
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
  const value = String(status || "PENDING").toUpperCase();

  const styles =
    value === "PENDING"
      ? "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30"
      : value === "CANCELLED"
        ? "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30"
        : "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30";

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${styles}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}

function SummaryCard({ label, value, description, icon: Icon, color }) {
  const tiles = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
    amber:
      "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300",
    purple:
      "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
    red: "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-300",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          {label}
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

/* -------------------------------------------------------------------------- */
/* Component                                                                  */
/* -------------------------------------------------------------------------- */

export default function PendingItemReceiptsPage() {
  /* ---------------------------------------------------------------------- */
  /* State                                                                  */
  /* ---------------------------------------------------------------------- */

  const [receipts, setReceipts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [products, setProducts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const [mode, setMode] = useState("list");

  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const [form, setForm] = useState(emptyForm());

  // Separate quick-entry state. Items enter form.items only after Add Item.
  const [newItem, setNewItem] = useState(emptyItem());
  const [newItemError, setNewItemError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Secure defaults: no access until the permission API confirms access.
  const [permissions, setPermissions] = useState({
    canView: false,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  });

  const [permissionError, setPermissionError] = useState("");

  // Column visibility (must stay above the early returns below)
  const historyCols = useColumnVisibility(
    "pending-item-receipts.columns",
    HISTORY_COLUMNS,
  );
  const itemCols = useColumnVisibility(
    "pending-item-receipt-items.columns",
    ITEM_COLUMNS,
  );

  /* ---------------------------------------------------------------------- */
  /* Permission loading                                                     */
  /* ---------------------------------------------------------------------- */

  const loadPermissions = useCallback(async () => {
    setPermissionsLoading(true);
    setPermissionError("");

    try {
      const response = await fetch("/api/auth/my-permissions", {
        method: "GET",
        cache: "no-store",
      });

      const data = await readJsonResponse(response);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Unable to load user permissions."),
        );
      }

      const permission = (
        Array.isArray(data.permissions) ? data.permissions : []
      ).find((item) => item.permission_key === "pending_item_receipts");

      const nextPermissions = {
        canView: permission?.can_view === true,
        canCreate: permission?.can_create === true,
        canUpdate: permission?.can_update === true,
        canDelete: permission?.can_delete === true,
      };

      setPermissions(nextPermissions);

      return nextPermissions;
    } catch (err) {
      setPermissions({
        canView: false,
        canCreate: false,
        canUpdate: false,
        canDelete: false,
      });

      setPermissionError(err.message || "Unable to load user permissions.");

      return null;
    } finally {
      setPermissionsLoading(false);
    }
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Load receipt data                                                      */
  /* ---------------------------------------------------------------------- */

  const loadData = useCallback(async (showLoader = true) => {
    if (showLoader) {
      setLoading(true);
    }

    setError("");

    try {
      const response = await fetch("/api/pending-item-receipts", {
        method: "GET",
        cache: "no-store",
      });

      const data = await readJsonResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(
          getErrorMessage(data, "Unable to load Pending Item Receipts."),
        );
      }

      setReceipts(Array.isArray(data.receipts) ? data.receipts : []);

      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);

      setPurchaseOrders(
        Array.isArray(data.purchaseOrders) ? data.purchaseOrders : [],
      );

      setProducts(Array.isArray(data.products) ? data.products : []);
    } catch (err) {
      setError(err.message || "Unable to load Pending Item Receipts.");
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Initial page loading                                                   */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    let isMounted = true;

    const initializePage = async () => {
      const loadedPermissions = await loadPermissions();

      if (!isMounted) return;

      if (!loadedPermissions?.canView) {
        setLoading(false);
        return;
      }

      await loadData(true);
    };

    initializePage();

    return () => {
      isMounted = false;
    };
  }, [loadPermissions, loadData]);

  /* ---------------------------------------------------------------------- */
  /* Form helpers                                                           */
  /* ---------------------------------------------------------------------- */

  const updateForm = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateItem = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    }));
  };

  const goBackToList = () => {
    setMode("list");
    setError("");
    setSuccess("");
    setNewItem(emptyItem());
    setNewItemError("");
  };

  /* ---------------------------------------------------------------------- */
  /* Quick Item Entry                                                       */
  /* ---------------------------------------------------------------------- */

  const updateNewItem = (field, value) => {
    setNewItem((previous) => ({
      ...previous,
      [field]: value,
    }));

    setNewItemError("");
  };

  const handleNewProductChange = (productId) => {
    const product = products.find(
      (item) => Number(item.product_id) === Number(productId),
    );

    setNewItem((previous) => ({
      ...previous,
      productId: productId || "",
      description: product?.product_name || previous.description || "",
      uom: product?.unit || previous.uom || "PCS",
    }));

    setNewItemError("");
  };

  /* ---------------------------------------------------------------------- */
  /* Add completed item to transaction                                     */
  /* ---------------------------------------------------------------------- */

  const addItem = () => {
    if (mode === "view") return;

    if (form.sourceType !== "MANUAL") {
      setError("Manual items can only be added to a Manual receipt.");
      return;
    }

    if (mode === "create" && !permissions.canCreate) {
      setError("You do not have permission to create receipts.");
      return;
    }

    if (mode === "edit" && !permissions.canUpdate) {
      setError("You do not have permission to update receipts.");
      return;
    }

    setError("");

    if (!String(newItem.description || "").trim()) {
      setNewItemError("Please enter an item description.");
      return;
    }

    const quantity = Number(newItem.quantityExpected);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setNewItemError("Expected quantity must be greater than zero.");
      return;
    }

    if (!String(newItem.uom || "").trim()) {
      setNewItemError("Please enter the unit of measurement.");
      return;
    }

    const itemToAdd = {
      ...newItem,
      purchaseOrderItemId: null,
      productId: newItem.productId || "",
      description: String(newItem.description).trim(),
      uom: String(newItem.uom).trim(),
      quantityExpected: String(quantity),
      remarks: String(newItem.remarks || "").trim(),
    };

    setForm((previous) => ({
      ...previous,
      items: [...previous.items, itemToAdd],
    }));

    // Clear the quick-entry fields after adding the completed item.
    setNewItem(emptyItem());
    setNewItemError("");
  };

  const handleQuickKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault(); // stop Enter from submitting the receipt form
      addItem();
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Remove item                                                            */
  /* ---------------------------------------------------------------------- */

  const removeItem = (index) => {
    if (mode === "view") return;

    if (mode === "create" && !permissions.canCreate) {
      setError("You do not have permission to create receipts.");
      return;
    }

    if (mode === "edit" && !permissions.canUpdate) {
      setError("You do not have permission to update receipts.");
      return;
    }

    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  /* ---------------------------------------------------------------------- */
  /* Product selection in existing item rows                               */
  /* ---------------------------------------------------------------------- */

  const handleProductChange = (index, productId) => {
    if (mode === "view") return;

    const product = products.find(
      (item) => Number(item.product_id) === Number(productId),
    );

    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              productId: productId || "",
              description: product?.product_name || item.description,
              uom: product?.unit || item.uom || "PCS",
            }
          : item,
      ),
    }));
  };

  /* ---------------------------------------------------------------------- */
  /* Create                                                                 */
  /* ---------------------------------------------------------------------- */

  const openCreate = () => {
    if (!permissions.canCreate) {
      setError("You do not have permission to create receipts.");
      return;
    }

    setError("");
    setSuccess("");
    setSelectedReceipt(null);
    setForm(emptyForm());
    setNewItem(emptyItem());
    setNewItemError("");
    setMode("create");
  };

  /* ---------------------------------------------------------------------- */
  /* Source selection                                                       */
  /* ---------------------------------------------------------------------- */

  const handleSourceChange = (sourceType) => {
    if (mode === "view") return;

    if (mode === "create" && !permissions.canCreate) return;
    if (mode === "edit" && !permissions.canUpdate) return;

    setError("");

    setForm((previous) => ({
      ...previous,
      sourceType,
      supplierId: "",
      purchaseOrderId: "",
      expectedReceiptDate: "",
      items: [],
    }));

    setNewItem(emptyItem());
    setNewItemError("");
  };

  /* ---------------------------------------------------------------------- */
  /* Load Purchase Order items                                              */
  /* ---------------------------------------------------------------------- */

  const handlePurchaseOrderChange = async (purchaseOrderId) => {
    if (mode === "view" || mode === "edit") return;

    if (!permissions.canCreate) {
      setError("You do not have permission to create receipts.");
      return;
    }

    setError("");
    setNewItem(emptyItem());
    setNewItemError("");

    if (!purchaseOrderId) {
      setForm((previous) => ({
        ...previous,
        purchaseOrderId: "",
        supplierId: "",
        expectedReceiptDate: "",
        items: [],
      }));

      return;
    }

    const selectedPO = purchaseOrders.find(
      (po) => Number(po.purchase_order_id) === Number(purchaseOrderId),
    );

    if (!selectedPO) {
      setError("Selected Purchase Order was not found.");
      return;
    }

    try {
      setDetailLoading(true);

      const response = await fetch(`/api/purchase-orders/${purchaseOrderId}`, {
        method: "GET",
        cache: "no-store",
      });

      const data = await readJsonResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(
          getErrorMessage(data, "Unable to load Purchase Order items."),
        );
      }

      const purchaseOrder = data.purchaseOrder;

      const poItems = Array.isArray(purchaseOrder?.items)
        ? purchaseOrder.items
        : [];

      if (poItems.length === 0) {
        throw new Error(
          "The selected Purchase Order does not contain any items.",
        );
      }

      const mappedItems = poItems.map((item) => ({
        purchaseOrderItemId: item.purchase_order_item_id || null,

        productId: item.product_id ? String(item.product_id) : "",

        description:
          item.item_description || item.product_name || "Purchase Order Item",

        uom: item.uom || "PCS",

        quantityExpected: String(item.quantity || 1),

        remarks: item.remarks || "",
      }));

      setForm((previous) => ({
        ...previous,
        sourceType: "PURCHASE_ORDER",
        purchaseOrderId: String(purchaseOrderId),

        supplierId: String(
          purchaseOrder.supplier_id || selectedPO.supplier_id || "",
        ),

        expectedReceiptDate: toDateInputValue(
          purchaseOrder.expected_delivery_date,
        ),

        items: mappedItems,
      }));
    } catch (err) {
      setError(err.message || "Unable to load Purchase Order.");

      setForm((previous) => ({
        ...previous,
        purchaseOrderId: String(purchaseOrderId),
        items: [],
      }));
    } finally {
      setDetailLoading(false);
    }
  };

  /* ---------------------------------------------------------------------- */
  /* View / Edit                                                            */
  /* ---------------------------------------------------------------------- */

  const openReceipt = async (receiptId, action = "view") => {
    if (!permissions.canView) {
      setError("You do not have permission to view receipts.");
      return;
    }

    if (action === "edit" && !permissions.canUpdate) {
      setError("You do not have permission to update receipts.");
      return;
    }

    setError("");
    setSuccess("");
    setDetailLoading(true);

    setNewItem(emptyItem());
    setNewItemError("");

    try {
      const response = await fetch(`/api/pending-item-receipts/${receiptId}`, {
        method: "GET",
        cache: "no-store",
      });

      const data = await readJsonResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(getErrorMessage(data, "Unable to load receipt."));
      }

      const receipt = data.receipt;

      if (!receipt) {
        throw new Error("Receipt information was not returned.");
      }

      if (
        action === "edit" &&
        String(receipt.status || "").toUpperCase() === "CANCELLED"
      ) {
        throw new Error("Cancelled receipts cannot be edited.");
      }

      const receiptItems = Array.isArray(receipt.items) ? receipt.items : [];

      setSelectedReceipt(receipt);

      setForm({
        sourceType: receipt.source_type || "MANUAL",

        supplierId: String(receipt.supplier_id || ""),

        purchaseOrderId: String(receipt.purchase_order_id || ""),

        documentDate: toDateInputValue(receipt.document_date),

        expectedReceiptDate: toDateInputValue(receipt.expected_receipt_date),

        status: receipt.status || "PENDING",

        remarks: receipt.remarks || "",

        items: receiptItems.map((item) => ({
          purchaseOrderItemId: item.purchase_order_item_id || null,

          productId: item.product_id ? String(item.product_id) : "",

          description: item.item_description || "",

          uom: item.uom || "PCS",

          quantityExpected: String(item.quantity_expected ?? ""),

          remarks: item.remarks || "",
        })),
      });

      setMode(action);
    } catch (err) {
      setError(err.message || "Unable to load receipt.");
    } finally {
      setDetailLoading(false);
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Save                                                                   */
  /* ---------------------------------------------------------------------- */

  const handleSave = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (mode === "create" && !permissions.canCreate) {
      setError("You do not have permission to create receipts.");
      return;
    }

    if (mode === "edit" && !permissions.canUpdate) {
      setError("You do not have permission to update receipts.");
      return;
    }

    if (mode !== "create" && mode !== "edit") {
      setError("This receipt cannot be saved in the current mode.");
      return;
    }

    const documentDate = String(form.documentDate || "").trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(documentDate)) {
      setError("Please select a valid Document Date.");
      return;
    }

    const [year, month, day] = documentDate.split("-").map(Number);

    const parsedDocumentDate = new Date(Date.UTC(year, month - 1, day));

    if (
      parsedDocumentDate.getUTCFullYear() !== year ||
      parsedDocumentDate.getUTCMonth() !== month - 1 ||
      parsedDocumentDate.getUTCDate() !== day
    ) {
      setError("Document Date is not a valid calendar date.");
      return;
    }

    if (
      form.expectedReceiptDate &&
      !/^\d{4}-\d{2}-\d{2}$/.test(String(form.expectedReceiptDate))
    ) {
      setError("Please select a valid Expected Receipt Date.");
      return;
    }

    if (form.sourceType === "MANUAL" && !form.supplierId) {
      setError("Please select a supplier.");
      return;
    }

    if (form.sourceType === "PURCHASE_ORDER" && !form.purchaseOrderId) {
      setError("Please select a Purchase Order.");
      return;
    }

    if (!form.items.length) {
      setError("Please add at least one item.");
      return;
    }

    for (let index = 0; index < form.items.length; index += 1) {
      const item = form.items[index];

      if (!String(item.description || "").trim()) {
        setError(`Please enter a description for item ${index + 1}.`);
        return;
      }

      const quantity = Number(item.quantityExpected);

      if (!Number.isFinite(quantity) || quantity <= 0) {
        setError(`Please enter a valid quantity for item ${index + 1}.`);
        return;
      }

      if (!String(item.uom || "").trim()) {
        setError(`Please enter a UOM for item ${index + 1}.`);
        return;
      }

      if (form.sourceType === "PURCHASE_ORDER" && !item.purchaseOrderItemId) {
        setError(`Purchase Order reference is missing for item ${index + 1}.`);
        return;
      }
    }

    const payload = {
      sourceType: form.sourceType,

      supplierId:
        form.sourceType === "MANUAL"
          ? Number(form.supplierId)
          : Number(form.supplierId) || null,

      purchaseOrderId:
        form.sourceType === "PURCHASE_ORDER"
          ? Number(form.purchaseOrderId)
          : null,

      documentDate,

      expectedReceiptDate: form.expectedReceiptDate || null,

      status: form.status,

      remarks: form.remarks || null,

      items: form.items.map((item) => ({
        purchaseOrderItemId: item.purchaseOrderItemId
          ? Number(item.purchaseOrderItemId)
          : null,

        productId: item.productId ? Number(item.productId) : null,

        description: String(item.description || "").trim(),

        itemDescription: String(item.description || "").trim(),

        uom: String(item.uom || "PCS").trim(),

        quantityExpected: Number(item.quantityExpected),

        remarks: item.remarks || null,
      })),
    };

    try {
      setSaving(true);

      const isEditing = mode === "edit";

      if (isEditing && !selectedReceipt?.pending_item_receipt_id) {
        throw new Error("Receipt ID is missing.");
      }

      const url = isEditing
        ? `/api/pending-item-receipts/${selectedReceipt.pending_item_receipt_id}`
        : "/api/pending-item-receipts";

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(payload),
      });

      const data = await readJsonResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(
          getErrorMessage(data, "Unable to save Pending Item Receipt."),
        );
      }

      setSuccess(data.message || "Pending Item Receipt saved successfully.");

      await loadData(false);

      setMode("list");
      setSelectedReceipt(null);
      setForm(emptyForm());
      setNewItem(emptyItem());
      setNewItemError("");
    } catch (err) {
      setError(err.message || "Unable to save receipt.");
    } finally {
      setSaving(false);
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Delete                                                                 */
  /* ---------------------------------------------------------------------- */

  const handleDelete = async (receipt) => {
    if (!permissions.canDelete) {
      setError("You do not have permission to delete receipts.");
      return;
    }

    if (!receipt?.pending_item_receipt_id) {
      setError("Receipt ID is missing.");
      return;
    }

    if (String(receipt.status || "").toUpperCase() === "CANCELLED") {
      setError("Cancelled receipts cannot be deleted from this screen.");
      return;
    }

    const confirmed = window.confirm(
      `Delete Pending Item Receipt ${receipt.receipt_number}?\n\nThis will permanently delete this document and its items.`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/pending-item-receipts/${receipt.pending_item_receipt_id}`,
        {
          method: "DELETE",
        },
      );

      const data = await readJsonResponse(response);

      if (!response.ok || !data.success) {
        throw new Error(getErrorMessage(data, "Unable to delete receipt."));
      }

      setSuccess(data.message || "Receipt deleted successfully.");

      if (
        selectedReceipt?.pending_item_receipt_id ===
        receipt.pending_item_receipt_id
      ) {
        setSelectedReceipt(null);
      }

      await loadData(false);
    } catch (err) {
      setError(err.message || "Unable to delete receipt.");
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Print                                                                  */
  /* ---------------------------------------------------------------------- */

  const handlePrint = async (receipt) => {
    if (!permissions.canView) {
      setError("You do not have permission to view receipts.");
      return;
    }

    try {
      let fullReceipt = receipt;

      if (!Array.isArray(receipt.items)) {
        const response = await fetch(
          `/api/pending-item-receipts/${receipt.pending_item_receipt_id}`,
          {
            method: "GET",
            cache: "no-store",
          },
        );

        const data = await readJsonResponse(response);

        if (!response.ok || !data.success) {
          throw new Error(
            getErrorMessage(data, "Unable to load print report."),
          );
        }

        fullReceipt = data.receipt;
      }

      const supplierName =
        fullReceipt.supplier_name ||
        suppliers.find(
          (supplier) =>
            Number(supplier.supplier_id) === Number(fullReceipt.supplier_id),
        )?.supplier_name ||
        "-";

      const rows = (fullReceipt.items || [])
        .map(
          (item, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>${escapeHtml(
                              item.item_description || item.description || "-",
                            )}</td>
                            <td>${escapeHtml(item.uom || "-")}</td>
                            <td class="number">${escapeHtml(
                              numberFormat(
                                item.quantity_expected ?? item.quantityExpected,
                              ),
                            )}</td>
                            <td>${escapeHtml(item.remarks || "-")}</td>
                        </tr>
                    `,
        )
        .join("");

      const printWindow = window.open("", "_blank", "width=1000,height=750");

      if (!printWindow) {
        throw new Error(
          "Your browser blocked the print window. Please allow pop-ups.",
        );
      }

      printWindow.document.write(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>${escapeHtml(fullReceipt.receipt_number)}</title>

                    <style>
                        * { box-sizing: border-box; }

                        body {
                            font-family: Arial, sans-serif;
                            color: #222;
                            margin: 35px;
                            font-size: 12px;
                        }

                        .header {
                            display: flex;
                            justify-content: space-between;
                            border-bottom: 2px solid #222;
                            padding-bottom: 15px;
                            margin-bottom: 25px;
                        }

                        h1 {
                            font-size: 22px;
                            margin: 0 0 6px;
                        }

                        h2 {
                            font-size: 15px;
                            margin: 0 0 8px;
                        }

                        .muted { color: #666; }

                        .grid {
                            display: grid;
                            grid-template-columns: 1fr 1fr;
                            gap: 12px 35px;
                            margin-bottom: 25px;
                        }

                        .field { margin-bottom: 8px; }

                        .field strong {
                            display: inline-block;
                            min-width: 135px;
                        }

                        table {
                            width: 100%;
                            border-collapse: collapse;
                            margin-top: 15px;
                        }

                        th, td {
                            border: 1px solid #ccc;
                            padding: 9px;
                            text-align: left;
                        }

                        th { background: #eee; }

                        .number { text-align: right; }

                        .remarks {
                            margin-top: 25px;
                            border: 1px solid #ddd;
                            padding: 12px;
                            min-height: 55px;
                        }

                        .footer {
                            margin-top: 60px;
                            display: flex;
                            justify-content: space-between;
                        }

                        .signature {
                            border-top: 1px solid #555;
                            width: 180px;
                            padding-top: 7px;
                            text-align: center;
                        }

                        @media print {
                            body { margin: 15mm; }
                        }
                    </style>
                </head>

                <body>
                    <div class="header">
                        <div>
                            <h1>Pending Item Receipt</h1>
                            <div class="muted">
                                Expected goods receipt document
                            </div>
                        </div>

                        <div>
                            <h2>${escapeHtml(fullReceipt.receipt_number)}</h2>
                            <div>
                                Status: ${escapeHtml(fullReceipt.status)}
                            </div>
                        </div>
                    </div>

                    <div class="grid">
                        <div>
                            <div class="field">
                                <strong>Supplier:</strong>
                                ${escapeHtml(supplierName)}
                            </div>

                            <div class="field">
                                <strong>Source:</strong>
                                ${escapeHtml(fullReceipt.source_type)}
                            </div>

                            <div class="field">
                                <strong>Purchase Order:</strong>
                                ${escapeHtml(
                                  fullReceipt.purchase_order_number || "-",
                                )}
                            </div>
                        </div>

                        <div>
                            <div class="field">
                                <strong>Document Date:</strong>
                                ${escapeHtml(dateFormat(fullReceipt.document_date))}
                            </div>

                            <div class="field">
                                <strong>Expected Receipt:</strong>
                                ${escapeHtml(
                                  dateFormat(fullReceipt.expected_receipt_date),
                                )}
                            </div>
                        </div>
                    </div>

                    <h2>Item Details</h2>

                    <table>
                        <thead>
                            <tr>
                                <th style="width:45px">#</th>
                                <th>Description</th>
                                <th style="width:90px">UOM</th>
                                <th style="width:130px">Expected Qty</th>
                                <th>Remarks</th>
                            </tr>
                        </thead>

                        <tbody>${rows}</tbody>
                    </table>

                    <div class="remarks">
                        <strong>Remarks:</strong><br />
                        ${escapeHtml(fullReceipt.remarks || "-")}
                    </div>

                    <div class="footer">
                        <div class="signature">Prepared By</div>
                        <div class="signature">Checked By</div>
                        <div class="signature">Approved By</div>
                    </div>

                    <script>
                        window.onload = function () {
                            window.print();
                        };
                    </script>
                </body>
                </html>
            `);

      printWindow.document.close();
    } catch (err) {
      setError(err.message || "Unable to print receipt.");
    }
  };

  /* ---------------------------------------------------------------------- */
  /* Filter history                                                         */
  /* ---------------------------------------------------------------------- */

  const filteredReceipts = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return receipts.filter((receipt) => {
      const matchesSearch =
        !searchText ||
        [
          receipt.receipt_number,
          receipt.supplier_name,
          receipt.supplier_code,
          receipt.purchase_order_number,
          receipt.status,
        ].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(searchText),
        );

      const matchesStatus =
        statusFilter === "ALL" || receipt.status === statusFilter;

      const matchesSource =
        sourceFilter === "ALL" || receipt.source_type === sourceFilter;

      return matchesSearch && matchesStatus && matchesSource;
    });
  }, [receipts, search, statusFilter, sourceFilter]);

  /* ---------------------------------------------------------------------- */
  /* Summary                                                                */
  /* ---------------------------------------------------------------------- */

  const summary = useMemo(
    () => ({
      total: receipts.length,

      pending: receipts.filter((item) => item.status === "PENDING").length,

      draft: receipts.filter((item) => item.status === "DRAFT").length,

      cancelled: receipts.filter((item) => item.status === "CANCELLED").length,
    }),
    [receipts],
  );

  /* ---------------------------------------------------------------------- */
  /* Modes and permission-based read-only state                             */
  /* ---------------------------------------------------------------------- */

  const isReadOnly =
    mode === "view" ||
    (mode === "create" && !permissions.canCreate) ||
    (mode === "edit" && !permissions.canUpdate);

  const isFormMode = mode === "create" || mode === "edit" || mode === "view";

  /* ---------------------------------------------------------------------- */
  /* Selected records                                                       */
  /* ---------------------------------------------------------------------- */

  const selectedSupplier = suppliers.find(
    (supplier) => Number(supplier.supplier_id) === Number(form.supplierId),
  );

  const selectedPO = purchaseOrders.find(
    (po) => Number(po.purchase_order_id) === Number(form.purchaseOrderId),
  );

  /* ---------------------------------------------------------------------- */
  /* Item table helpers                                                     */
  /* ---------------------------------------------------------------------- */

  const showItemActions = !isReadOnly && form.sourceType === "MANUAL";

  const displayedItemColumns = ITEM_COLUMNS.filter(
    (column) =>
      itemCols.visible[column.key] &&
      !(column.key === "action" && !showItemActions),
  );

  const itemTableMinWidth = displayedItemColumns.reduce(
    (total, column) => total + column.width,
    0,
  );

  const renderItemCell = (key, item, index) => {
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
          <td key={key} className="min-w-[240px] px-2 py-2">
            {form.sourceType === "MANUAL" ? (
              <div className="space-y-2">
                <select
                  value={item.productId}
                  onChange={(event) =>
                    handleProductChange(index, event.target.value)
                  }
                  disabled={isReadOnly}
                  className={`${INPUT_CLASS} min-w-[220px]`}
                >
                  <option value="">Select Product (Optional)</option>

                  {products.map((product) => (
                    <option key={product.product_id} value={product.product_id}>
                      {product.product_name}

                      {product.sku ? ` (${product.sku})` : ""}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  value={item.description}
                  onChange={(event) =>
                    updateItem(index, "description", event.target.value)
                  }
                  disabled={isReadOnly}
                  placeholder="Item description"
                  className={`${INPUT_CLASS} min-w-[220px]`}
                />
              </div>
            ) : (
              <div className="px-1 py-2">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  {item.description}
                </p>

                <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                  {item.productId
                    ? products.find(
                        (product) =>
                          Number(product.product_id) === Number(item.productId),
                      )?.sku || ""
                    : ""}
                </p>
              </div>
            )}
          </td>
        );

      case "uom":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              type="text"
              value={item.uom}
              onChange={(event) => updateItem(index, "uom", event.target.value)}
              disabled={isReadOnly || form.sourceType === "PURCHASE_ORDER"}
              className={`${INPUT_CLASS} min-w-[90px]`}
              placeholder="PCS"
            />
          </td>
        );

      case "quantity":
        return (
          <td key={key} className="min-w-[130px] px-2 py-2">
            <input
              type="number"
              min="1"
              step="any"
              value={item.quantityExpected}
              onChange={(event) =>
                updateItem(index, "quantityExpected", event.target.value)
              }
              disabled={isReadOnly}
              required
              className={`${INPUT_CLASS} min-w-[120px] text-right`}
            />
          </td>
        );

      case "remarks":
        return (
          <td key={key} className="min-w-[180px] px-2 py-2">
            <input
              type="text"
              value={item.remarks}
              onChange={(event) =>
                updateItem(index, "remarks", event.target.value)
              }
              disabled={isReadOnly}
              placeholder="Optional remarks"
              className={`${INPUT_CLASS} min-w-[160px]`}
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
  };

  /* ---------------------------------------------------------------------- */
  /* Permission guards                                                      */
  /* ---------------------------------------------------------------------- */

  if (permissionsLoading) {
    return (
      <main className={isFormMode ? FORM_PAGE_CLASS : PAGE_CLASS}>
        <GlobalStyles />

        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />

            <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-300">
              Loading permissions...
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (!permissions.canView) {
    return (
      <main className={isFormMode ? FORM_PAGE_CLASS : PAGE_CLASS}>
        <GlobalStyles />

        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="w-full max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
              <AlertCircle size={30} />
            </div>

            <h2 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
              Access Denied
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {permissionError ||
                "You do not have permission to view Pending Item Receipts. Contact your administrator."}
            </p>
          </div>
        </div>
      </main>
    );
  }

  const hc = historyCols.visible;

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <main className={isFormMode ? FORM_PAGE_CLASS : PAGE_CLASS}>
      <GlobalStyles />

      {/* LIST PAGE HEADER (the form has its own header card) */}

      {mode === "list" && (
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              Purchase Management
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Pending Item Receipt
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Manage expected goods receipts from suppliers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => loadData(true)}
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
                Create Pending Receipt
              </button>
            )}
          </div>
        </div>
      )}

      {/* ALERTS */}

      <AlertBanner message={error} onClose={() => setError("")} />

      <AlertBanner
        type="success"
        message={success}
        onClose={() => setSuccess("")}
      />

      {/* ============================================================= */}
      {/* HISTORY LIST                                                  */}
      {/* ============================================================= */}

      {mode === "list" && (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Total Receipts"
              value={summary.total}
              description="All pending item receipts"
              icon={ClipboardList}
              color="blue"
            />

            <SummaryCard
              label="Pending"
              value={summary.pending}
              description="Awaiting goods receipt"
              icon={Package}
              color="amber"
            />

            <SummaryCard
              label="Draft"
              value={summary.draft}
              description="Not yet submitted"
              icon={FileText}
              color="purple"
            />

            <SummaryCard
              label="Cancelled"
              value={summary.cancelled}
              description="Cancelled documents"
              icon={X}
              color="red"
            />
          </div>

          {/* History table (no overflow-hidden, so the Columns dropdown is never clipped) */}
          <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Pending Item Receipt History
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  View, edit, print, and manage receipt documents.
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
            <div className="grid grid-cols-1 gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6 md:grid-cols-[minmax(0,1fr)_200px_200px]">
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search receipts..."
                className={INPUT_CLASS}
              />

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={INPUT_CLASS}
              >
                <option value="ALL">All Statuses</option>

                <option value="DRAFT">Draft</option>

                <option value="PENDING">Pending</option>

                <option value="CANCELLED">Cancelled</option>
              </select>

              <select
                value={sourceFilter}
                onChange={(event) => setSourceFilter(event.target.value)}
                className={INPUT_CLASS}
              >
                <option value="ALL">All Sources</option>

                <option value="MANUAL">Manual</option>

                <option value="PURCHASE_ORDER">From PO</option>
              </select>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 p-16">
                <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />

                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Loading Pending Item Receipts...
                </p>
              </div>
            ) : filteredReceipts.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                  <ClipboardList size={28} />
                </div>

                <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                  No Pending Item Receipts found
                </p>

                <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                  Create a receipt manually or generate one from an approved
                  Purchase Order.
                </p>

                {permissions.canCreate && (
                  <button
                    type="button"
                    onClick={openCreate}
                    className={`${PRIMARY_BUTTON} mt-4`}
                  >
                    <Plus size={16} />
                    Create First Receipt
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
                      {hc.date && <th className={HISTORY_TH_CLASS}>Date</th>}
                      {hc.supplier && (
                        <th className={HISTORY_TH_CLASS}>Supplier</th>
                      )}
                      {hc.purchaseOrder && (
                        <th className={HISTORY_TH_CLASS}>Purchase Order</th>
                      )}
                      {hc.expected && (
                        <th className={HISTORY_TH_CLASS}>Expected Receipt</th>
                      )}
                      {hc.source && (
                        <th className={HISTORY_TH_CLASS}>Source</th>
                      )}
                      {hc.items && (
                        <th className={`${HISTORY_TH_CLASS} !text-right`}>
                          Items
                        </th>
                      )}
                      {hc.status && (
                        <th className={HISTORY_TH_CLASS}>Status</th>
                      )}
                      {hc.actions && (
                        <th className={`${HISTORY_TH_CLASS} !text-center`}>
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredReceipts.map((receipt) => (
                      <tr
                        key={receipt.pending_item_receipt_id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        {hc.receipt && (
                          <td className="whitespace-nowrap px-5 py-4">
                            <button
                              type="button"
                              onClick={() =>
                                openReceipt(
                                  receipt.pending_item_receipt_id,
                                  "view",
                                )
                              }
                              className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                            >
                              {receipt.receipt_number}
                            </button>
                          </td>
                        )}

                        {hc.date && (
                          <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                            {dateFormat(receipt.document_date)}
                          </td>
                        )}

                        {hc.supplier && (
                          <td className="whitespace-nowrap px-5 py-4">
                            <p className="font-semibold text-slate-800 dark:text-slate-100">
                              {receipt.supplier_name || "-"}
                            </p>

                            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                              {receipt.supplier_code || ""}
                            </p>
                          </td>
                        )}

                        {hc.purchaseOrder && (
                          <td className="whitespace-nowrap px-5 py-4">
                            {receipt.purchase_order_number ? (
                              <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                {receipt.purchase_order_number}
                              </span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        )}

                        {hc.expected && (
                          <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                            {dateFormat(receipt.expected_receipt_date)}
                          </td>
                        )}

                        {hc.source && (
                          <td className="whitespace-nowrap px-5 py-4">
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              {receipt.source_type === "PURCHASE_ORDER" ? (
                                <ShoppingCart size={13} />
                              ) : (
                                <FileText size={13} />
                              )}

                              {receipt.source_type === "PURCHASE_ORDER"
                                ? "From PO"
                                : "Manual"}
                            </span>
                          </td>
                        )}

                        {hc.items && (
                          <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                            {receipt.item_count || 0}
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
                                onClick={() =>
                                  openReceipt(
                                    receipt.pending_item_receipt_id,
                                    "view",
                                  )
                                }
                                className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                              >
                                View
                              </button>

                              {permissions.canUpdate &&
                                receipt.status !== "CANCELLED" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openReceipt(
                                        receipt.pending_item_receipt_id,
                                        "edit",
                                      )
                                    }
                                    className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                                  >
                                    Edit
                                  </button>
                                )}

                              <button
                                type="button"
                                onClick={() => handlePrint(receipt)}
                                title="Print / Save PDF"
                                className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                              >
                                Print
                              </button>

                              {permissions.canDelete &&
                                receipt.status !== "CANCELLED" && (
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(receipt)}
                                    className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-300 dark:hover:bg-red-900/60"
                                  >
                                    Delete
                                  </button>
                                )}
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
              <span>
                Showing {filteredReceipts.length} of {receipts.length} receipts
              </span>

              <span>Pending receipts do not affect stock.</span>
            </div>
          </section>
        </>
      )}

      {/* ============================================================= */}
      {/* CREATE / EDIT / VIEW FORM                                     */}
      {/* ============================================================= */}

      {isFormMode && (
        <form
          onSubmit={handleSave}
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
                <ClipboardList size={24} />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {mode === "create"
                    ? "Create Pending Item Receipt"
                    : mode === "edit"
                      ? "Edit Pending Item Receipt"
                      : "View Pending Item Receipt"}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {mode === "view"
                    ? "Review the pending receipt document and its items."
                    : "Enter supplier, source, expected date, and item details."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedReceipt && (
                <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <span className="font-semibold text-slate-500 dark:text-slate-400">
                    Receipt No.
                  </span>
                  <span className="text-slate-900 dark:text-white">
                    {selectedReceipt.receipt_number}
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={goBackToList}
                disabled={saving}
                className={SECONDARY_BUTTON}
              >
                {mode === "view" ? "Back" : "Cancel"}
              </button>
            </div>
          </div>

          {/* 01 DOCUMENT INFORMATION */}
          <section>
            <SectionHeading
              number="01"
              title="Document Information"
              subtitle="Receipt dates, source, and supplier details."
              right={<StatusBadge status={form.status} />}
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="min-w-0">
                <label className={LABEL_CLASS}>Receipt Number</label>

                <input
                  type="text"
                  value={selectedReceipt?.receipt_number || "AUTO GENERATED"}
                  readOnly
                  className={READONLY_INPUT_CLASS}
                />

                <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                  Generated automatically when saved.
                </p>
              </div>

              <div className="min-w-0">
                <label className={LABEL_CLASS}>
                  Document Date <span className="text-red-500">*</span>
                </label>

                <input
                  type="date"
                  value={form.documentDate}
                  onChange={(event) =>
                    updateForm("documentDate", event.target.value)
                  }
                  disabled={isReadOnly}
                  required
                  className={INPUT_CLASS}
                />
              </div>

              <div className="min-w-0">
                <label className={LABEL_CLASS}>Status</label>

                <select
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  disabled={isReadOnly}
                  className={INPUT_CLASS}
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="PENDING">PENDING</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>

              <div className="min-w-0">
                <label className={LABEL_CLASS}>
                  Receipt Source <span className="text-red-500">*</span>
                </label>

                <select
                  value={form.sourceType}
                  onChange={(event) => handleSourceChange(event.target.value)}
                  disabled={isReadOnly || mode === "edit"}
                  className={INPUT_CLASS}
                >
                  <option value="MANUAL">Manual</option>

                  <option value="PURCHASE_ORDER">Purchase Order</option>
                </select>

                {mode === "edit" && (
                  <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    Source cannot be changed after creation.
                  </p>
                )}
              </div>

              <div className="min-w-0">
                <label className={LABEL_CLASS}>Expected Receipt Date</label>

                <input
                  type="date"
                  value={form.expectedReceiptDate}
                  onChange={(event) =>
                    updateForm("expectedReceiptDate", event.target.value)
                  }
                  disabled={isReadOnly}
                  className={INPUT_CLASS}
                />
              </div>

              {form.sourceType === "MANUAL" ? (
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>
                    Supplier <span className="text-red-500">*</span>
                  </label>

                  <select
                    value={form.supplierId}
                    onChange={(event) =>
                      updateForm("supplierId", event.target.value)
                    }
                    disabled={isReadOnly}
                    required
                    className={INPUT_CLASS}
                  >
                    <option value="">Select Supplier</option>

                    {suppliers.map((supplier) => (
                      <option
                        key={supplier.supplier_id}
                        value={supplier.supplier_id}
                      >
                        {supplier.supplier_name}

                        {supplier.supplier_code
                          ? ` (${supplier.supplier_code})`
                          : ""}
                      </option>
                    ))}
                  </select>

                  {selectedSupplier && (
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      {selectedSupplier.phone || ""}

                      {selectedSupplier.email
                        ? ` • ${selectedSupplier.email}`
                        : ""}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>
                      Approved Purchase Order{" "}
                      <span className="text-red-500">*</span>
                    </label>

                    <select
                      value={form.purchaseOrderId}
                      onChange={(event) =>
                        handlePurchaseOrderChange(event.target.value)
                      }
                      disabled={isReadOnly || mode === "edit"}
                      required
                      className={INPUT_CLASS}
                    >
                      <option value="">Select Approved Purchase Order</option>

                      {purchaseOrders.map((po) => (
                        <option
                          key={po.purchase_order_id}
                          value={po.purchase_order_id}
                        >
                          {po.purchase_order_number}
                          {" — "}
                          {po.supplier_name}
                        </option>
                      ))}
                    </select>

                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Only approved Purchase Orders are available.
                    </p>
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Supplier</label>

                    <input
                      type="text"
                      value={
                        selectedPO?.supplier_name ||
                        selectedSupplier?.supplier_name ||
                        ""
                      }
                      readOnly
                      placeholder="Supplier will load from Purchase Order"
                      className={READONLY_INPUT_CLASS}
                    />
                  </div>

                  <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/20 dark:text-indigo-300 md:col-span-2 xl:col-span-3">
                    <ShoppingCart size={18} className="mt-0.5 shrink-0" />

                    <p className="text-xs leading-5">
                      Purchase Order items are loaded automatically. You can
                      adjust the expected quantities for this pending receipt.
                    </p>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* 02 ITEM DETAILS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="02"
              title="Item Details"
              subtitle={
                !isReadOnly && form.sourceType === "MANUAL"
                  ? "Select a product, enter its details, then press Enter or click Add."
                  : form.sourceType === "PURCHASE_ORDER"
                    ? "Items are loaded from the selected Purchase Order."
                    : "Items on this receipt."
              }
              tone="indigo"
            />

            {/* QUICK ITEM ENTRY */}
            {!isReadOnly && form.sourceType === "MANUAL" && (
              <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Item / Product</label>

                    <select
                      value={newItem.productId}
                      onChange={(event) =>
                        handleNewProductChange(event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      className={INPUT_CLASS}
                    >
                      <option value="">Select Product (Optional)</option>

                      {products.map((product) => (
                        <option
                          key={product.product_id}
                          value={product.product_id}
                        >
                          {product.product_name}
                          {product.sku ? ` (${product.sku})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Description *</label>

                    <input
                      type="text"
                      value={newItem.description}
                      onChange={(event) =>
                        updateNewItem("description", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="Enter item description"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Unit of Measurement *</label>

                    <input
                      type="text"
                      value={newItem.uom}
                      onChange={(event) =>
                        updateNewItem("uom", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="PCS"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,3fr)_auto] xl:items-end">
                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Expected Quantity *</label>

                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={newItem.quantityExpected}
                      onChange={(event) =>
                        updateNewItem("quantityExpected", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="Enter quantity"
                      className={`${INPUT_CLASS} text-right`}
                    />
                  </div>

                  <div className="min-w-0">
                    <label className={LABEL_CLASS}>Remarks</label>

                    <input
                      type="text"
                      value={newItem.remarks}
                      onChange={(event) =>
                        updateNewItem("remarks", event.target.value)
                      }
                      onKeyDown={handleQuickKeyDown}
                      placeholder="Optional remarks"
                      className={INPUT_CLASS}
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

            {detailLoading && (
              <p className="mb-3 flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-300">
                <RefreshCw size={16} className="animate-spin" />
                Loading items...
              </p>
            )}

            {/* ITEMS TOOLBAR */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {form.items.length} item row
                {form.items.length === 1 ? "" : "s"}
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
                        <th key={column.key} className={ITEM_TH_CLASS}>
                          {column.label}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {form.items.length === 0 ? (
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
                            {form.sourceType === "PURCHASE_ORDER"
                              ? "Select a Purchase Order to load its items."
                              : "Use the item entry bar above to add an item."}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      form.items.map((item, index) => (
                        <tr
                          key={`${item.purchaseOrderItemId || "manual"}-${index}`}
                          className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          {displayedItemColumns.map((column) =>
                            renderItemCell(column.key, item, index),
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 03 REMARKS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="03"
              title="Document Remarks"
              subtitle="Add any additional information for this receipt."
              tone="emerald"
            />

            <textarea
              rows={4}
              value={form.remarks}
              onChange={(event) => updateForm("remarks", event.target.value)}
              disabled={isReadOnly}
              placeholder="Enter any additional information..."
              className={INPUT_CLASS}
            />
          </section>

          {/* FORM FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Fields marked with * are required.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={goBackToList}
                disabled={saving}
                className={SECONDARY_BUTTON}
              >
                <ArrowLeft size={16} />
                Back to History
              </button>

              {mode === "view" && selectedReceipt && (
                <>
                  <button
                    type="button"
                    onClick={() => handlePrint(selectedReceipt)}
                    className={SECONDARY_BUTTON}
                  >
                    Print / Save PDF
                  </button>

                  {permissions.canUpdate &&
                    selectedReceipt.status !== "CANCELLED" && (
                      <button
                        type="button"
                        onClick={() => setMode("edit")}
                        className={PRIMARY_BUTTON}
                      >
                        Edit Receipt
                      </button>
                    )}
                </>
              )}

              {!isReadOnly &&
                ((mode === "create" && permissions.canCreate) ||
                  (mode === "edit" && permissions.canUpdate)) && (
                  <button
                    type="submit"
                    disabled={saving || detailLoading}
                    className={`${PRIMARY_BUTTON} min-w-[190px]`}
                  >
                    {saving ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check size={16} />
                        {mode === "edit"
                          ? "Update Receipt"
                          : "Save Pending Receipt"}
                      </>
                    )}
                  </button>
                )}
            </div>
          </div>
        </form>
      )}
    </main>
  );
}
