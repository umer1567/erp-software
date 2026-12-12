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
  ArrowLeft,
  ChevronDown,
  Plus,
  Search,
  RefreshCw,
  Save,
  FileText,
  Eye,
  Pencil,
  ShoppingCart,
  X,
  PlusCircle,
  Package,
  ClipboardList,
  FilePlus2,
  Lock,
  Trash2,
  CheckCircle2,
} from "lucide-react";

const API_URL = "/api/purchase-orders";
const QUOTATIONS_API = "/api/purchase-quotations";
const SUPPLIERS_API = "/api/suppliers";
const PRODUCTS_API = "/api/products";

const STATUS_OPTIONS = [
  "DRAFT",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CLOSED",
  "CANCELLED",
];

/* =========================================================
   DESIGN TOKENS (same as Sales Invoices / Sales Returns)
========================================================= */

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10 dark:disabled:bg-slate-800 dark:disabled:text-slate-400";

const readOnlyInputClass = `${inputClass} bg-slate-50 font-semibold dark:bg-slate-800`;

const tableInputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50 disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:disabled:bg-slate-800 dark:disabled:text-slate-400";

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const ORDER_COLUMNS = [
  { key: "number", label: "Transaction Number" },
  { key: "date", label: "Date" },
  { key: "vendor", label: "Vendor" },
  { key: "location", label: "Location" },
  { key: "status", label: "Status" },
  { key: "createdFrom", label: "Created From" },
  { key: "documentStatus", label: "Document Status" },
  { key: "actions", label: "Actions" },
];

const ITEM_COLUMNS = [
  { key: "itemName", label: "Item Name" },
  { key: "description", label: "Description" },
  { key: "balance", label: "Item Balance" },
  { key: "uom", label: "UOM" },
  { key: "quantity", label: "Quantity" },
  { key: "retailPrice", label: "Retail Price" },
  { key: "discountPercent", label: "Discount %" },
  { key: "unitPrice", label: "Unit Price" },
  { key: "amount", label: "Amount" },
  { key: "taxCode", label: "Tax Code" },
  { key: "taxAmount", label: "Tax Amount" },
  { key: "grossAmount", label: "Gross Amount" },
  { key: "memo", label: "Memo" },
  { key: "weight", label: "Item Weight" },
  { key: "action", label: "Action" },
];

/* =========================================================
   COLUMN VISIBILITY HOOK (remembered in the browser)
========================================================= */

const columnListeners = new Set();

function subscribeColumnPrefs(callback) {
  columnListeners.add(callback);
  window.addEventListener("storage", callback);

  return () => {
    columnListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function readColumnPrefs(storageKey) {
  try {
    return localStorage.getItem(storageKey) ?? "";
  } catch {
    return "";
  }
}

function writeColumnPrefs(storageKey, value) {
  try {
    localStorage.setItem(storageKey, value);
  } catch (error) {
    console.error("Unable to save column preferences:", error);
  }

  columnListeners.forEach((listener) => listener());
}

function useColumnVisibility(storageKey, columns) {
  const defaults = useMemo(
    () => Object.fromEntries(columns.map((c) => [c.key, true])),
    [columns],
  );

  const raw = useSyncExternalStore(
    subscribeColumnPrefs,
    () => readColumnPrefs(storageKey),
    () => "",
  );

  const visible = useMemo(() => {
    if (!raw) return defaults;

    try {
      const parsed = JSON.parse(raw);

      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return { ...defaults, ...parsed };
      }
    } catch {
      // ignore corrupted data and fall back to defaults
    }

    return defaults;
  }, [raw, defaults]);

  const toggle = (key) => {
    const next = { ...visible, [key]: !visible[key] };

    // Always keep at least one column visible
    if (!Object.values(next).some(Boolean)) return;

    writeColumnPrefs(storageKey, JSON.stringify(next));
  };

  const showAll = () => {
    writeColumnPrefs(storageKey, JSON.stringify(defaults));
  };

  const count = columns.filter((c) => visible[c.key]).length;

  return { visible, toggle, showAll, count };
}

function ColumnToggle({ columns, state }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;

    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);

    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      >
        <Eye size={16} />
        Columns
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
          {state.count}/{columns.length}
        </span>
        <ChevronDown
          size={14}
          className={`transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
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

          <div className="max-h-72 overflow-y-auto">
            {columns.map((col) => (
              <label
                key={col.key}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <input
                  type="checkbox"
                  checked={state.visible[col.key]}
                  onChange={() => state.toggle(col.key)}
                  className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                />
                {col.label}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   HELPERS
========================================================= */

const today = () => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};

const emptyItem = () => ({
  productId: "",
  itemDescription: "",
  uom: "PCS",
  quantity: "1",
  retailPrice: "0",
  discountPercent: "0",
  unitPrice: "0",
  discountAmount: "0",
  taxRate: "0",
  taxAmount: "0",
  lineTotal: "0",
  remarks: "",
  itemBalance: "",
  taxCode: "",
  itemWeight: "",
});

const emptyForm = () => ({
  sourceType: "MANUAL",
  purchaseQuotationId: "",
  supplierId: "",
  orderDate: today(),
  expectedDeliveryDate: "",
  status: "APPROVED",
  currencyCode: "PKR",
  exchangeRate: "1",
  paymentTerms: "",
  referenceNo: "",
  locationName: "Finish Goods Store",
  department: "",
  className: "Inbound Shipment",
  project: "",
  memo: "",
  termsConditions: "",
  remarks: "",
  items: [],
});

function money(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function number(value) {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function dateValue(value) {
  if (!value) return "";
  return String(value).slice(0, 10);
}

function displayDate(value) {
  if (!value) return "-";

  const date = new Date(`${dateValue(value)}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    .toUpperCase();
}

function statusStyle(status) {
  switch (String(status || "").toUpperCase()) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30";
    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30";
    case "REJECTED":
      return "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30";
    case "CLOSED":
      return "bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-500/30";
    case "CANCELLED":
      return "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-600/20 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-500/30";
    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30";
  }
}

function getDocumentStatus(order) {
  const explicitStatus = order.document_status || order.documentStatus;

  if (explicitStatus) return explicitStatus;

  if (String(order.status).toUpperCase() === "CLOSED") {
    return "Closed";
  }

  if (String(order.status).toUpperCase() === "CANCELLED") {
    return "Cancelled";
  }

  if (number(order.billed_amount) > 0 && number(order.balance_amount) > 0) {
    return "Partially Billed";
  }

  if (number(order.billed_amount) > 0) {
    return "Fully Billed";
  }

  return "Pending Item Receipt";
}

function normalizeItem(item = {}) {
  return {
    productId: String(item.product_id ?? item.productId ?? ""),
    itemDescription:
      item.item_description ?? item.itemDescription ?? item.product_name ?? "",
    uom: item.uom || "PCS",
    quantity: String(item.quantity ?? 1),
    retailPrice: String(item.retail_price ?? item.retailPrice ?? 0),
    discountPercent: String(item.discount_percent ?? item.discountPercent ?? 0),
    unitPrice: String(item.unit_price ?? item.unitPrice ?? 0),
    discountAmount: String(item.discount_amount ?? item.discountAmount ?? 0),
    taxRate: String(item.tax_rate ?? item.taxRate ?? 0),
    taxAmount: String(item.tax_amount ?? item.taxAmount ?? 0),
    lineTotal: String(item.line_total ?? item.lineTotal ?? 0),
    remarks: item.remarks || "",
    itemBalance: String(item.item_balance ?? ""),
    taxCode: item.tax_code || "",
    itemWeight: String(item.item_weight ?? ""),
  };
}

function normalizeOrder(order = {}) {
  return {
    ...order,
    purchaseOrderId: order.purchase_order_id ?? order.purchaseOrderId,
    purchaseOrderNumber:
      order.purchase_order_number ?? order.purchaseOrderNumber ?? "",
    supplierId: String(order.supplier_id ?? order.supplierId ?? ""),
    supplierName: order.supplier_name ?? order.supplierName ?? "",
    orderDate: dateValue(order.order_date ?? order.orderDate),
    expectedDeliveryDate: dateValue(
      order.expected_delivery_date ?? order.expectedDeliveryDate,
    ),
    currencyCode: order.currency_code ?? order.currencyCode ?? "PKR",
    exchangeRate: String(order.exchange_rate ?? order.exchangeRate ?? 1),
    status: order.status || "DRAFT",
    termsConditions: order.terms_conditions ?? order.termsConditions ?? "",
    remarks: order.remarks || "",
    memo: order.memo || order.remarks || "",
    referenceNo: order.reference_no || "",
    paymentTerms: order.payment_terms || "",
    locationName: order.location_name || "Finish Goods Store",
    department: order.department || "",
    className: order.class_name || "Inbound Shipment",
    project: order.project || "",
    quotationNumber:
      order.quotation_number ??
      order.quotationNumber ??
      order.created_from ??
      "",
    items: (order.items || []).map(normalizeItem),
  };
}

function calculateItem(item) {
  const quantity = number(item.quantity);
  const unitPrice = number(item.unitPrice);
  const discountAmount = number(item.discountAmount);
  const taxRate = number(item.taxRate);

  const baseAmount = quantity * unitPrice;

  const calculatedDiscount =
    discountAmount > 0
      ? discountAmount
      : (baseAmount * number(item.discountPercent)) / 100;

  const taxableAmount = Math.max(0, baseAmount - calculatedDiscount);

  const taxAmount =
    number(item.taxAmount) > 0
      ? number(item.taxAmount)
      : (taxableAmount * taxRate) / 100;

  const lineTotal = Math.max(0, taxableAmount + taxAmount);

  return {
    ...item,
    discountAmount: calculatedDiscount.toFixed(2),
    taxAmount: taxAmount.toFixed(2),
    lineTotal: lineTotal.toFixed(2),
  };
}

function getErrorMessage(data, fallback) {
  return data?.message || data?.error || fallback;
}

export default function PurchaseOrdersPage() {
  const [screen, setScreen] = useState("list");
  const [mode, setMode] = useState("view");

  const [orders, setOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [quotations, setQuotations] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [form, setForm] = useState(emptyForm());

  const [newItem, setNewItem] = useState(emptyItem());
  const [itemError, setItemError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Column visibility (must stay above the early returns below)
  const orderCols = useColumnVisibility(
    "purchase-orders.columns",
    ORDER_COLUMNS,
  );
  const itemCols = useColumnVisibility(
    "purchase-order-items.columns",
    ITEM_COLUMNS,
  );

  // --------------------------------------------------
  // USER RIGHTS PERMISSIONS
  // --------------------------------------------------

  const [pagePermissions, setPagePermissions] = useState(null);
  const [permissionsLoading, setPermissionsLoading] = useState(true);

  const canView = pagePermissions?.can_view === true;
  const canCreate = pagePermissions?.can_create === true;
  const canUpdate = pagePermissions?.can_update === true;
  const canDelete = pagePermissions?.can_delete === true;

  // --------------------------------------------------
  // FORM CALCULATIONS
  // --------------------------------------------------

  const calculatedItems = useMemo(
    () => form.items.map(calculateItem),
    [form.items],
  );

  const totals = useMemo(() => {
    const subtotal = calculatedItems.reduce(
      (sum, item) => sum + number(item.quantity) * number(item.unitPrice),
      0,
    );

    const discountAmount = calculatedItems.reduce(
      (sum, item) => sum + number(item.discountAmount),
      0,
    );

    const taxAmount = calculatedItems.reduce(
      (sum, item) => sum + number(item.taxAmount),
      0,
    );

    const grandTotal = subtotal - discountAmount + taxAmount;

    return {
      subtotal,
      discountAmount,
      taxAmount,
      grandTotal,
    };
  }, [calculatedItems]);

  // --------------------------------------------------
  // LOAD PURCHASE ORDERS
  // --------------------------------------------------

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(API_URL, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          getErrorMessage(data, "Unable to load purchase orders."),
        );
      }

      setOrders(data.purchaseOrders || data.orders || data.data || []);

      if (Array.isArray(data.suppliers)) {
        setSuppliers(data.suppliers);
      }

      if (Array.isArray(data.quotations)) {
        setQuotations(data.quotations);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // --------------------------------------------------
  // LOAD DROPDOWN DATA
  // --------------------------------------------------

  const loadDropdownData = useCallback(async () => {
    const requests = await Promise.allSettled([
      fetch(SUPPLIERS_API, { cache: "no-store" }),
      fetch(QUOTATIONS_API, { cache: "no-store" }),
      fetch(PRODUCTS_API, { cache: "no-store" }),
    ]);

    if (requests[0].status === "fulfilled") {
      try {
        const data = await requests[0].value.json();

        if (requests[0].value.ok) {
          setSuppliers(data.suppliers || data.data || data || []);
        }
      } catch {}
    }

    if (requests[1].status === "fulfilled") {
      try {
        const data = await requests[1].value.json();

        if (requests[1].value.ok) {
          setQuotations(
            data.quotations || data.purchaseQuotations || data.data || [],
          );
        }
      } catch {}
    }

    if (requests[2].status === "fulfilled") {
      try {
        const data = await requests[2].value.json();

        if (requests[2].value.ok) {
          setProducts(data.products || data.data || data || []);
        }
      } catch {}
    }
  }, []);

  // --------------------------------------------------
  // PERMISSION INITIALIZATION
  // --------------------------------------------------

  useEffect(() => {
    let isMounted = true;

    const initializePage = async () => {
      setPermissionsLoading(true);

      try {
        const response = await fetch("/api/auth/my-permissions", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load user permissions.");
        }

        const purchaseOrderPermission = (
          Array.isArray(data.permissions) ? data.permissions : []
        ).find((permission) => permission.permission_key === "purchase_orders");

        const permissions = {
          can_view: purchaseOrderPermission?.can_view === true,
          can_create: purchaseOrderPermission?.can_create === true,
          can_update: purchaseOrderPermission?.can_update === true,
          can_delete: purchaseOrderPermission?.can_delete === true,
        };

        if (!isMounted) return;

        setPagePermissions(permissions);

        // Do not load purchase-order data without view permission.
        if (!permissions.can_view) {
          return;
        }

        await Promise.all([loadOrders(), loadDropdownData()]);
      } catch (error) {
        if (isMounted) {
          setPagePermissions(null);
          setError(error.message);
        }
      } finally {
        if (isMounted) {
          setPermissionsLoading(false);
        }
      }
    };

    initializePage();

    return () => {
      isMounted = false;
    };
  }, [loadOrders, loadDropdownData]);

  // --------------------------------------------------
  // FILTER PURCHASE ORDERS
  // --------------------------------------------------

  const filteredOrders = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        String(order.status).toUpperCase() === statusFilter;

      const searchable = [
        order.purchase_order_number,
        order.purchaseOrderNumber,
        order.supplier_name,
        order.supplierName,
        order.quotation_number,
        order.quotationNumber,
        order.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!searchText || searchable.includes(searchText));
    });
  }, [orders, search, statusFilter]);

  // --------------------------------------------------
  // FORM UPDATE FUNCTIONS
  // --------------------------------------------------

  const updateForm = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const updateItem = (index, field, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  // --------------------------------------------------
  // QUICK ITEM ENTRY
  // --------------------------------------------------

  const updateNewItem = (field, value) => {
    setNewItem((current) => ({
      ...current,
      [field]: value,
    }));

    setItemError("");
  };

  const selectNewProduct = (productId) => {
    const product = products.find(
      (item) => String(item.product_id ?? item.id) === String(productId),
    );

    setNewItem((current) => ({
      ...current,
      productId,
      itemDescription:
        product?.product_name || product?.name || current.itemDescription,
      uom: product?.unit || product?.uom || current.uom,
    }));

    setItemError("");
  };

  const addItem = () => {
    if (!canModifyCurrentForm) {
      setItemError("You do not have permission to add items.");
      return;
    }

    if (!newItem.productId) {
      setItemError("Please select a product.");
      return;
    }

    if (!newItem.itemDescription.trim()) {
      setItemError("Please enter the item description.");
      return;
    }

    if (number(newItem.quantity) <= 0) {
      setItemError("Quantity must be greater than zero.");
      return;
    }

    if (number(newItem.unitPrice) < 0) {
      setItemError("Unit price cannot be negative.");
      return;
    }

    const preparedItem = calculateItem({
      ...newItem,
      quantity: String(number(newItem.quantity)),
      unitPrice: String(number(newItem.unitPrice)),
    });

    setForm((current) => ({
      ...current,
      items: [...current.items, preparedItem],
    }));

    setNewItem(emptyItem());
    setItemError("");
  };

  const removeItem = (index) => {
    if (!canModifyCurrentForm) {
      setError("You do not have permission to remove items.");
      return;
    }

    setForm((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  };

  // --------------------------------------------------
  // SELECT PRODUCT
  // --------------------------------------------------

  const selectProduct = (index, productId) => {
    const allowed = mode === "create" ? canCreate : canUpdate;

    if (!allowed) {
      setError("You do not have permission to modify this Purchase Order.");
      return;
    }

    const product = products.find(
      (item) => String(item.product_id ?? item.id) === String(productId),
    );

    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              productId,
              itemDescription:
                product?.product_name || product?.name || item.itemDescription,
              uom: product?.unit || product?.uom || item.uom,
            }
          : item,
      ),
    }));
  };

  // --------------------------------------------------
  // START CREATE
  // --------------------------------------------------

  const startCreate = () => {
    if (!canCreate) {
      setError("You do not have permission to create Purchase Orders.");
      return;
    }

    setError("");
    setSuccess("");
    setSelectedOrder(null);
    setForm(emptyForm());
    setNewItem(emptyItem());
    setItemError("");
    setMode("create");
    setScreen("form");
  };

  // --------------------------------------------------
  // OPEN PURCHASE ORDER
  // --------------------------------------------------

  const openOrder = async (id, requestedMode = "view") => {
    if (requestedMode === "edit" && !canUpdate) {
      setError("You do not have permission to edit Purchase Orders.");
      return;
    }

    if (!canView) {
      setError("You do not have permission to view Purchase Orders.");
      return;
    }

    setError("");
    setSuccess("");
    setDetailLoading(true);

    try {
      const response = await fetch(`${API_URL}/${id}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          getErrorMessage(data, "Unable to load purchase order."),
        );
      }

      const rawOrder = data.purchaseOrder || data.order || data.data;

      if (!rawOrder) {
        throw new Error("Purchase order details were not returned by the API.");
      }

      const order = normalizeOrder(rawOrder);

      setSelectedOrder(order);

      setForm({
        sourceType: order.purchase_quotation_id ? "QUOTATION" : "MANUAL",
        purchaseQuotationId: String(order.purchase_quotation_id || ""),
        supplierId: order.supplierId,
        orderDate: order.orderDate || today(),
        expectedDeliveryDate: order.expectedDeliveryDate,
        status: order.status,
        currencyCode: order.currencyCode,
        exchangeRate: order.exchangeRate,
        paymentTerms: order.paymentTerms,
        referenceNo: order.referenceNo,
        locationName: order.locationName,
        department: order.department,
        className: order.className,
        project: order.project,
        memo: order.memo,
        termsConditions: order.termsConditions,
        remarks: order.remarks,
        items: order.items || [],
      });
      setNewItem(emptyItem());
      setItemError("");
      setMode(requestedMode);
      setScreen("form");
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  // --------------------------------------------------
  // START EDIT
  // --------------------------------------------------

  const startEdit = (order) => {
    if (!canUpdate) {
      setError("You do not have permission to edit Purchase Orders.");
      return;
    }

    openOrder(order.purchase_order_id ?? order.purchaseOrderId, "edit");
  };

  // --------------------------------------------------
  // START VIEW
  // --------------------------------------------------

  const startView = (order) => {
    if (!canView) {
      setError("You do not have permission to view Purchase Orders.");
      return;
    }

    openOrder(order.purchase_order_id ?? order.purchaseOrderId, "view");
  };

  // --------------------------------------------------
  // BACK TO LIST
  // --------------------------------------------------

  const backToList = () => {
    setScreen("list");
    setMode("view");
    setSelectedOrder(null);
    setError("");
    setSuccess("");
    loadOrders();
  };

  // --------------------------------------------------
  // LOAD PURCHASE QUOTATION
  // --------------------------------------------------

  const loadQuotation = async (quotationId) => {
    if (!canCreate) {
      setError("You do not have permission to create Purchase Orders.");
      return;
    }

    if (!quotationId) return;

    setError("");

    try {
      const response = await fetch(`${QUOTATIONS_API}/${quotationId}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          getErrorMessage(data, "Unable to load purchase quotation."),
        );
      }

      const quotation = data.quotation;

      if (!quotation) {
        throw new Error("Quotation details were not returned.");
      }

      if (String(quotation.status).toUpperCase() !== "APPROVED") {
        throw new Error("Only APPROVED purchase quotations can be converted.");
      }

      setForm((current) => ({
        ...current,
        sourceType: "QUOTATION",
        purchaseQuotationId: String(quotation.purchase_quotation_id),
        supplierId: String(quotation.supplier_id || ""),
        currencyCode: quotation.currency_code || "PKR",
        exchangeRate: String(quotation.exchange_rate || 1),
        termsConditions: quotation.terms_conditions || "",
        remarks: quotation.remarks || "",
        items: (quotation.items || []).map((item) => ({
          ...normalizeItem(item),
        })),
      }));
    } catch (err) {
      setError(err.message);
    }
  };

  // --------------------------------------------------
  // VALIDATE FORM
  // --------------------------------------------------

  const validateForm = () => {
    if (form.sourceType === "MANUAL" && !form.supplierId) {
      return "Please select a vendor.";
    }

    if (form.sourceType === "QUOTATION" && !form.purchaseQuotationId) {
      return "Please select a purchase quotation.";
    }

    if (!form.orderDate) {
      return "Please select the transaction date.";
    }

    if (number(form.exchangeRate) <= 0) {
      return "Exchange rate must be greater than zero.";
    }

    if (!form.items.length) {
      return "Please add at least one transaction line.";
    }

    for (let index = 0; index < form.items.length; index++) {
      const item = form.items[index];

      if (!item.itemDescription.trim()) {
        return `Please enter the item description in row ${index + 1}.`;
      }

      if (number(item.quantity) <= 0) {
        return `Quantity must be greater than zero in row ${index + 1}.`;
      }

      if (number(item.unitPrice) < 0) {
        return `Unit price cannot be negative in row ${index + 1}.`;
      }
    }

    return "";
  };

  // --------------------------------------------------
  // SAVE PURCHASE ORDER
  // --------------------------------------------------

  const saveOrder = async () => {
    setError("");
    setSuccess("");

    const isCreating = mode === "create";
    const isEditing = mode === "edit" && selectedOrder;

    // Permission validation.
    if (isCreating && !canCreate) {
      setError("You do not have permission to create Purchase Orders.");
      return;
    }

    if (mode === "edit" && !canUpdate) {
      setError("You do not have permission to update Purchase Orders.");
      return;
    }

    if (!isCreating && !isEditing) {
      setError("Invalid Purchase Order operation. Please reopen the order.");
      return;
    }

    const validationMessage = validateForm();

    if (validationMessage) {
      setError(validationMessage);
      return;
    }

    setSaving(true);

    try {
      const items = calculatedItems.map((item) => ({
        productId: item.productId ? Number(item.productId) : null,
        itemDescription: item.itemDescription,
        uom: item.uom,
        quantity: number(item.quantity),
        unitPrice: number(item.unitPrice),
        discountAmount: number(item.discountAmount),
        taxRate: number(item.taxRate),
        taxAmount: number(item.taxAmount),
        lineTotal: number(item.lineTotal),
        remarks: item.remarks,
      }));

      const payload = {
        sourceType: form.sourceType,
        supplierId: form.supplierId ? Number(form.supplierId) : null,
        purchaseQuotationId: form.purchaseQuotationId
          ? Number(form.purchaseQuotationId)
          : null,
        orderDate: form.orderDate,
        expectedDeliveryDate: form.expectedDeliveryDate || null,
        status: form.status,
        currencyCode: form.currencyCode,
        exchangeRate: number(form.exchangeRate),
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        grandTotal: totals.grandTotal,
        termsConditions: form.termsConditions,
        remarks: form.remarks || form.memo,
        items,
      };

      const url = isEditing
        ? `${API_URL}/${selectedOrder.purchaseOrderId}`
        : API_URL;

      const response = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          getErrorMessage(data, "Unable to save purchase order."),
        );
      }

      const savedId =
        data.purchaseOrder?.purchase_order_id ??
        data.purchaseOrder?.purchaseOrderId ??
        data.purchase_order_id ??
        data.purchaseOrderId ??
        data.id ??
        selectedOrder?.purchaseOrderId;

      setSuccess(
        isEditing
          ? "Purchase Order updated successfully."
          : "Purchase Order created successfully.",
      );

      await loadOrders();

      if (savedId) {
        await openOrder(savedId, "view");
      } else {
        backToList();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // --------------------------------------------------
  // DELETE PURCHASE ORDER
  // --------------------------------------------------

  const deleteOrder = async (order) => {
    if (!canDelete) {
      setError("You do not have permission to delete Purchase Orders.");
      return;
    }

    const id = order.purchase_order_id ?? order.purchaseOrderId;

    if (
      !window.confirm(
        `Are you sure you want to delete Purchase Order ${order.purchase_order_number || order.purchaseOrderNumber}?`,
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        throw new Error(
          getErrorMessage(data, "Unable to delete purchase order."),
        );
      }

      setSuccess("Purchase Order deleted successfully.");
      await loadOrders();
    } catch (err) {
      setError(err.message);
    }
  };

  // --------------------------------------------------
  // PRINT PURCHASE ORDER REPORT
  // --------------------------------------------------

  const printReport = (order = null) => {
    const currentOrder = order || selectedOrder;

    if (!currentOrder) {
      setError("Please select a Purchase Order first.");
      return;
    }

    const items = currentOrder.items || [];

    const escapeHtml = (value) =>
      String(value ?? "").replace(
        /[&<>"']/g,
        (character) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;",
          })[character],
      );

    const rows = items
      .map(
        (item, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${escapeHtml(item.itemDescription || item.item_description || "")}</td>
                <td>${escapeHtml(item.uom || "")}</td>
                <td class="right">${number(item.quantity)}</td>
                <td class="right">${money(item.unitPrice ?? item.unit_price)}</td>
                <td class="right">${money(item.discountAmount ?? item.discount_amount)}</td>
                <td class="right">${money(item.taxAmount ?? item.tax_amount)}</td>
                <td class="right">${money(item.lineTotal ?? item.line_total)}</td>
            </tr>
        `,
      )
      .join("");

    const orderNumber = escapeHtml(
      currentOrder.purchaseOrderNumber ||
        currentOrder.purchase_order_number ||
        "",
    );

    const vendor = escapeHtml(
      currentOrder.supplierName || currentOrder.supplier_name || "",
    );

    const orderDate = escapeHtml(
      displayDate(currentOrder.orderDate || currentOrder.order_date),
    );

    const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Purchase Order ${orderNumber}</title>
                <meta charset="UTF-8">

                <style>
                    body {
                        font-family: Arial, sans-serif;
                        color: #222;
                        padding: 30px;
                        font-size: 13px;
                    }

                    h1 {
                        margin-bottom: 5px;
                    }

                    .muted {
                        color: #666;
                    }

                    .header {
                        display: flex;
                        justify-content: space-between;
                        border-bottom: 2px solid #222;
                        padding-bottom: 18px;
                        margin-bottom: 20px;
                    }

                    .details {
                        display: grid;
                        grid-template-columns: 1fr 1fr;
                        gap: 12px;
                        margin-bottom: 25px;
                    }

                    table {
                        width: 100%;
                        border-collapse: collapse;
                        margin-top: 20px;
                    }

                    th, td {
                        border: 1px solid #ccc;
                        padding: 9px;
                        font-size: 12px;
                    }

                    th {
                        background: #eee;
                        text-align: left;
                    }

                    .right {
                        text-align: right;
                    }

                    .totals {
                        margin: 20px 0 0 auto;
                        width: 300px;
                    }

                    .totals div {
                        display: flex;
                        justify-content: space-between;
                        padding: 7px;
                        border-bottom: 1px solid #ddd;
                    }

                    .grand {
                        font-weight: bold;
                        font-size: 16px;
                    }

                    @media print {
                        body {
                            padding: 0;
                        }

                        thead {
                            display: table-header-group;
                        }

                        tr {
                            page-break-inside: avoid;
                        }
                    }
                </style>
            </head>

            <body>
                <div class="header">
                    <div>
                        <h1>Purchase Order</h1>
                        <div class="muted">Purchase Order Report</div>
                    </div>

                    <div>
                        <strong>${orderNumber}</strong><br>
                        <span>${orderDate}</span>
                    </div>
                </div>

                <div class="details">
                    <div><strong>Vendor:</strong> ${vendor}</div>
                    <div><strong>Status:</strong> ${escapeHtml(currentOrder.status || "")}</div>
                    <div><strong>Location:</strong> ${escapeHtml(currentOrder.locationName || currentOrder.location_name || "Finish Goods Store")}</div>
                    <div><strong>Currency:</strong> ${escapeHtml(currentOrder.currencyCode || currentOrder.currency_code || "PKR")}</div>
                    <div><strong>Expected Delivery:</strong> ${escapeHtml(displayDate(currentOrder.expectedDeliveryDate || currentOrder.expected_delivery_date))}</div>
                    <div><strong>Created From:</strong> ${escapeHtml(currentOrder.quotationNumber || currentOrder.quotation_number || "-")}</div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Item Description</th>
                            <th>UOM</th>
                            <th>Quantity</th>
                            <th>Unit Price</th>
                            <th>Discount</th>
                            <th>Tax</th>
                            <th>Gross Amount</th>
                        </tr>
                    </thead>

                    <tbody>
                        ${rows}
                    </tbody>
                </table>

                <div class="totals">
                    <div>
                        <span>Subtotal</span>
                        <strong>${money(currentOrder.subtotal)}</strong>
                    </div>

                    <div>
                        <span>Discount</span>
                        <strong>${money(currentOrder.discount_amount)}</strong>
                    </div>

                    <div>
                        <span>Tax Amount</span>
                        <strong>${money(currentOrder.tax_amount)}</strong>
                    </div>

                    <div class="grand">
                        <span>Gross Amount</span>
                        <strong>${money(currentOrder.grand_total)}</strong>
                    </div>
                </div>

                <p style="margin-top:35px">
                    <strong>Terms & Conditions</strong>
                </p>

                <p>${escapeHtml(currentOrder.termsConditions || currentOrder.terms_conditions || "")}</p>

                <p style="margin-top:35px">
                    <strong>Remarks</strong>
                </p>

                <p>${escapeHtml(currentOrder.remarks || "")}</p>
            </body>
            </html>
        `;

    const iframe = document.createElement("iframe");

    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    iframe.style.right = "0";
    iframe.style.bottom = "0";

    document.body.appendChild(iframe);

    const printDocument = iframe.contentWindow.document;

    printDocument.open();
    printDocument.write(html);
    printDocument.close();

    iframe.onload = () => {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();

      setTimeout(() => {
        iframe.remove();
      }, 1000);
    };
  };

  // --------------------------------------------------
  // FORM DISPLAY VALUES
  // --------------------------------------------------

  const isReadOnly = mode === "view";
  const isNew = mode === "create";

  // A create-only user must also be allowed to add/remove
  // transaction lines while creating a new Purchase Order.
  const canModifyCurrentForm = isNew ? canCreate : canUpdate;

  const locked = isReadOnly || !canModifyCurrentForm;

  const orderNumber = selectedOrder?.purchaseOrderNumber || "TO BE GENERATED";

  const eligibleQuotations = quotations.filter((quotation) => {
    const status = String(quotation.status || "").toUpperCase();

    return (
      status === "APPROVED" &&
      !quotation.converted_to_order &&
      !quotation.purchase_order_id
    );
  });

  const handleAddKey = (event) => {
    if (event.key === "Enter") {
      event.preventDefault(); // Enter adds the item; it never saves the order
      addItem();
    }
  };

  const newItemPreview = calculateItem({
    ...newItem,
    quantity: String(number(newItem.quantity)),
    unitPrice: String(number(newItem.unitPrice)),
  });

  const totalQuantity = form.items.reduce(
    (sum, item) => sum + number(item.quantity),
    0,
  );

  // --------------------------------------------------
  // PERMISSION LOADING
  // --------------------------------------------------

  if (permissionsLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          Checking permissions...
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // ACCESS DENIED
  // --------------------------------------------------

  if (!canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
          <Lock className="mx-auto h-12 w-12 text-red-500" />

          <h1 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
            Access Denied
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {error ||
              "You do not have permission to view Purchase Orders. Please contact your administrator if you need access."}
          </p>
        </div>
      </div>
    );
  }

  // --------------------------------------------------
  // TABLE CELL RENDERERS
  // --------------------------------------------------

  const itemCellRenderers = {
    itemName: (item) => (
      <span className="font-semibold text-slate-800 dark:text-slate-100">
        {item.itemDescription || "-"}
      </span>
    ),
    description: (item, index) => (
      <input
        disabled={locked}
        value={item.itemDescription}
        onChange={(event) =>
          updateItem(index, "itemDescription", event.target.value)
        }
        className={`${tableInputClass} min-w-[180px]`}
      />
    ),
    balance: (item) => (
      <input
        disabled
        value={item.itemBalance}
        className={`${tableInputClass} min-w-[80px]`}
      />
    ),
    uom: (item, index) => (
      <input
        disabled={locked}
        value={item.uom}
        onChange={(event) => updateItem(index, "uom", event.target.value)}
        className={`${tableInputClass} min-w-[80px]`}
      />
    ),
    quantity: (item, index) => (
      <input
        type="number"
        min="1"
        step="any"
        disabled={locked}
        value={item.quantity}
        onChange={(event) => updateItem(index, "quantity", event.target.value)}
        className={`${tableInputClass} min-w-[100px]`}
      />
    ),
    retailPrice: (item) => (
      <input
        disabled
        value={item.retailPrice}
        className={`${tableInputClass} min-w-[100px]`}
      />
    ),
    discountPercent: (item, index) => (
      <input
        type="number"
        min="0"
        max="100"
        disabled={locked}
        value={item.discountPercent}
        onChange={(event) =>
          updateItem(index, "discountPercent", event.target.value)
        }
        className={`${tableInputClass} min-w-[90px]`}
      />
    ),
    unitPrice: (item, index) => (
      <input
        type="number"
        min="0"
        step="any"
        disabled={locked}
        value={item.unitPrice}
        onChange={(event) => updateItem(index, "unitPrice", event.target.value)}
        className={`${tableInputClass} min-w-[110px]`}
      />
    ),
    amount: (item) => (
      <span className="whitespace-nowrap text-slate-700 dark:text-slate-200">
        {money(number(item.quantity) * number(item.unitPrice))}
      </span>
    ),
    taxCode: (item) => (
      <span className="text-slate-600 dark:text-slate-300">
        {item.taxCode || "-"}
      </span>
    ),
    taxAmount: (item) => (
      <span className="whitespace-nowrap text-slate-700 dark:text-slate-200">
        {money(item.taxAmount)}
      </span>
    ),
    grossAmount: (item) => (
      <span className="whitespace-nowrap font-bold text-slate-900 dark:text-white">
        {money(item.lineTotal)}
      </span>
    ),
    memo: (item, index) => (
      <input
        disabled={locked}
        value={item.remarks}
        onChange={(event) => updateItem(index, "remarks", event.target.value)}
        className={`${tableInputClass} min-w-[140px]`}
      />
    ),
    weight: (item) => (
      <span className="text-slate-600 dark:text-slate-300">
        {item.itemWeight || "-"}
      </span>
    ),
    action: (item, index) =>
      !locked ? (
        <button
          type="button"
          onClick={() => removeItem(index)}
          className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
        >
          <Trash2 size={14} />
          Remove
        </button>
      ) : null,
  };

  const rightAlignedItemColumns = new Set([
    "balance",
    "amount",
    "taxAmount",
    "grossAmount",
  ]);

  const visibleItemColumns = ITEM_COLUMNS.filter(
    (column) => itemCols.visible[column.key],
  );

  // --------------------------------------------------
  // MAIN PAGE
  // --------------------------------------------------

  return (
    <div className={`purchase-orders-page min-h-screen space-y-6 ${screen === "form" ? "-mx-4 -my-5 sm:-mx-6 sm:-my-7 xl:-mx-9 xl:-my-8 p-2 sm:p-3 lg:p-4 w-auto max-w-none text-slate-800 dark:text-slate-100" : "erp-listing-bg p-4 sm:p-6 lg:p-8 text-slate-800 dark:text-slate-100 dark:bg-slate-950"}`}>
      <style jsx global>{`
        .purchase-orders-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .purchase-orders-page,
        .dark .purchase-orders-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(30, 64, 175, 0.14),
              transparent 28rem
            ),
            #020617;
          color-scheme: dark;
        }
      `}</style>

      {/* PAGE HEADER (list screen only) */}
      {screen === "list" && (
        <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              Purchase Management
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Purchase Orders
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Manage purchase orders and supplier commitments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={loadOrders}
              className={secondaryButton}
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={startCreate}
                className={primaryButton}
              >
                <Plus size={18} />
                Create Purchase Order
              </button>
            )}
          </div>
        </div>
      )}

      {/* FEEDBACK */}
      {success && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 size={17} />
            {success}
          </span>
          <button type="button" onClick={() => setSuccess("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold dark:bg-red-900/70">
            !
          </span>
          <div className="flex-1 pt-1">{error}</div>
          <button type="button" onClick={() => setError("")}>
            <X size={17} />
          </button>
        </div>
      )}

      {/* ===================== LIST SCREEN ===================== */}
      {screen === "list" && (
        <>
          {/* SUMMARY CARDS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Total Orders
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  <ShoppingCart size={20} />
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {orders.length}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Recorded purchase orders
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Draft
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <FileText size={20} />
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {orders.filter((order) => order.status === "DRAFT").length}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Not yet approved
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Approved
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CheckCircle2 size={20} />
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-300">
                {orders.filter((order) => order.status === "APPROVED").length}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Ready for item receipt
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Closed
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                  <Package size={20} />
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-indigo-700 dark:text-indigo-300">
                {orders.filter((order) => order.status === "CLOSED").length}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Completed orders
              </p>
            </div>
          </div>

          {/* PURCHASE ORDER REGISTER */}
          <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Purchase Order Register
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  View, edit and print purchase orders.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  {orders.length} records
                </span>

                <ColumnToggle columns={ORDER_COLUMNS} state={orderCols} />
              </div>
            </div>

            <div className="flex flex-col gap-2 border-b border-slate-100 p-4 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search orders..."
                  className={`${inputClass} pl-9 sm:w-72`}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={`${inputClass} sm:w-48`}
              >
                <option value="ALL">All Statuses</option>

                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 p-16">
                <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Loading purchase orders...
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto [scrollbar-width:thin]">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      {orderCols.visible.number && (
                        <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                          Transaction Number
                        </th>
                      )}
                      {orderCols.visible.date && (
                        <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                          Date
                        </th>
                      )}
                      {orderCols.visible.vendor && (
                        <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                          Vendor
                        </th>
                      )}
                      {orderCols.visible.location && (
                        <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                          Location
                        </th>
                      )}
                      {orderCols.visible.status && (
                        <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                          Status
                        </th>
                      )}
                      {orderCols.visible.createdFrom && (
                        <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                          Created From
                        </th>
                      )}
                      {orderCols.visible.documentStatus && (
                        <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                          Document Status
                        </th>
                      )}
                      {orderCols.visible.actions && (
                        <th className="px-5 py-4 text-center font-bold text-slate-500 dark:text-slate-300">
                          Actions
                        </th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredOrders.map((order) => {
                      const id =
                        order.purchase_order_id ?? order.purchaseOrderId;

                      const transactionNumber =
                        order.purchase_order_number ||
                        order.purchaseOrderNumber ||
                        "-";

                      return (
                        <tr
                          key={id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          {orderCols.visible.number && (
                            <td className="whitespace-nowrap px-5 py-4">
                              <button
                                type="button"
                                onClick={() => startView(order)}
                                className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                              >
                                {transactionNumber}
                              </button>
                            </td>
                          )}

                          {orderCols.visible.date && (
                            <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                              {displayDate(order.order_date || order.orderDate)}
                            </td>
                          )}

                          {orderCols.visible.vendor && (
                            <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800 dark:text-slate-100">
                              {order.supplier_name || order.supplierName || "-"}
                            </td>
                          )}

                          {orderCols.visible.location && (
                            <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                              {order.location_name ||
                                order.locationName ||
                                "Finish Goods Store"}
                            </td>
                          )}

                          {orderCols.visible.status && (
                            <td className="whitespace-nowrap px-5 py-4">
                              <span
                                className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${statusStyle(order.status)}`}
                              >
                                <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
                                {order.status}
                              </span>
                            </td>
                          )}

                          {orderCols.visible.createdFrom && (
                            <td className="whitespace-nowrap px-5 py-4">
                              {order.quotation_number ||
                              order.quotationNumber ||
                              order.rfq_number ? (
                                <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                  {order.quotation_number ||
                                    order.quotationNumber ||
                                    order.rfq_number}
                                </span>
                              ) : (
                                <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                                  Manual
                                </span>
                              )}
                            </td>
                          )}

                          {orderCols.visible.documentStatus && (
                            <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                              {getDocumentStatus(order)}
                            </td>
                          )}

                          {orderCols.visible.actions && (
                            <td className="whitespace-nowrap px-5 py-4">
                              <div className="flex items-center justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => startView(order)}
                                  className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                                >
                                  View
                                </button>

                                {canUpdate && (
                                  <button
                                    type="button"
                                    onClick={() => startEdit(order)}
                                    className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                                  >
                                    Edit
                                  </button>
                                )}

                                    {canDelete && (
                                      <button
                                        type="button"
                                        onClick={() => deleteOrder(order)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
                                      >
                                        <Trash2 size={14} />
                                        Delete
                                      </button>
                                    )}
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}

                    {!filteredOrders.length && (
                      <tr>
                        <td
                          colSpan={orderCols.count}
                          className="px-6 py-16 text-center"
                        >
                          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                            <ClipboardList size={26} />
                          </div>
                          <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                            No Purchase Orders Found
                          </p>
                          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                            Create a Purchase Order manually or convert an
                            approved Purchase Quotation.
                          </p>
                          {canCreate && (
                            <button
                              type="button"
                              onClick={startCreate}
                              className={`${primaryButton} mt-4`}
                            >
                              <Plus size={16} />
                              Create Purchase Order
                            </button>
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
                Showing {filteredOrders.length} of {orders.length} purchase
                order
                {orders.length === 1 ? "" : "s"}
              </span>
              <span>Amounts displayed in PKR format.</span>
            </div>
          </section>
        </>
      )}

      {/* ===================== FORM SCREEN ===================== */}
      {screen === "form" && (
        <div className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
          {/* CARD HEADER */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                {isNew ? (
                  <Plus size={24} />
                ) : mode === "edit" ? (
                  <Pencil size={22} />
                ) : (
                  <ShoppingCart size={22} />
                )}
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {isNew
                    ? "Create Purchase Order"
                    : `Purchase Order ${orderNumber}`}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {isNew
                    ? "Enter the order details and add your products."
                    : `${getDocumentStatus(selectedOrder || {})} Â· ${isReadOnly ? "View mode" : "Edit mode"}`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-2 text-xs font-bold ${statusStyle(form.status)}`}
              >
                <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
                {form.status}
              </span>

              {mode === "view" && canUpdate && (
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className={secondaryButton}
                >
                  <Pencil size={16} />
                  Edit
                </button>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={backToList}
                className={secondaryButton}
              >
                {isReadOnly ? "Back" : "Cancel"}
              </button>
            </div>
          </div>

          {/* 01 ORDER INFORMATION */}
          <section>
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-sm font-extrabold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                01
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Order Information
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Transaction number, vendor, dates, currency and reference
                  details.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {/* QUOTATION CONVERSION */}
              {isNew && canCreate && (
                <div className="md:col-span-2 xl:col-span-3">
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                    <div className="mb-3 flex items-center gap-2 font-bold text-indigo-800 dark:text-indigo-300">
                      <FilePlus2 size={18} />
                      Create Purchase Order From
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div>
                        <label className={labelClass}>Source</label>

                        <select
                          value={form.sourceType}
                          onChange={(event) => {
                            const value = event.target.value;

                            setForm((current) => ({
                              ...current,
                              sourceType: value,
                              purchaseQuotationId: "",
                              supplierId: "",
                              items: [],
                            }));
                          }}
                          className={inputClass}
                        >
                          <option value="MANUAL">Manual Purchase Order</option>
                          <option value="QUOTATION">Purchase Quotation</option>
                        </select>
                      </div>

                      {form.sourceType === "QUOTATION" && (
                        <div>
                          <label className={labelClass}>
                            Approved Purchase Quotation
                          </label>

                          <select
                            value={form.purchaseQuotationId}
                            onChange={(event) => {
                              const id = event.target.value;

                              updateForm("purchaseQuotationId", id);

                              if (id) {
                                loadQuotation(id);
                              }
                            }}
                            className={inputClass}
                          >
                            <option value="">Select Purchase Quotation</option>

                            {eligibleQuotations.map((quotation) => {
                              const id =
                                quotation.purchase_quotation_id ?? quotation.id;

                              return (
                                <option key={id} value={id}>
                                  {quotation.quotation_number ||
                                    quotation.transaction_number ||
                                    `Quotation ${id}`}
                                  {" â€” "}
                                  {quotation.supplier_name || ""}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      )}
                    </div>

                    {form.sourceType === "QUOTATION" && (
                      <p className="mt-2 text-xs text-indigo-700 dark:text-indigo-300">
                        Selecting an approved quotation imports its vendor,
                        items, quantities, prices, discounts and taxes.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className={labelClass}>Transaction No</label>
                <input
                  value={orderNumber}
                  readOnly
                  className={readOnlyInputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Status</label>
                <select
                  disabled={locked}
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  className={inputClass}
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Transaction Date</label>
                <input
                  type="date"
                  disabled={locked}
                  value={form.orderDate}
                  onChange={(event) =>
                    updateForm("orderDate", event.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Vendor</label>
                <select
                  disabled={locked || form.sourceType === "QUOTATION"}
                  value={form.supplierId}
                  onChange={(event) =>
                    updateForm("supplierId", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Select Vendor</option>

                  {suppliers.map((supplier) => {
                    const id = supplier.supplier_id ?? supplier.id;

                    return (
                      <option key={id} value={id}>
                        {supplier.supplier_name ||
                          supplier.name ||
                          supplier.supplier_code ||
                          `Supplier ${id}`}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className={labelClass}>Subsidiary</label>
                <input
                  value="Goldenlake Integrated Solutions"
                  readOnly
                  className={readOnlyInputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Location</label>
                <input
                  value={form.locationName}
                  readOnly
                  className={readOnlyInputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Department</label>
                <input
                  disabled={locked}
                  value={form.department}
                  onChange={(event) =>
                    updateForm("department", event.target.value)
                  }
                  placeholder="Department"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Class</label>
                <input
                  disabled={locked}
                  value={form.className}
                  onChange={(event) =>
                    updateForm("className", event.target.value)
                  }
                  placeholder="Class"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Project</label>
                <input
                  disabled={locked}
                  value={form.project}
                  onChange={(event) =>
                    updateForm("project", event.target.value)
                  }
                  placeholder="Project"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Payment Terms</label>
                <input
                  disabled={locked}
                  value={form.paymentTerms}
                  onChange={(event) =>
                    updateForm("paymentTerms", event.target.value)
                  }
                  placeholder="e.g. 7 days, 30 days"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Expected Delivery Date</label>
                <input
                  type="date"
                  disabled={locked}
                  value={form.expectedDeliveryDate || ""}
                  onChange={(event) =>
                    updateForm("expectedDeliveryDate", event.target.value)
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Reference No</label>
                <input
                  disabled={locked}
                  value={form.referenceNo}
                  onChange={(event) =>
                    updateForm("referenceNo", event.target.value)
                  }
                  placeholder="Reference number"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Currency</label>
                <select
                  disabled={locked || form.sourceType === "QUOTATION"}
                  value={form.currencyCode}
                  onChange={(event) =>
                    updateForm("currencyCode", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="PKR">PKR - Pakistani Rupee</option>
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="GBP">GBP - British Pound</option>
                </select>
              </div>

              <div>
                <label className={labelClass}>Exchange Rate</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  disabled={locked || form.sourceType === "QUOTATION"}
                  value={form.exchangeRate}
                  onChange={(event) =>
                    updateForm("exchangeRate", event.target.value)
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 02 ORDER ITEMS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-sm font-extrabold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                02
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Order Items
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select a product, enter its details, then press Enter or click
                  Add.
                </p>
              </div>
            </div>

            {/* QUICK ADD BAR */}
            {!isReadOnly && canModifyCurrentForm && (
              <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-12 xl:items-end">
                  <div className="col-span-2 xl:col-span-4">
                    <label className={labelClass}>Item / Product *</label>
                    <select
                      value={newItem.productId}
                      onChange={(event) => selectNewProduct(event.target.value)}
                      onKeyDown={handleAddKey}
                      className={inputClass}
                    >
                      <option value="">Select Product</option>

                      {products.map((product) => {
                        const id = product.product_id ?? product.id;

                        return (
                          <option key={id} value={id}>
                            {product.sku ? `${product.sku} - ` : ""}
                            {product.product_name ||
                              product.name ||
                              `Product ${id}`}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="col-span-2 xl:col-span-4">
                    <label className={labelClass}>Item Description *</label>
                    <input
                      value={newItem.itemDescription}
                      onChange={(event) =>
                        updateNewItem("itemDescription", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      placeholder="Enter item description"
                      className={inputClass}
                    />
                  </div>

                  <div className="xl:col-span-2">
                    <label className={labelClass}>Quantity *</label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={newItem.quantity}
                      onChange={(event) =>
                        updateNewItem("quantity", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      className={inputClass}
                    />
                  </div>

                  <div className="xl:col-span-2">
                    <label className={labelClass}>UOM</label>
                    <input
                      value={newItem.uom}
                      onChange={(event) =>
                        updateNewItem("uom", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      className={inputClass}
                    />
                  </div>

                  <div className="xl:col-span-2">
                    <label className={labelClass}>Retail Price</label>
                    <input
                      type="number"
                      min="0"
                      value={newItem.retailPrice}
                      onChange={(event) =>
                        updateNewItem("retailPrice", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      className={inputClass}
                    />
                  </div>

                  <div className="xl:col-span-2">
                    <label className={labelClass}>Discount %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={newItem.discountPercent}
                      onChange={(event) =>
                        updateNewItem("discountPercent", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      className={inputClass}
                    />
                  </div>

                  <div className="xl:col-span-2">
                    <label className={labelClass}>Unit Price *</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={newItem.unitPrice}
                      onChange={(event) =>
                        updateNewItem("unitPrice", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      className={inputClass}
                    />
                  </div>

                  <div className="xl:col-span-2">
                    <label className={labelClass}>Tax Rate %</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={newItem.taxRate}
                      onChange={(event) =>
                        updateNewItem("taxRate", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      className={inputClass}
                    />
                  </div>

                  <div className="xl:col-span-2">
                    <label className={labelClass}>Line Total</label>
                    <div className="flex h-[42px] items-center justify-end rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                      {money(newItemPreview.lineTotal)}
                    </div>
                  </div>

                  <div className="col-span-2 xl:col-span-2">
                    <button
                      type="button"
                      onClick={addItem}
                      className={`${primaryButton} h-[42px] w-full`}
                    >
                      <PlusCircle size={17} />
                      Add
                    </button>
                  </div>

                  <div className="col-span-2 xl:col-span-12">
                    <label className={labelClass}>Line Memo</label>
                    <input
                      value={newItem.remarks}
                      onChange={(event) =>
                        updateNewItem("remarks", event.target.value)
                      }
                      onKeyDown={handleAddKey}
                      placeholder="Optional item memo"
                      className={inputClass}
                    />
                  </div>
                </div>

                {itemError && (
                  <p className="mt-3 text-sm font-medium text-red-600 dark:text-red-400">
                    {itemError}
                  </p>
                )}
              </div>
            )}

            {/* ITEMS TOOLBAR */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {form.items.length} item{form.items.length === 1 ? "" : "s"}{" "}
                added
                {" Â· "}
                Total quantity {formatNumber(totalQuantity)}
              </p>

              <ColumnToggle columns={ITEM_COLUMNS} state={itemCols} />
            </div>

            {/* ITEMS TABLE */}
            <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {visibleItemColumns.map((column) => (
                      <th
                        key={column.key}
                        className={`whitespace-nowrap px-4 py-3 font-bold text-slate-500 dark:text-slate-300 ${
                          rightAlignedItemColumns.has(column.key)
                            ? "text-right"
                            : column.key === "action"
                              ? "text-center"
                              : "text-left"
                        }`}
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {calculatedItems.map((item, index) => (
                    <tr
                      key={index}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      {visibleItemColumns.map((column) => (
                        <td
                          key={column.key}
                          className={`px-3 py-3 ${
                            rightAlignedItemColumns.has(column.key)
                              ? "text-right"
                              : column.key === "action"
                                ? "text-center"
                                : ""
                          }`}
                        >
                          {itemCellRenderers[column.key](item, index)}
                        </td>
                      ))}
                    </tr>
                  ))}

                  {!form.items.length && (
                    <tr>
                      <td
                        colSpan={visibleItemColumns.length}
                        className="px-4 py-12 text-center"
                      >
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                          <Package size={24} />
                        </div>
                        <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                          No items added
                        </p>
                        <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                          Select a product above and click Add.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* 03 TERMS, NOTES AND SUMMARY */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-sm font-extrabold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                03
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Terms, Notes and Summary
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add terms and remarks, then review the order totals.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
              <div className="space-y-4">
                <div>
                  <label className={labelClass}>Terms & Conditions</label>
                  <textarea
                    disabled={locked}
                    rows={4}
                    value={form.termsConditions}
                    onChange={(event) =>
                      updateForm("termsConditions", event.target.value)
                    }
                    placeholder="Enter terms and conditions..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Memo / Remarks</label>
                  <textarea
                    disabled={locked}
                    rows={4}
                    value={form.remarks}
                    onChange={(event) =>
                      updateForm("remarks", event.target.value)
                    }
                    placeholder="Enter memo or remarks..."
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="h-fit rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Order Summary
                  </h4>
                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    {form.currencyCode}
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {money(totals.subtotal)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Discount</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      -{money(totals.discountAmount)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Tax Amount</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      +{money(totals.taxAmount)}
                    </span>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Gross Amount
                      </span>
                      <span className="text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                        {money(totals.grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 04 RELATED INFORMATION (existing orders only) */}
          {!isNew && (
            <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-sm font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  04
                </span>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">
                    Related Information
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedOrder?.quotationNumber
                      ? `Created from Purchase Quotation ${selectedOrder.quotationNumber}.`
                      : "No related purchase quotation is linked to this order."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Created At
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                    {selectedOrder?.created_at
                      ? new Date(selectedOrder.created_at).toLocaleString()
                      : "-"}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Updated At
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                    {selectedOrder?.updated_at
                      ? new Date(selectedOrder.updated_at).toLocaleString()
                      : "-"}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Created From
                  </p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-100">
                    {selectedOrder?.quotationNumber || "-"}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {isReadOnly
                ? "Read-only purchase order record."
                : "Fields marked with * are required."}
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={backToList}
                className={secondaryButton}
              >
                <ArrowLeft size={16} />
                {isReadOnly ? "Back" : "Cancel"}
              </button>

              {!isNew && (
                <button
                  type="button"
                  onClick={() => printReport()}
                  className={secondaryButton}
                >
                  <FileText size={16} />
                  Report
                </button>
              )}

              {!isReadOnly && canModifyCurrentForm && (
                <button
                  type="button"
                  onClick={saveOrder}
                  disabled={saving}
                  className={`${primaryButton} min-w-[190px]`}
                >
                  {saving ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      {isNew ? "Create Purchase Order" : "Save"}
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LOADING OVERLAY */}
      {detailLoading && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Loading purchase order...
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function formatNumber(value) {
  const number = Number(value || 0);

  return number.toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
