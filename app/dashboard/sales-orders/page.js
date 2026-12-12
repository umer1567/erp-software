"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const readonlyInputClass = inputClass
  .replace("bg-white", "bg-slate-100")
  .replace("dark:bg-slate-800", "dark:bg-slate-700/50");

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

/* =========================================================
   TRANSACTION LINE COLUMNS
========================================================= */

const LINE_COLUMNS = [
  { key: "rowNumber", label: "#", width: 56 },
  { key: "itemName", label: "Item Name", width: 240 },
  { key: "itemDescription", label: "Item Description", width: 190 },
  { key: "itemBalance", label: "Item Balance", width: 120 },
  { key: "uom", label: "UOM", width: 100 },
  { key: "quantity", label: "Quantity", width: 120 },
  { key: "retailPrice", label: "Retail Price", width: 130 },
  { key: "discount", label: "Discount %", width: 120 },
  { key: "unitPrice", label: "Unit Price", width: 110 },
  { key: "amount", label: "Amount", width: 110 },
  { key: "taxCode", label: "Tax Code", width: 120 },
  { key: "taxRate", label: "Tax %", width: 100 },
  { key: "taxAmount", label: "Tax Amount", width: 110 },
  { key: "gross", label: "Gross Amount", width: 130 },
  { key: "memo", label: "Memo", width: 160 },
  { key: "action", label: "Action", width: 90 },
];

const LINE_COLUMNS_STORAGE_KEY = "sales-orders.line-columns";

const EMPTY_QUICK = {
  search: "",
  quantity: 1,
  retail_price: 0,
  discount_percent: 0,
  tax_rate: 0,
};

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

function readColumns() {
  try {
    return localStorage.getItem(LINE_COLUMNS_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeColumns(value) {
  try {
    localStorage.setItem(LINE_COLUMNS_STORAGE_KEY, JSON.stringify(value));
  } catch (error) {
    console.error("Unable to save column preferences:", error);
  }

  columnListeners.forEach((listener) => listener());
}

function parseColumns(raw) {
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
    LINE_COLUMNS.map(({ key }) => [key, parsed[key] !== false]),
  );

  // At least one column always stays selected
  if (!LINE_COLUMNS.some(({ key }) => visible[key])) {
    visible[LINE_COLUMNS[0].key] = true;
  }

  return visible;
}

function useLineColumns() {
  const raw = useSyncExternalStore(subscribeColumns, readColumns, () => "");

  const visible = useMemo(() => parseColumns(raw), [raw]);

  const visibleCount = LINE_COLUMNS.filter(
    (column) => visible[column.key],
  ).length;

  const toggle = useCallback((key) => {
    const current = parseColumns(readColumns());
    const count = LINE_COLUMNS.filter((c) => current[c.key]).length;

    // The last selected column can't be unselected
    if (current[key] && count <= 1) return;

    writeColumns({ ...current, [key]: !current[key] });
  }, []);

  const showAll = useCallback(() => {
    writeColumns(
      Object.fromEntries(LINE_COLUMNS.map(({ key }) => [key, true])),
    );
  }, []);

  const hideAll = useCallback(() => {
    const updated = Object.fromEntries(
      LINE_COLUMNS.map(({ key }) => [key, false]),
    );

    // Keep the first column visible so at least one remains selected.
    if (LINE_COLUMNS.length > 0) {
      updated[LINE_COLUMNS[0].key] = true;
    }

    writeColumns(updated);
  }, []);

  return { visible, visibleCount, toggle, showAll, hideAll };
}

/* =========================================================
   HELPERS
========================================================= */

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function money(value, currency = "PKR") {
  const number = Number(value || 0);

  try {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(number) ? number : 0);
  } catch {
    return `${currency} ${Number.isFinite(number) ? number.toFixed(2) : "0"}`;
  }
}

function dateLabel(value) {
  if (!value) return "—";

  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return String(value);

  return date
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

function toBoolean(value) {
  return (
    value === true ||
    value === 1 ||
    value === "1" ||
    String(value).toLowerCase() === "true"
  );
}

function normalizePermissions(permission) {
  return {
    canView: toBoolean(permission?.can_view ?? permission?.canView),
    canCreate: toBoolean(permission?.can_create ?? permission?.canCreate),
    canUpdate: toBoolean(permission?.can_update ?? permission?.canUpdate),
    canDelete: toBoolean(permission?.can_delete ?? permission?.canDelete),
  };
}

// Recalculates unit price, amount, tax and gross for one line
function recalcLine(item) {
  const quantity = Number(item.quantity || 0);
  const retailPrice = Number(item.retail_price || 0);
  const discount = Number(item.discount_percent || 0);
  const taxRate = Number(item.tax_rate || 0);

  const unitPrice = retailPrice * (1 - discount / 100);
  const amount = quantity * unitPrice;
  const taxAmount = (amount * taxRate) / 100;

  return {
    ...item,
    unit_price: unitPrice,
    amount,
    tax_amount: taxAmount,
    gross_amount: amount + taxAmount,
  };
}

function productLabel(product) {
  const sku = product.sku ?? "";
  const name = product.product_name ?? "";
  return sku ? `${sku} - ${name}` : name;
}

function blankForm(company = null) {
  return {
    order_id: null,
    order_number: "TO BE GENERATED",
    source_quotation_id: "",
    transaction_date: today(),
    status: "APPROVED",
    customer_id: "",
    warehouse_id: "",
    department: "",
    project: "",
    order_class: "",
    sales_rep: "",
    payment_term: "",
    memo: "",
    terms_conditions: "",
    currency: company?.currency || "PKR",
    exchange_rate: 1,
    customer_credit_limit: 0,
    customer_balance: 0,
    available_credit_limit: 0,
    items: [],
  };
}

function normalizeOrderItem(item) {
  const retailPrice = Number(item.retail_price ?? item.unit_price ?? 0);
  const discount = Number(item.discount_percent || 0);
  const quantity = Number(item.quantity || 0);
  const unitPrice = Number(
    item.unit_price ?? retailPrice * (1 - discount / 100),
  );
  const amount = Number(item.amount ?? quantity * unitPrice);
  const taxAmount = Number(item.tax_amount || 0);

  return {
    product_id: item.product_id ? String(item.product_id) : "",
    item_name: item.item_name || "",
    item_description: item.item_description || "",
    item_balance: Number(item.item_balance || 0),
    uom: item.uom || "",
    quantity,
    retail_price: retailPrice,
    discount_percent: discount,
    unit_price: unitPrice,
    amount,
    tax_code: item.tax_code || "",
    tax_rate: Number(item.tax_rate || 0),
    tax_amount: taxAmount,
    gross_amount: Number(item.gross_amount ?? amount + taxAmount),
    memo: item.memo || "",
  };
}

/* =========================================================
   SALES ORDER HISTORY COLUMNS
========================================================= */

const HISTORY_COLUMNS = [
  { key: "edit", label: "Edit", fixed: true },
  { key: "view", label: "View", fixed: true },
  { key: "report", label: "Report", fixed: true },
  { key: "customer", label: "Customer" },
  { key: "transactionNumber", label: "Transaction Number" },
  { key: "locationName", label: "Location Name" },
  { key: "status", label: "Status" },
  { key: "trandate", label: "Trandate" },
  { key: "transactionType", label: "Transaction Type" },
  { key: "createdFrom", label: "Created From" },
  { key: "documentStatus", label: "Document Status" },
  { key: "grossAmount", label: "Gross Amount" },
];

/* =========================================================
   UI COMPONENTS
========================================================= */

function Icon({ name, className = "h-4 w-4" }) {
  const paths = {
    cart: (
      <>
        <path d="M3 4h2l2.4 11h10.2L20 7H6.2" />
        <circle cx="9" cy="20" r="1.2" />
        <circle cx="17" cy="20" r="1.2" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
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
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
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

function Button({
  children,
  onClick,
  variant = "secondary",
  disabled = false,
  title,
  type = "button",
}) {
  const styles = {
    primary: "bg-blue-600 text-white shadow-sm hover:bg-blue-700",
    secondary:
      "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
    indigo:
      "border border-indigo-200 bg-indigo-50 text-indigo-700 shadow-sm hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60",
    success: "bg-emerald-600 text-white hover:bg-emerald-700",
    danger:
      "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300",
  };

  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]}`}
    >
      {children}
    </button>
  );
}

function Field({ label, children, className = "" }) {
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

function SummaryCard({ label, value, icon = "file", accent = "blue" }) {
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
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tiles[accent]}`}
        >
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>

      <p className="mt-4 break-words text-2xl font-black tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>
    </div>
  );
}

function AccessDenied({ message }) {
  return (
    <main className="flex min-h-[65vh] items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <Icon name="lock" className="h-8 w-8" />
        </div>

        <h2 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
          Access Restricted
        </h2>

        <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {message ||
            "You do not have View permission for Sales Orders. Please contact your administrator."}
        </p>

        <p className="mt-5 text-xs text-slate-400">
          Permission required: sales_orders → View
        </p>
      </div>
    </main>
  );
}

function ColumnsMenu({ columns, state }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const onPointer = (event) => {
      if (ref.current && !ref.current.contains(event.target)) {
        setOpen(false);
      }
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
                      ? "At least one column must stay selected"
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
                      if (!isLastVisible) {
                        state.toggle(column.key);
                      }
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

export default function SalesOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [company, setCompany] = useState(null);

  const [permissions, setPermissions] = useState({
    canView: false,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  });

  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [permissionsError, setPermissionsError] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [view, setView] = useState("list");
  const [mode, setMode] = useState("edit");
  const [activeTab, setActiveTab] = useState("lines");
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Quick-add line bar
  const [quick, setQuick] = useState(EMPTY_QUICK);
  const [quickError, setQuickError] = useState("");
  const quickInputRef = useRef(null);

  // Column visibility (must stay above the early returns below)
  const lineCols = useLineColumns();
  // Sales Order History column dropdown
  const [historyColumnsOpen, setHistoryColumnsOpen] = useState(false);

  const historyColumnsRef = useRef(null);

  const [historyVisibleColumns, setHistoryVisibleColumns] = useState(
    Object.fromEntries(HISTORY_COLUMNS.map((column) => [column.key, true])),
  );

  // Show all Sales Order History columns
  const showAllHistoryColumns = useCallback(() => {
    setHistoryVisibleColumns(
      Object.fromEntries(HISTORY_COLUMNS.map((column) => [column.key, true])),
    );
  }, []);

  // Hide all optional columns but keep Edit, View and Report
  const hideAllHistoryColumns = useCallback(() => {
    setHistoryVisibleColumns(
      Object.fromEntries(
        HISTORY_COLUMNS.map((column) => [column.key, Boolean(column.fixed)]),
      ),
    );
  }, []);

  // Toggle an individual column
  const toggleHistoryColumn = useCallback((key) => {
    const column = HISTORY_COLUMNS.find((item) => item.key === key);

    if (!column || column.fixed) return;

    setHistoryVisibleColumns((previous) => {
      const visibleCount = HISTORY_COLUMNS.filter(
        (item) => !item.fixed && previous[item.key],
      ).length;

      if (previous[key] && visibleCount <= 1) {
        return previous;
      }

      return {
        ...previous,
        [key]: !previous[key],
      };
    });
  }, []);

  const currency = form?.currency || company?.currency || "PKR";
  const isReadOnly = mode === "view";

  const notifyError = useCallback((text) => {
    setError(text);
    setMessage("");
  }, []);

  const notifySuccess = useCallback((text) => {
    setMessage(text);
    setError("");
  }, []);

  // ---------------------------------------------------------
  // USER RIGHTS: LOAD SALES ORDERS PERMISSIONS
  // Permission key must be: sales_orders
  // ---------------------------------------------------------

  useEffect(() => {
    if (!historyColumnsOpen) return;

    function handleOutsideClick(event) {
      if (
        historyColumnsRef.current &&
        !historyColumnsRef.current.contains(event.target)
      ) {
        setHistoryColumnsOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setHistoryColumnsOpen(false);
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
  }, [historyColumnsOpen]);

  useEffect(() => {
    let active = true;
    let controller = null;

    async function loadUserPermissions() {
      if (controller) {
        controller.abort();
      }

      const requestController = new AbortController();
      controller = requestController;

      setPermissionsLoading(true);
      setPermissionsError("");

      try {
        const response = await fetch("/api/permissions/current", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: requestController.signal,
          headers: {
            Accept: "application/json",
          },
        });

        const data = await response.json();

        if (!response.ok || !Array.isArray(data.permissions)) {
          throw new Error(data.message || "Unable to load your user rights.");
        }

        const salesOrderPermission = data.permissions.find(
          (permission) =>
            String(permission.permission_key || "")
              .trim()
              .toLowerCase() === "sales_orders",
        );

        const nextPermissions = normalizePermissions(salesOrderPermission);

        if (active && !requestController.signal.aborted) {
          setPermissions(nextPermissions);
        }
      } catch (err) {
        if (err.name !== "AbortError" && active) {
          setPermissions({
            canView: false,
            canCreate: false,
            canUpdate: false,
            canDelete: false,
          });

          setPermissionsError(
            err.message || "Unable to verify your user rights.",
          );
        }
      } finally {
        if (active && !requestController.signal.aborted) {
          setPermissionsLoading(false);
        }
      }
    }

    loadUserPermissions();

    // User Rights page should dispatch this event after saving changes.
    const handlePermissionsUpdated = () => {
      loadUserPermissions();
    };

    window.addEventListener(
      "erp-permissions-updated",
      handlePermissionsUpdated,
    );

    return () => {
      active = false;

      if (controller) {
        controller.abort();
      }

      window.removeEventListener(
        "erp-permissions-updated",
        handlePermissionsUpdated,
      );
    };
  }, []);

  // ---------------------------------------------------------
  // LOAD SALES ORDER DATA
  // Data is loaded only after View permission is confirmed.
  // ---------------------------------------------------------

  const loadData = useCallback(async () => {
    if (!permissions.canView) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/sales-orders", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load Sales Orders.");
      }

      setOrders(data.orders || []);
      setCustomers(data.customers || []);
      setProducts(data.products || []);
      setWarehouses(data.warehouses || []);
      setCompany(data.company || null);
    } catch (err) {
      notifyError(err.message || "Unable to load Sales Orders.");
    } finally {
      setLoading(false);
    }
  }, [permissions.canView, notifyError]);

  useEffect(() => {
    if (permissionsLoading || !permissions.canView) return;

    const timer = setTimeout(() => {
      loadData();
    }, 0);

    return () => clearTimeout(timer);
  }, [permissionsLoading, permissions.canView, loadData]);

  // ---------------------------------------------------------
  // TOTALS
  // ---------------------------------------------------------

  const totals = useMemo(() => {
    const items = form?.items || [];

    let subtotal = 0;
    let taxAmount = 0;

    for (const item of items) {
      const line = recalcLine(item);

      subtotal += line.amount;
      taxAmount += line.tax_amount;
    }

    subtotal = Math.round(subtotal * 100) / 100;
    taxAmount = Math.round(taxAmount * 100) / 100;

    return {
      subtotal,
      taxAmount,
      grossAmount: Math.round((subtotal + taxAmount) * 100) / 100,
    };
  }, [form?.items]);

  // ---------------------------------------------------------
  // FILTER ORDERS
  // ---------------------------------------------------------

  const filteredOrders = useMemo(() => {
    const term = search.trim().toLowerCase();

    return orders.filter((order) => {
      const statusMatches =
        statusFilter === "ALL" ||
        String(order.status || "").toUpperCase() === statusFilter;

      const text = [
        order.order_number,
        order.customer_name,
        order.warehouse_name,
        order.status,
        order.document_status,
        order.source_quotation_number,
        order.department,
        order.project,
        order.sales_rep,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return statusMatches && (!term || text.includes(term));
    });
  }, [orders, search, statusFilter]);

  // ---------------------------------------------------------
  // FORM HANDLERS
  // ---------------------------------------------------------

  function updateForm(field, value) {
    if (isReadOnly || (!permissions.canUpdate && form?.order_id)) return;

    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updateLine(index, field, value) {
    if (isReadOnly) return;

    if (form?.order_id && !permissions.canUpdate) {
      notifyError("You do not have permission to edit this Sales Order.");
      return;
    }

    setForm((current) => {
      const items = [...current.items];
      let item = { ...items[index], [field]: value };

      if (field === "product_id") {
        const product = products.find(
          (entry) => String(entry.product_id) === String(value),
        );

        if (product) {
          item.item_name = product.product_name || "";
          item.item_description = product.description || "";
          item.uom = product.sales_unit || product.unit || "";
          item.retail_price = Number(product.sale_price || 0);
        }
      }

      item = recalcLine(item);
      items[index] = item;

      return {
        ...current,
        items,
      };
    });
  }

  function removeLine(index) {
    if (isReadOnly) return;

    if (form?.order_id && !permissions.canUpdate) {
      notifyError("You do not have permission to edit this Sales Order.");
      return;
    }

    setForm((current) => ({
      ...current,
      items: current.items.filter((_, i) => i !== index),
    }));
  }

  // ---------------------------------------------------------
  // QUICK ADD LINE
  // ---------------------------------------------------------

  function resetQuick() {
    setQuick({ ...EMPTY_QUICK });
    setQuickError("");
  }

  function findProductByInput(text, exactOnly = false) {
    const query = String(text || "")
      .trim()
      .toLowerCase();
    if (!query) return null;

    const exact = products.find((product) =>
      [
        productLabel(product),
        product.sku,
        product.barcode,
        product.product_name,
      ].some((value) => String(value || "").toLowerCase() === query),
    );

    if (exact || exactOnly) return exact || null;

    // Otherwise accept a partial match only if exactly one product matches
    const matches = products.filter((product) =>
      [product.sku, product.barcode, product.product_name].some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query),
      ),
    );

    return matches.length === 1 ? matches[0] : null;
  }

  function setQuickField(field, value) {
    setQuick((current) => ({ ...current, [field]: value }));
    setQuickError("");
  }

  function handleQuickProductChange(value) {
    setQuickError("");

    setQuick((current) => {
      const next = { ...current, search: value };

      // When the text exactly matches a product, fill its sale price
      const product = findProductByInput(value, true);
      if (product) {
        next.retail_price = Number(product.sale_price || 0);
      }

      return next;
    });
  }

  function addQuickItem() {
    setQuickError("");

    if (form?.order_id && !permissions.canUpdate) {
      notifyError("You do not have permission to edit this Sales Order.");
      return;
    }

    if (!form?.order_id && !permissions.canCreate) {
      notifyError("You do not have permission to create Sales Orders.");
      return;
    }

    const text = quick.search.trim();

    if (!text) {
      setQuickError("Enter or select a product first.");
      return;
    }

    const quantity = Number(quick.quantity);
    const retailPrice = Number(quick.retail_price);
    const discount = Number(quick.discount_percent) || 0;
    const taxRate = Number(quick.tax_rate) || 0;

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setQuickError("Quantity must be greater than zero.");
      return;
    }

    if (!Number.isFinite(retailPrice) || retailPrice < 0) {
      setQuickError("Retail price cannot be negative.");
      return;
    }

    if (discount < 0 || discount > 100) {
      setQuickError("Discount must be between 0 and 100.");
      return;
    }

    if (taxRate < 0) {
      setQuickError("Tax % cannot be negative.");
      return;
    }

    // A catalogue product if one matches; otherwise a custom item name.
    const product = findProductByInput(text);

    const line = recalcLine({
      product_id: product ? String(product.product_id) : "",
      item_name: product ? product.product_name || "" : text,
      item_description: product ? product.description || "" : "",
      item_balance: 0,
      uom: product ? product.sales_unit || product.unit || "" : "",
      quantity,
      retail_price: retailPrice,
      discount_percent: discount,
      tax_code: "",
      tax_rate: taxRate,
      memo: "",
    });

    setForm((current) => ({
      ...current,
      items: [...current.items, line],
    }));

    resetQuick();
    quickInputRef.current?.focus();
  }

  function handleQuickKeyDown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      addQuickItem();
    }
  }

  // ---------------------------------------------------------
  // CREATE ORDER
  // ---------------------------------------------------------

  function openCreate() {
    if (!permissions.canCreate) {
      notifyError("You do not have permission to create Sales Orders.");
      return;
    }

    setForm(blankForm(company));
    setMode("edit");
    setActiveTab("lines");
    setView("form");
    resetQuick();
    setMessage("");
    setError("");
  }

  // ---------------------------------------------------------
  // OPEN ORDER
  // ---------------------------------------------------------

  async function openOrder(order, nextMode = "view") {
    if (!permissions.canView) {
      notifyError("You do not have permission to view Sales Orders.");
      return null;
    }

    if (nextMode === "edit" && !permissions.canUpdate) {
      notifyError("You do not have permission to edit Sales Orders.");
      return null;
    }

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/sales-orders/${order.order_id}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to open the Sales Order.");
      }

      const record = data.order;

      const normalizedForm = {
        ...record,
        order_id: record.order_id,
        order_number: record.order_number,
        transaction_date: String(record.transaction_date || today()).slice(
          0,
          10,
        ),
        customer_id: record.customer_id ? String(record.customer_id) : "",
        warehouse_id: record.warehouse_id ? String(record.warehouse_id) : "",
        currency: record.currency || company?.currency || "PKR",
        exchange_rate: Number(record.exchange_rate || 1),
        items: (data.items || []).map(normalizeOrderItem),
      };

      setForm(normalizedForm);
      setMode(nextMode);
      setActiveTab("lines");
      setView("form");
      resetQuick();

      return normalizedForm;
    } catch (err) {
      notifyError(err.message || "Unable to open the Sales Order.");
      return null;
    } finally {
      setLoading(false);
    }
  }

  // ---------------------------------------------------------
  // BACK TO LIST
  // ---------------------------------------------------------

  function goBack() {
    setView("list");
    setForm(null);
    setMessage("");
    setError("");
    loadData();
  }

  // ---------------------------------------------------------
  // SAVE ORDER
  // ---------------------------------------------------------

  async function saveOrder() {
    if (!form) return;

    if (mode === "view") {
      if (!permissions.canUpdate) {
        notifyError("You do not have permission to edit Sales Orders.");
        return;
      }

      setMode("edit");
      return;
    }

    const isExistingOrder = Boolean(form.order_id);

    if (isExistingOrder && !permissions.canUpdate) {
      notifyError("You do not have permission to update Sales Orders.");
      return;
    }

    if (!isExistingOrder && !permissions.canCreate) {
      notifyError("You do not have permission to create Sales Orders.");
      return;
    }

    if (!form.customer_id) {
      notifyError("Please select a customer.");
      return;
    }

    if (!form.warehouse_id) {
      notifyError("Please select a From Location.");
      return;
    }

    if (
      !form.items?.length ||
      !form.items.some((item) => String(item.item_name || "").trim())
    ) {
      notifyError("Add at least one transaction line.");
      setActiveTab("lines");
      return;
    }

    for (const [index, item] of form.items.entries()) {
      if (!String(item.item_name || "").trim()) {
        notifyError(`Enter an item name on line ${index + 1}.`);
        return;
      }

      if (Number(item.quantity) <= 0) {
        notifyError(`Quantity must be greater than zero on line ${index + 1}.`);
        return;
      }

      if (
        Number(item.discount_percent) < 0 ||
        Number(item.discount_percent) > 100
      ) {
        notifyError(`Discount must be between 0 and 100 on line ${index + 1}.`);
        return;
      }

      if (Number(item.retail_price) < 0) {
        notifyError(`Retail price cannot be negative on line ${index + 1}.`);
        return;
      }

      if (Number(item.tax_rate) < 0) {
        notifyError(`Tax rate cannot be negative on line ${index + 1}.`);
        return;
      }
    }

    if (Number(form.exchange_rate) <= 0) {
      notifyError("Exchange Rate must be greater than zero.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const payload = {
        ...form,
        customer_id: Number(form.customer_id),
        warehouse_id: Number(form.warehouse_id),
        exchange_rate: Number(form.exchange_rate || 1),
        subtotal: totals.subtotal,
        tax_amount: totals.taxAmount,
        gross_amount: totals.grossAmount,
        items: form.items
          .filter((item) => String(item.item_name || "").trim())
          .map((item) => ({
            ...item,
            product_id: item.product_id ? Number(item.product_id) : null,
            quantity: Number(item.quantity || 0),
            retail_price: Number(item.retail_price || 0),
            discount_percent: Number(item.discount_percent || 0),
            unit_price: Number(item.unit_price || 0),
            amount: Number(item.amount || 0),
            tax_rate: Number(item.tax_rate || 0),
            tax_amount: Number(item.tax_amount || 0),
            gross_amount: Number(item.gross_amount || 0),
            item_balance: Number(item.item_balance || 0),
          })),
      };

      const url = form.order_id
        ? `/api/sales-orders/${form.order_id}`
        : "/api/sales-orders";

      const method = form.order_id ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save Sales Order.");
      }

      notifySuccess(data.message || "Sales Order saved successfully.");

      await loadData();

      if (data.order?.order_id) {
        await openOrder(data.order, "edit");
      } else if (form.order_id) {
        await openOrder(
          {
            order_id: form.order_id,
          },
          "edit",
        );
      } else {
        setView("list");
        setForm(null);
      }
    } catch (err) {
      notifyError(err.message || "Unable to save Sales Order.");
    } finally {
      setSaving(false);
    }
  }

  // ---------------------------------------------------------
  // DELETE ORDER
  // ---------------------------------------------------------

  async function deleteOrder() {
    if (!permissions.canDelete) {
      notifyError("You do not have permission to delete Sales Orders.");
      return;
    }

    if (!form?.order_id) return;

    const confirmed = window.confirm(
      `Delete Sales Order ${form.order_number}? This cannot be undone.`,
    );

    if (!confirmed) return;

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await fetch(`/api/sales-orders/${form.order_id}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete the order.");
      }

      notifySuccess(data.message || "Sales Order deleted.");

      setView("list");
      setForm(null);

      await loadData();
    } catch (err) {
      notifyError(err.message || "Unable to delete the order.");
    } finally {
      setSaving(false);
    }
  }

  // ---------------------------------------------------------
  // CONVERT QUOTATION
  // ---------------------------------------------------------

  async function convertQuotation() {
    if (!permissions.canCreate) {
      notifyError("You do not have permission to create Sales Orders.");
      return;
    }

    const rawId = window.prompt(
      "Enter the ID of the approved Sales Quotation to convert:",
    );

    if (rawId === null) return;

    const quotationId = Number(rawId.trim());

    if (!Number.isSafeInteger(quotationId) || quotationId <= 0) {
      notifyError("Enter a valid quotation ID.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await fetch(
        `/api/sales-orders/from-quotation/${quotationId}`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            Accept: "application/json",
          },
        },
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not convert the quotation.");
      }

      await loadData();

      if (data.order?.order_id) {
        await openOrder(
          {
            order_id: data.order.order_id,
          },
          "view",
        );
      } else {
        notifySuccess(data.message || "Quotation converted.");
      }
    } catch (err) {
      notifyError(err.message || "Could not convert the quotation.");
    } finally {
      setSaving(false);
    }
  }

  // ---------------------------------------------------------
  // REPORT / PRINT
  // ---------------------------------------------------------

  function escapeHtml(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }

  function printReport(orderForm = form) {
    if (!permissions.canView) {
      notifyError("You do not have permission to view Sales Orders.");
      return;
    }

    if (!orderForm) return;

    const reportCurrency = orderForm.currency || company?.currency || "PKR";

    const customer = customers.find(
      (item) => String(item.customer_id) === String(orderForm.customer_id),
    );

    const warehouse = warehouses.find(
      (item) => String(item.warehouse_id) === String(orderForm.warehouse_id),
    );

    const reportItems = (orderForm.items || [])
      .map((item, index) => {
        const quantity = Number(item.quantity || 0);
        const price = Number(item.unit_price || 0);
        const amount = Number(item.amount ?? quantity * price);
        const tax = Number(item.tax_amount || 0);
        const gross = Number(item.gross_amount ?? amount + tax);

        return `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${escapeHtml(item.item_name)}</td>
                        <td>${escapeHtml(item.item_description || "")}</td>
                        <td>${escapeHtml(item.uom || "")}</td>
                        <td class="num">${quantity.toFixed(3)}</td>
                        <td class="num">${price.toFixed(2)}</td>
                        <td class="num">${amount.toFixed(2)}</td>
                        <td class="num">${tax.toFixed(2)}</td>
                        <td class="num">${gross.toFixed(2)}</td>
                    </tr>
                `;
      })
      .join("");

    const reportSubtotal = Number(orderForm.subtotal ?? totals.subtotal);

    const reportTax = Number(orderForm.tax_amount ?? totals.taxAmount);

    const reportGross = Number(
      orderForm.gross_amount ?? reportSubtotal + reportTax,
    );

    const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8" />
                <title>${escapeHtml(orderForm.order_number || "Sales Order")}</title>
                <style>
                    * { box-sizing: border-box; }
                    body {
                        font-family: Arial, sans-serif;
                        color: #172033;
                        padding: 24px;
                    }
                    h1 {
                        margin: 0 0 6px;
                        font-size: 25px;
                    }
                    .muted {
                        color: #64748b;
                        font-size: 12px;
                    }
                    .header {
                        display: flex;
                        justify-content: space-between;
                        border-bottom: 2px solid #1d4ed8;
                        padding-bottom: 18px;
                    }
                    .meta {
                        display: grid;
                        grid-template-columns: 1fr 1fr 1fr;
                        gap: 14px;
                        margin: 22px 0;
                    }
                    .field {
                        border: 1px solid #e2e8f0;
                        border-radius: 7px;
                        padding: 10px;
                    }
                    .label {
                        color: #64748b;
                        text-transform: uppercase;
                        font-size: 10px;
                        margin-bottom: 6px;
                    }
                    .value {
                        font-size: 13px;
                        font-weight: 700;
                        overflow-wrap: anywhere;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 11px;
                        margin-top: 16px;
                    }
                    th {
                        background: #eff6ff;
                        text-align: left;
                    }
                    th, td {
                        padding: 9px 7px;
                        border: 1px solid #dbe3ee;
                        vertical-align: top;
                    }
                    .num {
                        text-align: right;
                        white-space: nowrap;
                    }
                    .totals {
                        margin: 18px 0 0 auto;
                        width: 280px;
                    }
                    .total-row {
                        display: flex;
                        justify-content: space-between;
                        padding: 8px 0;
                        border-bottom: 1px solid #e2e8f0;
                    }
                    .grand {
                        font-size: 17px;
                        font-weight: 800;
                        color: #1d4ed8;
                    }
                    .memo {
                        margin-top: 24px;
                        white-space: pre-wrap;
                    }
                    @media print {
                        body { padding: 0; }
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <div>
                        <h1>${escapeHtml(company?.company_name || "Company")}</h1>
                        <div class="muted">${escapeHtml(company?.address || "")}</div>
                        <div class="muted">
                            ${escapeHtml(company?.phone || "")}
                            ${escapeHtml(company?.email || "")}
                        </div>
                    </div>

                    <div style="text-align:right">
                        <h1>SALES ORDER</h1>
                        <div>
                            <strong>${escapeHtml(orderForm.order_number || "TO BE GENERATED")}</strong>
                        </div>
                        <div class="muted">
                            ${dateLabel(orderForm.transaction_date)}
                        </div>
                    </div>
                </div>

                <div class="meta">
                    <div class="field">
                        <div class="label">Customer</div>
                        <div class="value">
                            ${escapeHtml(customer?.customer_name || orderForm.customer_name || "—")}
                        </div>
                    </div>

                    <div class="field">
                        <div class="label">From Location</div>
                        <div class="value">
                            ${escapeHtml(warehouse?.warehouse_name || orderForm.warehouse_name || "—")}
                        </div>
                    </div>

                    <div class="field">
                        <div class="label">Status</div>
                        <div class="value">
                            ${escapeHtml(orderForm.status || "DRAFT")}
                        </div>
                    </div>

                    <div class="field">
                        <div class="label">Department</div>
                        <div class="value">
                            ${escapeHtml(orderForm.department || "—")}
                        </div>
                    </div>

                    <div class="field">
                        <div class="label">Project</div>
                        <div class="value">
                            ${escapeHtml(orderForm.project || "—")}
                        </div>
                    </div>

                    <div class="field">
                        <div class="label">Payment Terms</div>
                        <div class="value">
                            ${escapeHtml(orderForm.payment_term || "—")}
                        </div>
                    </div>
                </div>

                <h3>Transaction Lines</h3>

                <table>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Item Name</th>
                            <th>Description</th>
                            <th>UOM</th>
                            <th>Qty</th>
                            <th>Unit Price</th>
                            <th>Amount</th>
                            <th>Tax</th>
                            <th>Gross Amount</th>
                        </tr>
                    </thead>
                    <tbody>${reportItems}</tbody>
                </table>

                <div class="totals">
                    <div class="total-row">
                        <span>Total Amount</span>
                        <strong>${money(reportSubtotal, reportCurrency)}</strong>
                    </div>

                    <div class="total-row">
                        <span>Tax Amount</span>
                        <strong>${money(reportTax, reportCurrency)}</strong>
                    </div>

                    <div class="total-row grand">
                        <span>Gross Amount</span>
                        <span>${money(reportGross, reportCurrency)}</span>
                    </div>
                </div>

                <div class="memo">
                    <strong>Memo</strong><br/>
                    ${escapeHtml(orderForm.memo || "—")}
                </div>

                <p class="muted" style="margin-top:32px">
                    Generated from ERP Sales Orders.
                </p>

                <script>
                    window.onload = () => window.print();
                <\/script>
            </body>
            </html>
        `;

    const reportWindow = window.open("", "_blank", "width=1100,height=800");

    if (!reportWindow) {
      notifyError(
        "Your browser blocked the report window. Allow pop-ups and try again.",
      );
      return;
    }

    reportWindow.document.open();
    reportWindow.document.write(html);
    reportWindow.document.close();
  }

  // ---------------------------------------------------------
  // TABS
  // ---------------------------------------------------------

  const tabs = [
    { id: "lines", label: "Transaction Lines" },
    { id: "accounting", label: "Accounting Lines" },
    { id: "related", label: "Related Transactions" },
    { id: "system", label: "System Information" },
    { id: "attachments", label: "Attachments" },
    { id: "terms", label: "Terms & Conditions" },
  ];

  // ---------------------------------------------------------
  // TRANSACTION LINE TABLE HELPERS
  // ---------------------------------------------------------

  // Columns actually drawn. The Action column only exists in edit mode.
  const displayedColumns = LINE_COLUMNS.filter(
    (column) =>
      lineCols.visible[column.key] && !(isReadOnly && column.key === "action"),
  );

  const lineTableMinWidth = displayedColumns.reduce(
    (total, column) => total + column.width,
    0,
  );

  function renderLineCell(key, item, index) {
    switch (key) {
      case "rowNumber":
        return (
          <td key={key} className="px-3 py-3 font-bold">
            {index + 1}
          </td>
        );

      case "itemName":
        return (
          <td key={key} className="min-w-[190px] px-2 py-2">
            <select
              className={inputClass}
              disabled={isReadOnly}
              value={item.product_id || ""}
              onChange={(event) =>
                updateLine(index, "product_id", event.target.value)
              }
            >
              <option value="">Custom item / select product</option>

              {products.map((product) => (
                <option key={product.product_id} value={product.product_id}>
                  {product.product_name} ({product.sku})
                </option>
              ))}
            </select>

            <input
              className={`${inputClass} mt-2`}
              disabled={isReadOnly}
              value={item.item_name || ""}
              onChange={(event) =>
                updateLine(index, "item_name", event.target.value)
              }
              placeholder="Item name"
            />
          </td>
        );

      case "itemDescription":
        return (
          <td key={key} className="min-w-[170px] px-2 py-2">
            <input
              className={inputClass}
              disabled={isReadOnly}
              value={item.item_description || ""}
              onChange={(event) =>
                updateLine(index, "item_description", event.target.value)
              }
            />
          </td>
        );

      case "itemBalance":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              className={inputClass}
              type="number"
              disabled={isReadOnly}
              value={item.item_balance ?? 0}
              onChange={(event) =>
                updateLine(index, "item_balance", event.target.value)
              }
            />
          </td>
        );

      case "uom":
        return (
          <td key={key} className="min-w-[90px] px-2 py-2">
            <input
              className={inputClass}
              disabled={isReadOnly}
              value={item.uom || ""}
              onChange={(event) => updateLine(index, "uom", event.target.value)}
            />
          </td>
        );

      case "quantity":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              className={inputClass}
              type="number"
              min="1"
              step="1"
              disabled={isReadOnly}
              value={item.quantity ?? 1}
              onChange={(event) =>
                updateLine(index, "quantity", event.target.value)
              }
            />
          </td>
        );

      case "retailPrice":
        return (
          <td key={key} className="min-w-[115px] px-2 py-2">
            <input
              className={inputClass}
              type="number"
              min="0"
              step="1"
              disabled={isReadOnly}
              value={item.retail_price ?? 0}
              onChange={(event) =>
                updateLine(index, "retail_price", event.target.value)
              }
            />
          </td>
        );

      case "discount":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              className={inputClass}
              type="number"
              min="0"
              max="100"
              step="1"
              disabled={isReadOnly}
              value={item.discount_percent ?? 0}
              onChange={(event) =>
                updateLine(index, "discount_percent", event.target.value)
              }
            />
          </td>
        );

      case "unitPrice":
        return (
          <td key={key} className="whitespace-nowrap px-3 py-4 font-semibold">
            {Number(item.unit_price || 0).toFixed(2)}
          </td>
        );

      case "amount":
        return (
          <td key={key} className="whitespace-nowrap px-3 py-4 font-semibold">
            {Number(item.amount || 0).toFixed(2)}
          </td>
        );

      case "taxCode":
        return (
          <td key={key} className="min-w-[100px] px-2 py-2">
            <input
              className={inputClass}
              disabled={isReadOnly}
              value={item.tax_code || ""}
              onChange={(event) =>
                updateLine(index, "tax_code", event.target.value)
              }
            />
          </td>
        );

      case "taxRate":
        return (
          <td key={key} className="min-w-[90px] px-2 py-2">
            <input
              className={inputClass}
              type="number"
              min="0"
              step="1"
              disabled={isReadOnly}
              value={item.tax_rate ?? 0}
              onChange={(event) =>
                updateLine(index, "tax_rate", event.target.value)
              }
            />
          </td>
        );

      case "taxAmount":
        return (
          <td key={key} className="whitespace-nowrap px-3 py-4">
            {Number(item.tax_amount || 0).toFixed(2)}
          </td>
        );

      case "gross":
        return (
          <td
            key={key}
            className="whitespace-nowrap px-3 py-4 font-bold text-slate-900 dark:text-white"
          >
            {Number(item.gross_amount || 0).toFixed(2)}
          </td>
        );

      case "memo":
        return (
          <td key={key} className="min-w-[140px] px-2 py-2">
            <input
              className={inputClass}
              disabled={isReadOnly}
              value={item.memo || ""}
              onChange={(event) =>
                updateLine(index, "memo", event.target.value)
              }
            />
          </td>
        );

      case "action":
        return (
          <td key={key} className="px-2 py-3">
            <button
              type="button"
              className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
              onClick={() => removeLine(index)}
              title="Remove line"
            >
              Remove
            </button>
          </td>
        );

      default:
        return null;
    }
  }

  // ---------------------------------------------------------
  // PERMISSION LOADING
  // ---------------------------------------------------------

  if (permissionsLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />

          <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-300">
            Verifying Sales Orders user rights…
          </p>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------
  // ACCESS DENIED
  // ---------------------------------------------------------

  if (!permissions.canView) {
    return (
      <AccessDenied
        message={
          permissionsError ||
          "Your account does not have View permission for Sales Orders. Please contact your administrator."
        }
      />
    );
  }

  // ---------------------------------------------------------
  // DATA LOADING
  // ---------------------------------------------------------

  if (loading && view === "list" && !orders.length) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />

          <p className="mt-4 text-sm text-slate-500">Loading Sales Orders…</p>
        </div>
      </div>
    );
  }

  // History column counts (Edit is only shown with Update permission)
  const historyColumnList = HISTORY_COLUMNS.filter(
    (column) => column.key !== "edit" || permissions.canUpdate,
  );

  const historyShownCount = historyColumnList.filter(
    (column) => historyVisibleColumns[column.key],
  ).length;

  const historyThClass =
    "whitespace-nowrap px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300";

  // ---------------------------------------------------------
  // MAIN PAGE
  // ---------------------------------------------------------

  return (
    <main className={view === "form" ? "-mx-4 -my-5 sm:-mx-6 sm:-my-7 xl:-mx-9 xl:-my-8 p-2 sm:p-3 lg:p-4 min-h-screen space-y-6 text-slate-800 dark:text-slate-100" : "sales-orders-page erp-listing-bg min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8"}>
      <style jsx global>{`
        .sales-orders-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .sales-orders-page {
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

        .sales-orders-page * {
          box-sizing: border-box;
        }

        .sales-orders-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .sales-orders-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .sales-orders-page input:not([readonly]),
        .sales-orders-page select,
        .sales-orders-page textarea:not([readonly]) {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .sales-orders-page input:not([readonly]),
        html[data-theme="dark"] .sales-orders-page select,
        html[data-theme="dark"] .sales-orders-page textarea:not([readonly]) {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .sales-orders-page input::placeholder,
        html[data-theme="dark"] .sales-orders-page textarea::placeholder {
          color: #94a3b8;
        }

        .sales-orders-page input:focus,
        .sales-orders-page select:focus,
        .sales-orders-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .sales-orders-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .sales-orders-page th {
          white-space: nowrap;
        }
      `}</style>

      {/* LIST PAGE HEADER */}

      {view === "list" ? (
        <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              Sales Management
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Sales Orders
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Manage order history, customer commitments, and delivery workflow.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {permissions.canCreate ? (
              <Button
                variant="indigo"
                onClick={convertQuotation}
                disabled={saving}
              >
                Convert Quotation
              </Button>
            ) : null}

            {permissions.canCreate ? (
              <Button variant="primary" onClick={openCreate}>
                <Icon name="plus" className="h-4 w-4" />
                Create Sales Order
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* NOTIFICATIONS */}

      {error ? (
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
      ) : null}

      {message ? (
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
      ) : null}

      {/* LIST VIEW */}

      {view === "list" ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Total Sales Orders"
              value={orders.length}
              icon="file"
            />

            <SummaryCard
              label="Approved Orders"
              value={
                orders.filter((order) => order.status === "APPROVED").length
              }
              icon="check"
              accent="green"
            />

            <SummaryCard
              label="Pending Delivery Challan"
              value={
                orders.filter((order) =>
                  String(order.document_status || "")
                    .toLowerCase()
                    .includes("pending delivery"),
                ).length
              }
              icon="clock"
              accent="purple"
            />

            <SummaryCard
              label="Gross Order Value"
              value={money(
                orders.reduce(
                  (sum, order) => sum + Number(order.gross_amount || 0),
                  0,
                ),
                company?.currency || "PKR",
              )}
              icon="wallet"
            />
          </div>

          {/* No overflow-hidden, so the Columns dropdown is never clipped */}
          <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Sales Order History
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Search and manage your saved orders.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  {filteredOrders.length} records
                </span>

                {/* Columns Dropdown */}
                <div className="relative" ref={historyColumnsRef}>
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryColumnsOpen((previous) => !previous)
                    }
                    aria-expanded={historyColumnsOpen}
                    aria-haspopup="true"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <Icon name="eye" className="h-4 w-4" />
                    Columns
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                      {historyShownCount}/{historyColumnList.length}
                    </span>
                    <Icon
                      name="chevron"
                      className={`h-3.5 w-3.5 transition ${
                        historyColumnsOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {historyColumnsOpen && (
                    <div
                      className="absolute right-0 top-full z-[100] mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                      role="dialog"
                      aria-label="Customize history columns"
                    >
                      <div className="flex items-center justify-between px-2 pb-2 pt-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Show columns
                        </p>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={showAllHistoryColumns}
                            className="text-xs font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
                          >
                            Show all
                          </button>

                          <button
                            type="button"
                            onClick={hideAllHistoryColumns}
                            className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                          >
                            Hide all
                          </button>
                        </div>
                      </div>

                      <div className="max-h-80 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                        {HISTORY_COLUMNS.map((column) => {
                          if (column.key === "edit" && !permissions.canUpdate) {
                            return null;
                          }

                          const checked = !!historyVisibleColumns[column.key];

                          return (
                            <label
                              key={column.key}
                              className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 dark:text-slate-200 ${
                                column.fixed
                                  ? "cursor-not-allowed opacity-70"
                                  : "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={!!column.fixed}
                                onChange={() => toggleHistoryColumn(column.key)}
                                className="h-4 w-4 rounded border-slate-300 accent-blue-600 disabled:cursor-not-allowed"
                              />

                              <span className="flex-1">{column.label}</span>

                              {column.fixed ? (
                                <span className="text-[10px] font-bold uppercase text-slate-400">
                                  Fixed
                                </span>
                              ) : null}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Refresh */}
                <Button onClick={loadData} disabled={loading}>
                  {loading ? "Refreshing…" : "Refresh"}
                </Button>
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <input
                className={`${inputClass} flex-1`}
                placeholder="Search order, customer, location…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select
                className={`${inputClass} sm:w-[200px]`}
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="APPROVED">Approved</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div className="w-full overflow-x-auto [scrollbar-width:thin]">
              <table className="w-full min-w-[1100px] text-sm">
                {/* Table Header */}
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {permissions.canUpdate && historyVisibleColumns.edit && (
                      <th className={historyThClass}>Edit</th>
                    )}

                    {historyVisibleColumns.view && (
                      <th className={historyThClass}>View</th>
                    )}

                    {historyVisibleColumns.report && (
                      <th className={historyThClass}>Report</th>
                    )}

                    {historyVisibleColumns.customer && (
                      <th className={historyThClass}>Customer</th>
                    )}

                    {historyVisibleColumns.transactionNumber && (
                      <th className={historyThClass}>Transaction Number</th>
                    )}

                    {historyVisibleColumns.locationName && (
                      <th className={historyThClass}>Location Name</th>
                    )}

                    {historyVisibleColumns.status && (
                      <th className={historyThClass}>Status</th>
                    )}

                    {historyVisibleColumns.trandate && (
                      <th className={historyThClass}>Trandate</th>
                    )}

                    {historyVisibleColumns.transactionType && (
                      <th className={historyThClass}>Transaction Type</th>
                    )}

                    {historyVisibleColumns.createdFrom && (
                      <th className={historyThClass}>Created From</th>
                    )}

                    {historyVisibleColumns.documentStatus && (
                      <th className={historyThClass}>Document Status</th>
                    )}

                    {historyVisibleColumns.grossAmount && (
                      <th className={`${historyThClass} !text-right`}>
                        Gross Amount
                      </th>
                    )}
                  </tr>
                </thead>

                {/* Table Body */}
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredOrders.map((order) => (
                    <tr
                      key={order.order_id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      {/* Edit */}
                      {permissions.canUpdate && historyVisibleColumns.edit && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 disabled:opacity-40 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                            onClick={() => openOrder(order, "edit")}
                            disabled={!permissions.canUpdate}
                          >
                            Edit
                          </button>
                        </td>
                      )}

                      {/* View */}
                      {historyVisibleColumns.view && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                            onClick={() => openOrder(order, "view")}
                          >
                            View
                          </button>
                        </td>
                      )}

                      {/* Report */}
                      {historyVisibleColumns.report && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            onClick={async () => {
                              const reportForm = await openOrder(order, "view");

                              if (reportForm) {
                                printReport(reportForm);
                              }
                            }}
                          >
                            Report
                          </button>
                        </td>
                      )}

                      {/* Customer */}
                      {historyVisibleColumns.customer && (
                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800 dark:text-slate-100">
                          {order.customer_name || "—"}
                        </td>
                      )}

                      {/* Transaction Number */}
                      {historyVisibleColumns.transactionNumber && (
                        <td className="whitespace-nowrap px-5 py-4 font-extrabold text-blue-700 dark:text-blue-300">
                          {order.order_number || "—"}
                        </td>
                      )}

                      {/* Location Name */}
                      {historyVisibleColumns.locationName && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {order.warehouse_name || "—"}
                        </td>
                      )}

                      {/* Status */}
                      {historyVisibleColumns.status && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <StatusBadge status={order.status} />
                        </td>
                      )}

                      {/* Trandate */}
                      {historyVisibleColumns.trandate && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {dateLabel(order.transaction_date)}
                        </td>
                      )}

                      {/* Transaction Type */}
                      {historyVisibleColumns.transactionType && (
                        <td className="whitespace-nowrap px-5 py-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
                          SALESORDER
                        </td>
                      )}

                      {/* Created From */}
                      {historyVisibleColumns.createdFrom && (
                        <td className="whitespace-nowrap px-5 py-4">
                          {order.source_quotation_number ? (
                            <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              {order.source_quotation_number}
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}

                      {/* Document Status */}
                      {historyVisibleColumns.documentStatus && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {order.document_status || "Pending Delivery Challan"}
                        </td>
                      )}

                      {/* Gross Amount */}
                      {historyVisibleColumns.grossAmount && (
                        <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                          {money(
                            order.gross_amount,
                            order.currency || company?.currency || "PKR",
                          )}
                        </td>
                      )}
                    </tr>
                  ))}

                  {/* Empty State */}
                  {!filteredOrders.length && (
                    <tr>
                      <td
                        colSpan={
                          (permissions.canUpdate && historyVisibleColumns.edit
                            ? 1
                            : 0) +
                          HISTORY_COLUMNS.filter(
                            (column) =>
                              column.key !== "edit" &&
                              historyVisibleColumns[column.key],
                          ).length
                        }
                        className="px-6 py-16 text-center"
                      >
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                          <Icon name="file" className="h-7 w-7" />
                        </div>

                        <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                          No Sales Orders found
                        </p>

                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          Create a new order or adjust your search filters.
                        </p>

                        {permissions.canCreate ? (
                          <div className="mt-4">
                            <Button variant="primary" onClick={openCreate}>
                              <Icon name="plus" className="h-4 w-4" />
                              Create Sales Order
                            </Button>
                          </div>
                        ) : null}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
              <span>
                Showing {filteredOrders.length} of {orders.length} orders
              </span>

              <span>Amounts are displayed in the order currency.</span>
            </div>
          </section>
        </>
      ) : null}

      {/* FORM VIEW */}

      {view === "form" && form ? (
        <div className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
          {/* HEADER CARD */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 xl:flex-row xl:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                <Icon name="cart" className="h-6 w-6" />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {form.order_id ? "Sales Order" : "Create Sales Order"}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Enter the order details and add your transaction lines.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <span className="font-semibold text-slate-500 dark:text-slate-400">
                  Order No.
                </span>
                <span className="text-slate-900 dark:text-white">
                  {form.order_number || "TO BE GENERATED"}
                </span>
              </span>

              {mode === "edit" && form?.order_id && permissions.canDelete ? (
                <Button
                  variant="danger"
                  onClick={deleteOrder}
                  disabled={saving}
                >
                  Delete
                </Button>
              ) : null}

              {mode === "view" && permissions.canUpdate ? (
                <Button
                  onClick={() => {
                    if (!permissions.canUpdate) return;
                    setMode("edit");
                  }}
                >
                  Edit
                </Button>
              ) : null}

              {mode === "edit" ? (
                <Button variant="primary" onClick={saveOrder} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              ) : null}

              <Button onClick={() => printReport()} disabled={!form}>
                Report / Print PDF
              </Button>

              <Button onClick={goBack}>
                <Icon name="back" className="h-4 w-4" />
                Back
              </Button>
            </div>
          </div>

          {/* 01 SALES ORDER DETAILS */}
          <section>
            <SectionHeading
              number="01"
              title="Sales Order Details"
              subtitle="Transaction header information."
              right={<StatusBadge status={form.status} />}
            />

            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="Transaction Number">
                <input
                  className={readonlyInputClass}
                  readOnly
                  value={form.order_number || "TO BE GENERATED"}
                />
              </Field>

              <Field label="Transaction Date">
                <input
                  className={inputClass}
                  type="date"
                  disabled={isReadOnly}
                  value={String(form.transaction_date || today()).slice(0, 10)}
                  onChange={(event) =>
                    updateForm("transaction_date", event.target.value)
                  }
                />
              </Field>

              <Field label="Status">
                <select
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.status || "DRAFT"}
                  onChange={(event) => updateForm("status", event.target.value)}
                >
                  <option value="DRAFT">DRAFT</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </Field>

              <Field label="Subsidiary / Company">
                <input
                  className={readonlyInputClass}
                  readOnly
                  value={company?.company_name || "Current Company"}
                />
              </Field>

              <Field label="Customer *">
                <select
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.customer_id || ""}
                  onChange={(event) => {
                    const customerId = event.target.value;

                    const customer = customers.find(
                      (item) => String(item.customer_id) === customerId,
                    );

                    setForm((current) => ({
                      ...current,
                      customer_id: customerId,
                      customer_credit_limit: Number(
                        customer?.credit_limit || 0,
                      ),
                    }));
                  }}
                >
                  <option value="">Select Customer</option>

                  {customers.map((customer) => (
                    <option
                      key={customer.customer_id}
                      value={customer.customer_id}
                    >
                      {customer.customer_name} ({customer.customer_code})
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="From Location *">
                <select
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.warehouse_id || ""}
                  onChange={(event) =>
                    updateForm("warehouse_id", event.target.value)
                  }
                >
                  <option value="">Select Location</option>

                  {warehouses.map((warehouse) => (
                    <option
                      key={warehouse.warehouse_id}
                      value={warehouse.warehouse_id}
                    >
                      {warehouse.warehouse_name}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Project">
                <input
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.project || ""}
                  onChange={(event) =>
                    updateForm("project", event.target.value)
                  }
                  placeholder="Project name"
                />
              </Field>

              <Field label="Department">
                <input
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.department || ""}
                  onChange={(event) =>
                    updateForm("department", event.target.value)
                  }
                  placeholder="Department"
                />
              </Field>

              <Field label="Sales Rep">
                <input
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.sales_rep || ""}
                  onChange={(event) =>
                    updateForm("sales_rep", event.target.value)
                  }
                  placeholder="Sales representative"
                />
              </Field>

              <Field label="Class">
                <input
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.order_class || ""}
                  onChange={(event) =>
                    updateForm("order_class", event.target.value)
                  }
                  placeholder="Class"
                />
              </Field>

              <Field label="Payment Terms">
                <input
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.payment_term || ""}
                  onChange={(event) =>
                    updateForm("payment_term", event.target.value)
                  }
                  placeholder="e.g. 60 DAYS"
                />
              </Field>

              <Field label="Currency">
                <select
                  className={inputClass}
                  disabled={isReadOnly}
                  value={form.currency || "PKR"}
                  onChange={(event) =>
                    updateForm("currency", event.target.value)
                  }
                >
                  <option value="PKR">Rupees (PKR)</option>
                  <option value="USD">US Dollar (USD)</option>
                  <option value="AED">UAE Dirham (AED)</option>
                  <option value="SAR">Saudi Riyal (SAR)</option>
                  <option value="GBP">British Pound (GBP)</option>
                  <option value="EUR">Euro (EUR)</option>
                </select>
              </Field>

              <Field label="Exchange Rate">
                <input
                  className={inputClass}
                  type="number"
                  min="1"
                  step="1"
                  disabled={isReadOnly}
                  value={form.exchange_rate ?? 1}
                  onChange={(event) =>
                    updateForm("exchange_rate", event.target.value)
                  }
                />
              </Field>

              <Field label="Customer Credit Limit">
                <input
                  className={readonlyInputClass}
                  readOnly
                  value={money(form.customer_credit_limit, currency)}
                />
              </Field>

              <Field label="Customer Balance">
                <input
                  className={readonlyInputClass}
                  readOnly
                  value={money(form.customer_balance || 0, currency)}
                />
              </Field>

              <Field label="Available Credit Limit">
                <input
                  className={readonlyInputClass}
                  readOnly
                  value={money(
                    Number(form.customer_credit_limit || 0) -
                      Number(form.customer_balance || 0),
                    currency,
                  )}
                />
              </Field>

              <Field label="Memo" className="md:col-span-2 xl:col-span-3">
                <textarea
                  className={inputClass}
                  rows={2}
                  disabled={isReadOnly}
                  value={form.memo || ""}
                  onChange={(event) => updateForm("memo", event.target.value)}
                  placeholder="Enter transaction notes…"
                />
              </Field>
            </div>
          </section>

          {/* 02 TRANSACTION WORKSPACE */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="02"
              title="Transaction Workspace"
              subtitle="Manage transaction lines, related transactions, and supporting information."
              tone="indigo"
              right={
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isReadOnly ? "View mode" : "Edit mode"}
                </span>
              }
            />

            <div className="mb-5 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${
                    activeTab === tab.id
                      ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-900"
                      : "text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* TRANSACTION LINES */}

            {activeTab === "lines" ? (
              <>
                <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                  {isReadOnly
                    ? "Line amounts and taxes are calculated automatically."
                    : "Type or scan a product, then press Enter or click Add. Amounts and taxes are calculated automatically."}
                </p>

                {/* QUICK ADD BAR */}
                {!isReadOnly ? (
                  <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                    <div className="grid grid-cols-2 gap-3 xl:grid-cols-[minmax(0,2.2fr)_repeat(4,minmax(0,1fr))_minmax(0,1.1fr)_auto] xl:items-end">
                      <div className="col-span-2 min-w-0 xl:col-span-1">
                        <label className={labelClass}>Product</label>
                        <input
                          ref={quickInputRef}
                          list="quick-product-list"
                          className={inputClass}
                          value={quick.search}
                          onChange={(event) =>
                            handleQuickProductChange(event.target.value)
                          }
                          onKeyDown={handleQuickKeyDown}
                          placeholder="Search or scan SKU, barcode or name..."
                          autoComplete="off"
                        />

                        <datalist id="quick-product-list">
                          {products.map((product) => (
                            <option
                              key={product.product_id}
                              value={productLabel(product)}
                            />
                          ))}
                        </datalist>
                      </div>

                      <div className="min-w-0">
                        <label className={labelClass}>Quantity</label>
                        <input
                          className={inputClass}
                          type="number"
                          min="1"
                          step="1"
                          value={quick.quantity}
                          onChange={(event) =>
                            setQuickField("quantity", event.target.value)
                          }
                          onKeyDown={handleQuickKeyDown}
                        />
                      </div>

                      <div className="min-w-0">
                        <label className={labelClass}>Retail Price</label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="1"
                          value={quick.retail_price}
                          onChange={(event) =>
                            setQuickField("retail_price", event.target.value)
                          }
                          onKeyDown={handleQuickKeyDown}
                        />
                      </div>

                      <div className="min-w-0">
                        <label className={labelClass}>Discount %</label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={quick.discount_percent}
                          onChange={(event) =>
                            setQuickField(
                              "discount_percent",
                              event.target.value,
                            )
                          }
                          onKeyDown={handleQuickKeyDown}
                        />
                      </div>

                      <div className="min-w-0">
                        <label className={labelClass}>Tax %</label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="1"
                          value={quick.tax_rate}
                          onChange={(event) =>
                            setQuickField("tax_rate", event.target.value)
                          }
                          onKeyDown={handleQuickKeyDown}
                        />
                      </div>

                      <div className="min-w-0">
                        <label className={labelClass}>Line Total</label>
                        <div className="flex h-[42px] items-center justify-end overflow-hidden rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                          <span className="truncate">
                            {recalcLine({
                              quantity: quick.quantity,
                              retail_price: quick.retail_price,
                              discount_percent: quick.discount_percent,
                              tax_rate: quick.tax_rate,
                            }).gross_amount.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={addQuickItem}
                        className="col-span-2 inline-flex h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 xl:col-span-1"
                      >
                        <Icon name="plus" className="h-4 w-4" />
                        Add
                      </button>
                    </div>

                    {quickError ? (
                      <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                        {quickError}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {/* LINES TOOLBAR */}
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {form.items.length} line
                    {form.items.length === 1 ? "" : "s"} added
                  </p>

                  <ColumnsMenu columns={LINE_COLUMNS} state={lineCols} />
                </div>

                {/* The scrollbar appears only when the visible
                    columns are wider than the container. */}
                {displayedColumns.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    Only the Action column is selected, and it is not available
                    in view mode. Choose another column from the Columns menu.
                  </div>
                ) : (
                  <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
                    <table
                      style={{
                        minWidth: `${lineTableMinWidth}px`,
                      }}
                      className="w-full text-left text-sm"
                    >
                      <thead className="bg-slate-50 dark:bg-slate-800">
                        <tr>
                          {displayedColumns.map((column) => (
                            <th
                              key={column.key}
                              className="whitespace-nowrap px-3 py-3 font-bold text-slate-500 dark:text-slate-300"
                            >
                              {column.label}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {form.items.map((item, index) => (
                          <tr
                            key={index}
                            className="align-top hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          >
                            {displayedColumns.map((column) =>
                              renderLineCell(column.key, item, index),
                            )}
                          </tr>
                        ))}

                        {form.items.length === 0 ? (
                          <tr>
                            <td
                              colSpan={displayedColumns.length}
                              className="px-4 py-12 text-center"
                            >
                              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                                <Icon name="plus" className="h-6 w-6" />
                              </div>

                              <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-200">
                                No lines added
                              </p>

                              <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                                {isReadOnly
                                  ? "This order has no transaction lines."
                                  : "Use the Product field above to add your first line."}
                              </p>
                            </td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : null}

            {/* ACCOUNTING */}

            {activeTab === "accounting" ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-800/70">
                <h4 className="font-bold text-slate-900 dark:text-white">
                  Accounting Lines
                </h4>

                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  Sales Orders do not post accounting entries. Accounting
                  entries should be generated by your configured invoicing
                  workflow.
                </p>
              </div>
            ) : null}

            {/* RELATED TRANSACTIONS */}

            {activeTab === "related" ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Created From
                  </p>

                  <p className="mt-1 font-semibold">
                    {form.source_quotation_number ||
                      (form.source_quotation_id
                        ? `Quotation ID ${form.source_quotation_id}`
                        : "Direct Sales Order")}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Document Status
                  </p>

                  <p className="mt-1 font-semibold">
                    {form.document_status || "Pending Delivery Challan"}
                  </p>
                </div>

                {form.order_id && form.status === "APPROVED" ? (
                  <Button
                    variant="success"
                    onClick={() =>
                      notifyError(
                        "Delivery Challan creation has not been implemented yet. The order has not been changed.",
                      )
                    }
                  >
                    Create Delivery Challan
                  </Button>
                ) : null}
              </div>
            ) : null}

            {/* SYSTEM INFORMATION */}

            {activeTab === "system" ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Field label="Internal Order ID">
                  <input
                    className={readonlyInputClass}
                    readOnly
                    value={form.order_id || "Assigned when saved"}
                  />
                </Field>

                <Field label="Created At">
                  <input
                    className={readonlyInputClass}
                    readOnly
                    value={
                      form.created_at
                        ? new Date(form.created_at).toLocaleString()
                        : "Assigned when saved"
                    }
                  />
                </Field>

                <Field label="Updated At">
                  <input
                    className={readonlyInputClass}
                    readOnly
                    value={
                      form.updated_at
                        ? new Date(form.updated_at).toLocaleString()
                        : "—"
                    }
                  />
                </Field>

                <Field label="Created From">
                  <input
                    className={readonlyInputClass}
                    readOnly
                    value={
                      form.source_quotation_number ||
                      (form.source_quotation_id
                        ? `Quotation ${form.source_quotation_id}`
                        : "Direct entry")
                    }
                  />
                </Field>
              </div>
            ) : null}

            {/* ATTACHMENTS */}

            {activeTab === "attachments" ? (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Attachment storage has not been wired to this page yet.
                </p>

                {form.attachment_url ? (
                  <a
                    href={form.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-blue-600 underline"
                  >
                    {form.attachment_name || "Open attachment"}
                  </a>
                ) : (
                  <p className="text-sm">No attachment saved.</p>
                )}
              </div>
            ) : null}

            {/* TERMS AND CONDITIONS */}

            {activeTab === "terms" ? (
              <Field label="Terms & Conditions">
                <textarea
                  className={inputClass}
                  rows={7}
                  disabled={isReadOnly}
                  value={form.terms_conditions || ""}
                  onChange={(event) =>
                    updateForm("terms_conditions", event.target.value)
                  }
                  placeholder="Enter the terms and conditions for this Sales Order…"
                />
              </Field>
            ) : null}
          </section>

          {/* 03 ORDER SUMMARY */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="03"
              title="Order Summary"
              subtitle="Review the total amount and tax before saving."
              tone="emerald"
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
              <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
                Saving a Sales Order records the order and its lines only. It
                does not deduct inventory or create accounting journals.
              </p>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Order Summary
                  </h4>

                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    {currency}
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Total Amount</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {money(totals.subtotal, currency)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Tax Amount</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      +{money(totals.taxAmount, currency)}
                    </span>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Gross Amount
                      </span>
                      <span className="break-all text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                        {money(totals.grossAmount, currency)}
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
              <Button onClick={goBack}>Back to History</Button>

              <Button onClick={() => printReport()}>
                Report / Print / Save PDF
              </Button>

              {mode === "edit" ? (
                <Button
                  variant="primary"
                  onClick={saveOrder}
                  disabled={
                    saving ||
                    (form.order_id
                      ? !permissions.canUpdate
                      : !permissions.canCreate)
                  }
                >
                  {saving ? (
                    "Saving…"
                  ) : (
                    <>
                      <Icon name="check" className="h-4 w-4" />
                      Save Sales Order
                    </>
                  )}
                </Button>
              ) : permissions.canUpdate ? (
                <Button variant="primary" onClick={() => setMode("edit")}>
                  Edit Sales Order
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
