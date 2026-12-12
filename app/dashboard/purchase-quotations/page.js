"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  RefreshCw,
  Search,
  FileText,
  X,
  Save,
  ShoppingCart,
  ClipboardList,
  AlertCircle,
  CheckCircle2,
  Package,
  ArrowLeft,
  Download,
  Building2,
  CircleDollarSign,
} from "lucide-react";

const API_URL = "/api/purchase-quotations";

const STATUS_OPTIONS = [
  "DRAFT",
  "PENDING",
  "APPROVED",
  "REJECTED",
  "CONVERTED",
  "CANCELLED",
];

const CURRENCIES = [
  { value: "PKR", label: "PKR - Pakistani Rupee" },
  { value: "USD", label: "USD - US Dollar" },
  { value: "EUR", label: "EUR - Euro" },
  { value: "GBP", label: "GBP - British Pound" },
  { value: "AED", label: "AED - UAE Dirham" },
  { value: "SAR", label: "SAR - Saudi Riyal" },
];

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10 dark:disabled:bg-slate-800/60";

const readonlyInputClass = inputClass.replace("bg-white", "bg-slate-100");

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const indigoButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60";

function today() {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

  return localDate.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return "—";

  const raw = String(value).slice(0, 10);
  const parts = raw.split("-");

  if (parts.length === 3) {
    const [year, month, day] = parts.map(Number);

    if (year && month && day) {
      return new Date(year, month - 1, day).toLocaleDateString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return raw;

  return date.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(value, currency = "PKR") {
  const amount = Number(value || 0);

  try {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: currency || "PKR",
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${currency || "PKR"} ${
      Number.isFinite(amount) ? amount.toFixed(2) : "0"
    }`;
  }
}

function calculateLine(item) {
  const quantity = Number(item.quantity || 0);
  const price = Number(item.unitPrice || 0);
  const discount = Number(item.discountAmount || 0);
  const taxRate = Number(item.taxRate || 0);

  const gross = quantity * price;
  const taxable = Math.max(0, gross - discount);
  const tax = taxable * (taxRate / 100);

  return {
    ...item,
    gross,
    taxable,
    taxAmount: tax,
    lineTotal: taxable + tax,
  };
}

function statusClass(status) {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30";

    case "REJECTED":
    case "CANCELLED":
      return "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30";

    case "CONVERTED":
      return "bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-500/30";

    case "PENDING":
      return "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30";

    default:
      return "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30";
  }
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusClass(
        status,
      )}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {String(status || "DRAFT").replaceAll("_", " ")}
    </span>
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
    <div className={`min-w-0 ${className}`}>
      <label className={labelClass}>{label}</label>
      {children}
    </div>
  );
}

function emptyForm(sourceType = "MANUAL") {
  return {
    sourceType,
    supplierId: "",
    rfqId: "",
    rfqVendorId: "",
    quotationDate: today(),
    validUntil: "",
    status: "DRAFT",
    currencyCode: "PKR",
    exchangeRate: "1",
    termsConditions: "",
    remarks: "",
    items: [],
  };
}

function normalizeQuotationItem(item) {
  return {
    purchaseQuotationItemId: item.purchase_quotation_item_id || null,
    productId: item.product_id || null,
    rfqItemId: item.rfq_item_id || null,
    sku: item.sku || "",
    productName: item.product_name || "",
    itemDescription: item.item_description || "",
    uom: item.uom || "",
    quantity: Number(item.quantity || 0),
    unitPrice: Number(item.unit_price || 0),
    discountAmount: Number(item.discount_amount || 0),
    taxRate: Number(item.tax_rate || 0),
    taxAmount: Number(item.tax_amount || 0),
    lineTotal: Number(item.line_total || 0),
    remarks: item.remarks || "",
  };
}

function getErrorMessage(data, fallback) {
  return data?.message || data?.error || data?.details || fallback;
}

export default function PurchaseQuotationsPage() {
  const [quotations, setQuotations] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [rfqOptions, setRfqOptions] = useState([]);

  const [permissions, setPermissions] = useState({
    canView: false,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  });

  const [permissionLoaded, setPermissionLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [formOpen, setFormOpen] = useState(false);
  const [viewOnly, setViewOnly] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [form, setForm] = useState(emptyForm());

  const [selectedProductId, setSelectedProductId] = useState("");
  const [newQuantity, setNewQuantity] = useState("1");
  const [newPrice, setNewPrice] = useState("0");

  const loadData = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);

    setError("");

    try {
      const response = await fetch(API_URL, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Could not load purchase quotations."),
        );
      }

      setQuotations(Array.isArray(data.quotations) ? data.quotations : []);

      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);

      setProducts(Array.isArray(data.products) ? data.products : []);

      setRfqOptions(Array.isArray(data.rfqOptions) ? data.rfqOptions : []);

      setPermissions({
        // A successful API response means requirePermission()
        // has already approved access to this page.
        canView: response.ok && data.success === true,

        canCreate: Boolean(data.permissions?.canCreate),
        canUpdate: Boolean(data.permissions?.canUpdate),
        canDelete: Boolean(data.permissions?.canDelete),
      });

      setPermissionLoaded(true);
    } catch (err) {
      setError(err.message || "Could not load data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadData]);

  const filteredQuotations = useMemo(() => {
    const term = search.trim().toLowerCase();

    return quotations.filter((quotation) => {
      const matchesSearch =
        !term ||
        String(quotation.quotation_number || "")
          .toLowerCase()
          .includes(term) ||
        String(quotation.supplier_name || "")
          .toLowerCase()
          .includes(term) ||
        String(quotation.rfq_number || "")
          .toLowerCase()
          .includes(term);

      const matchesStatus =
        statusFilter === "ALL" || quotation.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [quotations, search, statusFilter]);

  const totals = useMemo(
    () => ({
      count: quotations.length,
      draft: quotations.filter((q) => q.status === "DRAFT").length,
      approved: quotations.filter((q) => q.status === "APPROVED").length,
      amount: quotations.reduce(
        (sum, quotation) => sum + Number(quotation.grand_total || 0),
        0,
      ),
    }),
    [quotations],
  );

  const selectedRfqOption = useMemo(
    () =>
      rfqOptions.find(
        (item) => String(item.rfq_vendor_id) === String(form.rfqVendorId),
      ) || null,
    [rfqOptions, form.rfqVendorId],
  );

  const selectedSupplier = useMemo(
    () =>
      suppliers.find(
        (supplier) => String(supplier.supplier_id) === String(form.supplierId),
      ) || null,
    [suppliers, form.supplierId],
  );

  const calculatedItems = useMemo(
    () => form.items.map(calculateLine),
    [form.items],
  );

  const subtotal = calculatedItems.reduce((sum, item) => sum + item.gross, 0);

  const discountTotal = calculatedItems.reduce(
    (sum, item) => sum + Number(item.discountAmount || 0),
    0,
  );

  const taxTotal = calculatedItems.reduce(
    (sum, item) => sum + item.taxAmount,
    0,
  );

  const grandTotal = calculatedItems.reduce(
    (sum, item) => sum + item.lineTotal,
    0,
  );

  const availableRfqOptions = useMemo(
    () => rfqOptions.filter((item) => Number(item.quote_count || 0) > 0),
    [rfqOptions],
  );

  function updateForm(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function updateItem(index, field, value) {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    }));
  }

  function openCreate(sourceType) {
    if (!permissions.canCreate) {
      setError("You do not have permission to create quotations.");
      return;
    }

    setError("");
    setSuccess("");

    setEditingId(null);
    setViewOnly(false);

    setForm(emptyForm(sourceType));

    setSelectedProductId("");
    setNewQuantity("1");
    setNewPrice("0");

    setFormOpen(true);
  }

  function addManualProduct() {
    if (viewOnly) return;

    const product = products.find(
      (item) => String(item.product_id) === String(selectedProductId),
    );

    if (!product) {
      setError("Select a product first.");
      return;
    }

    if (
      form.items.some(
        (item) => Number(item.productId) === Number(product.product_id),
      )
    ) {
      setError("This product is already in the quotation.");
      return;
    }

    const quantity = Number(newQuantity);
    const price = Number(newPrice);

    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError("Enter a valid quantity greater than zero.");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      setError("Enter a valid unit price.");
      return;
    }

    setForm((current) => ({
      ...current,
      items: [
        ...current.items,
        {
          productId: product.product_id,
          sku: product.sku || "",
          productName: product.product_name || "",
          itemDescription: product.description || product.product_name || "",
          uom: product.uom || "PCS",
          quantity,
          unitPrice: price,
          discountAmount: 0,
          taxRate: 0,
          remarks: "",
        },
      ],
    }));

    setSelectedProductId("");
    setNewQuantity("1");
    setNewPrice("0");
    setError("");
  }

  function removeItem(index) {
    if (viewOnly) return;

    setForm((current) => ({
      ...current,
      items: current.items.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  async function openExisting(id, mode = "edit") {
    setError("");
    setSuccess("");

    if (mode === "edit" && !permissions.canUpdate) {
      setError("You do not have permission to edit quotations.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "Could not load quotation."));
      }

      const quotation = data.quotation;

      if (!quotation) {
        throw new Error("Quotation details were not returned.");
      }

      const items = (quotation.items || []).map(normalizeQuotationItem);

      setForm({
        sourceType: quotation.source_type || "MANUAL",
        supplierId: String(quotation.supplier_id || ""),
        rfqId: quotation.rfq_id ? String(quotation.rfq_id) : "",
        rfqVendorId: quotation.rfq_vendor_id
          ? String(quotation.rfq_vendor_id)
          : "",
        quotationDate: String(quotation.quotation_date || today()).slice(0, 10),
        validUntil: quotation.valid_until
          ? String(quotation.valid_until).slice(0, 10)
          : "",
        status: quotation.status || "DRAFT",
        currencyCode: quotation.currency_code || "PKR",
        exchangeRate: String(quotation.exchange_rate || 1),
        termsConditions: quotation.terms_conditions || "",
        remarks: quotation.remarks || "",
        items,
      });

      setEditingId(id);
      setViewOnly(mode === "view");
      setFormOpen(true);
    } catch (err) {
      setError(err.message || "Could not open quotation.");
    }
  }

  function closeForm() {
    if (saving) return;

    setFormOpen(false);
    setEditingId(null);
    setViewOnly(false);
    setForm(emptyForm());
    setError("");
  }

  function selectRfqSupplier(value) {
    const option = rfqOptions.find(
      (item) => String(item.rfq_vendor_id) === String(value),
    );

    setForm((current) => ({
      ...current,
      rfqVendorId: value,
      rfqId: option ? String(option.rfq_id) : "",
      supplierId: option ? String(option.supplier_id) : "",
      currencyCode: option?.currency_code || current.currencyCode || "PKR",
      validUntil: option?.validity_date
        ? String(option.validity_date).slice(0, 10)
        : current.validUntil,
      termsConditions: option?.payment_terms || current.termsConditions,
      remarks: option?.notes || current.remarks,
    }));
  }

  async function handleSave(event) {
    event.preventDefault();

    if (viewOnly) return;

    if (editingId && !permissions.canUpdate) {
      setError("You do not have permission to update quotations.");
      return;
    }

    if (!editingId && !permissions.canCreate) {
      setError("You do not have permission to create quotations.");
      return;
    }

    setError("");
    setSuccess("");

    if (!form.supplierId) {
      setError("Select a supplier.");
      return;
    }

    if (!form.quotationDate) {
      setError("Select a quotation date.");
      return;
    }

    if (form.validUntil && form.validUntil < form.quotationDate) {
      setError("Valid Until cannot be earlier than the quotation date.");
      return;
    }

    if (!form.currencyCode) {
      setError("Select a currency.");
      return;
    }

    const exchangeRate = Number(form.exchangeRate);

    if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
      setError("Exchange rate must be greater than zero.");
      return;
    }

    if (form.sourceType === "MANUAL" && !form.items.length) {
      setError("Add at least one product.");
      return;
    }

    if (form.sourceType === "RFQ") {
      if (!form.rfqId || !form.rfqVendorId) {
        setError("Select an RFQ and its supplier submission.");
        return;
      }

      if (!selectedRfqOption && !editingId) {
        setError(
          "The selected RFQ supplier submission is unavailable. Refresh and try again.",
        );
        return;
      }

      if (
        selectedRfqOption &&
        Number(selectedRfqOption.quote_count || 0) <= 0 &&
        !editingId
      ) {
        setError("The selected supplier has no submitted quotation lines.");
        return;
      }
    }

    const items = form.items.map((item) => ({
      productId: item.productId,
      purchaseQuotationItemId: item.purchaseQuotationItemId,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      discountAmount: Number(item.discountAmount || 0),
      taxRate: Number(item.taxRate || 0),
      remarks: item.remarks || "",
    }));

    if (form.sourceType === "MANUAL") {
      for (const item of items) {
        if (
          !item.productId ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unitPrice) ||
          item.unitPrice < 0 ||
          !Number.isFinite(item.discountAmount) ||
          item.discountAmount < 0 ||
          !Number.isFinite(item.taxRate) ||
          item.taxRate < 0 ||
          item.taxRate > 100
        ) {
          setError("Check product, quantity, price, discount and tax values.");
          return;
        }

        if (item.discountAmount > item.quantity * item.unitPrice) {
          setError("An item discount cannot exceed its gross amount.");
          return;
        }
      }
    } else if (editingId) {
      for (const item of items) {
        if (
          !item.purchaseQuotationItemId ||
          !Number.isFinite(item.quantity) ||
          item.quantity <= 0 ||
          !Number.isFinite(item.unitPrice) ||
          item.unitPrice < 0 ||
          !Number.isFinite(item.discountAmount) ||
          item.discountAmount < 0 ||
          !Number.isFinite(item.taxRate) ||
          item.taxRate < 0 ||
          item.taxRate > 100
        ) {
          setError("Check the imported RFQ item values.");
          return;
        }

        if (item.discountAmount > item.quantity * item.unitPrice) {
          setError("An item discount cannot exceed its gross amount.");
          return;
        }
      }
    }

    const payload = {
      sourceType: form.sourceType,
      supplierId: Number(form.supplierId),
      rfqId: form.sourceType === "RFQ" ? Number(form.rfqId) : null,
      rfqVendorId: form.sourceType === "RFQ" ? Number(form.rfqVendorId) : null,
      quotationDate: form.quotationDate,
      validUntil: form.validUntil || null,
      status: form.status,
      currencyCode: form.currencyCode,
      exchangeRate,
      termsConditions: form.termsConditions,
      remarks: form.remarks,
      items,
    };

    setSaving(true);

    try {
      const response = await fetch(
        editingId ? `${API_URL}/${editingId}` : API_URL,
        {
          method: editingId ? "PATCH" : "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "Could not save quotation."));
      }

      setSuccess(data.message || "Purchase quotation saved successfully.");

      setFormOpen(false);
      setEditingId(null);
      setViewOnly(false);

      await loadData(false);
    } catch (err) {
      setError(err.message || "Could not save quotation.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(quotation) {
    if (!permissions.canDelete) {
      setError("You do not have permission to delete quotations.");
      return;
    }

    const confirmed = window.confirm(
      `Delete purchase quotation ${quotation.quotation_number}? Only DRAFT quotations can be deleted.`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const id = quotation.purchase_quotation_id;

    setDeletingId(id);

    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(getErrorMessage(data, "Could not delete quotation."));
      }

      setSuccess(data.message || "Quotation deleted successfully.");

      await loadData(false);
    } catch (err) {
      setError(err.message || "Could not delete quotation.");
    } finally {
      setDeletingId(null);
    }
  }

  function printQuotation() {
    window.print();
  }

  if (loading && !permissionLoaded) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-slate-500">
        <RefreshCw size={18} className="animate-spin" />
        Loading purchase quotations...
      </div>
    );
  }

  if (permissionLoaded && !permissions.canView) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-5">
        <div className="max-w-md rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm dark:border-red-900 dark:bg-slate-900">
          <AlertCircle size={38} className="mx-auto text-red-500" />

          <h2 className="mt-4 text-lg font-bold">Access Restricted</h2>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            You do not have permission to view Purchase Quotations. Contact your
            administrator to request access.
          </p>
        </div>
      </div>
    );
  }

  const manualLineTotal = (() => {
    const quantity = Number(newQuantity || 0);
    const price = Number(newPrice || 0);
    return quantity * price;
  })();

  const summaryCards = [
    {
      label: "Total Quotations",
      value: totals.count,
      Icon: FileText,
      tile: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
    },
    {
      label: "Draft",
      value: totals.draft,
      Icon: ClipboardList,
      tile: "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300",
    },
    {
      label: "Approved",
      value: totals.approved,
      Icon: CheckCircle2,
      tile: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
    },
    {
      label: "Total Quotation Value",
      value: formatMoney(totals.amount),
      Icon: CircleDollarSign,
      tile: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
    },
  ];

  const thClass =
    "whitespace-nowrap px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300";

  const itemThClass =
    "whitespace-nowrap px-3 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

  return (
    <div className={`purchase-quotations-page min-h-screen space-y-6 text-slate-800 dark:text-slate-100 ${formOpen ? "-mx-4 -my-5 sm:-mx-6 sm:-my-7 xl:-mx-9 xl:-my-8 p-2 sm:p-3 lg:p-4 w-auto max-w-none" : "erp-listing-bg p-4 sm:p-6 lg:p-8 dark:bg-slate-950"}`}>
      <style jsx global>{`
        .purchase-quotations-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .purchase-quotations-page {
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

        .purchase-quotations-page * {
          box-sizing: border-box;
        }

        .purchase-quotations-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .purchase-quotations-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .purchase-quotations-page input:not(:disabled):not([readonly]),
        .purchase-quotations-page select:not(:disabled),
        .purchase-quotations-page textarea:not(:disabled):not([readonly]) {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"]
          .purchase-quotations-page
          input:not(:disabled):not([readonly]),
        html[data-theme="dark"] .purchase-quotations-page select:not(:disabled),
        html[data-theme="dark"]
          .purchase-quotations-page
          textarea:not(:disabled):not([readonly]) {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .purchase-quotations-page input::placeholder,
        html[data-theme="dark"]
          .purchase-quotations-page
          textarea::placeholder {
          color: #94a3b8;
        }

        .purchase-quotations-page input:focus,
        .purchase-quotations-page select:focus,
        .purchase-quotations-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .purchase-quotations-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .purchase-quotations-page th {
          white-space: nowrap;
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          [data-print-area],
          [data-print-area] * {
            visibility: visible !important;
          }

          [data-print-area] {
            position: absolute !important;
            inset: 0 !important;
            width: 100% !important;
            padding: 24px !important;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
          }

          .no-print {
            display: none !important;
          }

          input,
          textarea,
          select {
            border: none !important;
            background: transparent !important;
            color: black !important;
          }

          table {
            page-break-inside: auto;
          }

          tr {
            page-break-inside: avoid;
          }
        }
      `}</style>

      {/* ALERTS (register view) */}
      {error && !formOpen && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />

          <span className="min-w-0 flex-1">{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className="rounded-lg p-1 hover:bg-red-100 dark:hover:bg-red-900/60"
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 size={18} className="shrink-0" />

          <span className="min-w-0 flex-1">{success}</span>

          <button
            type="button"
            onClick={() => setSuccess("")}
            className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ===================== REGISTER VIEW ===================== */}
      {!formOpen && (
        <>
          {/* Page header */}
          <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
                <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
                Purchase Management
              </div>

              <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                Purchase Quotations
              </h1>

              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
                Manage supplier quotations manually or import submitted RFQ
                quotations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => loadData()}
                disabled={loading}
                className={secondaryButton}
              >
                <RefreshCw
                  size={15}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>

              {permissions.canCreate && (
                <>
                  <button
                    type="button"
                    onClick={() => openCreate("RFQ")}
                    className={indigoButton}
                  >
                    <ClipboardList size={16} />
                    From RFQ
                  </button>

                  <button
                    type="button"
                    onClick={() => openCreate("MANUAL")}
                    className={primaryButton}
                  >
                    <Plus size={16} />
                    Manual Quotation
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {summaryCards.map(({ label, value, Icon, tile }) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {label}
                  </p>

                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tile}`}
                  >
                    <Icon size={20} />
                  </span>
                </div>

                <p className="mt-4 break-words text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                  {value}
                </p>
              </div>
            ))}
          </div>

          {/* Quotation register */}
          <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Quotation History
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Search, review, and manage supplier quotations.
                </p>
              </div>

              <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                {filteredQuotations.length} records
              </span>
            </div>

            {/* Filters */}
            <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div className="relative min-w-0 flex-1">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search quotation number, supplier, or RFQ..."
                  className={`${inputClass} pl-10`}
                />
              </div>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={`${inputClass} sm:w-[200px]`}
              >
                <option value="ALL">All statuses</option>

                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 p-16 text-sm text-slate-500">
                <RefreshCw size={17} className="animate-spin" />
                Loading quotations...
              </div>
            ) : filteredQuotations.length === 0 ? (
              <div className="px-6 py-16 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                  <Package size={26} />
                </div>

                <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                  No purchase quotations found
                </p>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Create a manual quotation or import one from an RFQ.
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto [scrollbar-width:thin]">
                <table className="w-full min-w-[950px] text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      <th className={thClass}>Quotation No.</th>
                      <th className={thClass}>Supplier</th>
                      <th className={thClass}>Source</th>
                      <th className={thClass}>RFQ No.</th>
                      <th className={thClass}>Date</th>
                      <th className={thClass}>Valid Until</th>
                      <th className={`${thClass} !text-right`}>Total</th>
                      <th className={thClass}>Status</th>
                      <th className={`${thClass} !text-center`}>Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredQuotations.map((quotation) => (
                      <tr
                        key={quotation.purchase_quotation_id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <td className="whitespace-nowrap px-5 py-4 font-extrabold text-blue-700 dark:text-blue-300">
                          {quotation.quotation_number}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <p className="font-semibold text-slate-800 dark:text-slate-100">
                            {quotation.supplier_name}
                          </p>

                          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                            {quotation.supplier_code || ""}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          {quotation.source_type === "RFQ" ? (
                            <span className="inline-flex rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              From RFQ
                            </span>
                          ) : (
                            <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              Manual
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {quotation.rfq_number || "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {formatDate(quotation.quotation_date)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {formatDate(quotation.valid_until)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                          {formatMoney(
                            quotation.grand_total,
                            quotation.currency_code,
                          )}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <StatusBadge status={quotation.status} />
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openExisting(
                                  quotation.purchase_quotation_id,
                                  "view",
                                )
                              }
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                            >
                              View
                            </button>

                            {permissions.canUpdate &&
                              quotation.status === "DRAFT" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openExisting(
                                      quotation.purchase_quotation_id,
                                      "edit",
                                    )
                                  }
                                  className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                                >
                                  Edit
                                </button>
                              )}

                            {permissions.canDelete &&
                              quotation.status === "DRAFT" && (
                                <button
                                  type="button"
                                  disabled={
                                    deletingId ===
                                    quotation.purchase_quotation_id
                                  }
                                  onClick={() => handleDelete(quotation)}
                                  className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50 dark:text-red-400 dark:hover:bg-red-950/50"
                                >
                                  {deletingId ===
                                  quotation.purchase_quotation_id
                                    ? "Deleting…"
                                    : "Delete"}
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
              <span>
                Showing {filteredQuotations.length} of {quotations.length}{" "}
                quotation{quotations.length === 1 ? "" : "s"}
              </span>
              <span>Amounts are displayed in the quotation currency.</span>
            </div>
          </section>
        </>
      )}

      {/* ===================== CREATE / EDIT / VIEW FORM ===================== */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          data-print-area
          className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"
        >
          {/* Header card */}
          <div className="no-print flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                <ShoppingCart size={24} />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {viewOnly
                    ? "View Purchase Quotation"
                    : editingId
                      ? "Edit Purchase Quotation"
                      : "Create Purchase Quotation"}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {form.sourceType === "RFQ"
                    ? "Imported from supplier quotation in RFQ."
                    : "Manual supplier quotation. Enter the details and add your products."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {viewOnly && (
                <span className="rounded-full bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                  View mode
                </span>
              )}

              <button
                type="button"
                onClick={printQuotation}
                className={secondaryButton}
              >
                <Download size={15} />
                Print / PDF
              </button>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className={secondaryButton}
              >
                <ArrowLeft size={15} />
                Back
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="no-print flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />

              <span className="min-w-0 flex-1">{error}</span>

              <button
                type="button"
                onClick={() => setError("")}
                className="rounded-lg p-1 hover:bg-red-100 dark:hover:bg-red-900/60"
                aria-label="Dismiss error"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* 01 QUOTATION INFORMATION */}
          <section>
            <SectionHeading
              number="01"
              title="Quotation Information"
              subtitle="Supplier, dates, currency, and status."
              right={<StatusBadge status={form.status} />}
            />

            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="Quotation Source">
                <input
                  readOnly
                  value={form.sourceType === "RFQ" ? "From RFQ" : "Manual"}
                  className={readonlyInputClass}
                />
              </Field>

              <Field label="Supplier *">
                <select
                  required
                  disabled={viewOnly || form.sourceType === "RFQ"}
                  value={form.supplierId}
                  onChange={(event) =>
                    updateForm("supplierId", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Select supplier</option>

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
              </Field>

              <Field label="Quotation Date *">
                <input
                  type="date"
                  required
                  disabled={viewOnly}
                  value={form.quotationDate}
                  onChange={(event) =>
                    updateForm("quotationDate", event.target.value)
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Valid Until">
                <input
                  type="date"
                  disabled={viewOnly}
                  min={form.quotationDate}
                  value={form.validUntil}
                  onChange={(event) =>
                    updateForm("validUntil", event.target.value)
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Currency">
                <select
                  disabled={viewOnly}
                  value={form.currencyCode}
                  onChange={(event) =>
                    updateForm("currencyCode", event.target.value)
                  }
                  className={inputClass}
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency.value} value={currency.value}>
                      {currency.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Exchange Rate">
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  disabled={viewOnly}
                  value={form.exchangeRate}
                  onChange={(event) =>
                    updateForm("exchangeRate", event.target.value)
                  }
                  className={inputClass}
                />
              </Field>

              <Field label="Status">
                <select
                  disabled={viewOnly}
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value)}
                  className={inputClass}
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </Field>

              {form.sourceType === "RFQ" && (
                <Field
                  label="RFQ and Supplier Submission *"
                  className="md:col-span-2"
                >
                  <select
                    required
                    disabled={viewOnly || Boolean(editingId)}
                    value={form.rfqVendorId}
                    onChange={(event) => selectRfqSupplier(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Select RFQ supplier submission</option>

                    {availableRfqOptions.map((item) => (
                      <option
                        key={item.rfq_vendor_id}
                        value={item.rfq_vendor_id}
                      >
                        {item.transaction_number} — {item.supplier_name}
                        {" · "}
                        {item.quote_count} quoted line(s)
                      </option>
                    ))}

                    {editingId &&
                      form.rfqVendorId &&
                      !availableRfqOptions.some(
                        (item) =>
                          String(item.rfq_vendor_id) ===
                          String(form.rfqVendorId),
                      ) && (
                        <option value={form.rfqVendorId}>
                          Original RFQ supplier submission
                        </option>
                      )}
                  </select>

                  {editingId && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      The original RFQ supplier source is locked.
                    </p>
                  )}

                  {!editingId && availableRfqOptions.length === 0 && (
                    <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400">
                      No supplier quotations are available. Enter supplier
                      prices in the RFQ response screen first.
                    </p>
                  )}
                </Field>
              )}
            </div>

            {/* RFQ information */}
            {form.sourceType === "RFQ" && !editingId && (
              <div className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm text-indigo-800 dark:border-indigo-900/60 dark:bg-indigo-950/20 dark:text-indigo-200">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-700 ring-1 ring-indigo-100 dark:bg-slate-900 dark:text-indigo-300 dark:ring-indigo-900/60">
                    <ClipboardList size={18} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="font-bold">Import supplier quotation</p>

                    <p className="mt-1 text-xs">
                      Select a supplier submission. Its saved quantities,
                      prices, discounts, taxes and remarks will be copied into
                      this purchase quotation when you save.
                    </p>

                    {selectedRfqOption && (
                      <div className="mt-3 grid gap-3 border-t border-indigo-100 pt-3 text-xs dark:border-indigo-900/60 sm:grid-cols-3">
                        <div>
                          <span className="opacity-70">RFQ Number</span>
                          <p className="font-semibold">
                            {selectedRfqOption.transaction_number || "—"}
                          </p>
                        </div>

                        <div>
                          <span className="opacity-70">Quoted Lines</span>
                          <p className="font-semibold">
                            {selectedRfqOption.quote_count || 0}
                          </p>
                        </div>

                        <div>
                          <span className="opacity-70">Quoted Subtotal</span>
                          <p className="font-semibold">
                            {formatMoney(
                              selectedRfqOption.quoted_subtotal,
                              selectedRfqOption.currency_code ||
                                form.currencyCode,
                            )}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Supplier information */}
            {selectedSupplier && (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800/70">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-blue-300 dark:ring-slate-700">
                  <Building2 size={18} />
                </span>

                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedSupplier.supplier_name}
                  </p>

                  <p className="mt-1 break-words text-slate-500 dark:text-slate-400">
                    {selectedSupplier.phone || ""}
                    {selectedSupplier.email
                      ? ` · ${selectedSupplier.email}`
                      : ""}
                  </p>

                  {selectedSupplier.address && (
                    <p className="mt-1 break-words text-slate-500 dark:text-slate-400">
                      {selectedSupplier.address}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 02 QUOTATION ITEMS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="02"
              title="Quotation Items"
              subtitle={
                form.sourceType === "RFQ"
                  ? "Items are imported from the selected RFQ supplier submission."
                  : "Select a product, enter its details, then click Add."
              }
              tone="indigo"
            />

            {/* Manual product entry */}
            {form.sourceType === "MANUAL" && !viewOnly && (
              <div className="no-print mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-[minmax(0,2.4fr)_repeat(2,minmax(0,1fr))_minmax(0,1.2fr)_auto] xl:items-end">
                  <Field label="Product" className="col-span-2 xl:col-span-1">
                    <select
                      value={selectedProductId}
                      onChange={(event) =>
                        setSelectedProductId(event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">Select product</option>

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
                  </Field>

                  <Field label="Quantity">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={newQuantity}
                      onChange={(event) => setNewQuantity(event.target.value)}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Unit Price">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={newPrice}
                      onChange={(event) => setNewPrice(event.target.value)}
                      className={inputClass}
                    />
                  </Field>

                  <div className="min-w-0">
                    <label className={labelClass}>Line Total</label>

                    <div className="flex h-[42px] items-center justify-end overflow-hidden rounded-xl border border-slate-200 bg-slate-100 px-3 text-sm font-bold tabular-nums text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                      <span className="truncate">
                        {formatMoney(manualLineTotal, form.currencyCode)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={addManualProduct}
                    className={`${primaryButton} col-span-2 h-[42px] xl:col-span-1`}
                  >
                    <Plus size={16} />
                    Add
                  </button>
                </div>
              </div>
            )}

            {/* Items toolbar */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {form.sourceType === "RFQ" && !editingId
                  ? selectedRfqOption
                    ? `${selectedRfqOption.quote_count} imported line(s) when saved`
                    : "Select an RFQ supplier submission"
                  : `${form.items.length} item${
                      form.items.length === 1 ? "" : "s"
                    } added`}
              </p>
            </div>

            {/* Items table */}
            {form.sourceType === "RFQ" && !editingId ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {selectedRfqOption
                  ? "Supplier quotation lines will be imported from the selected RFQ when you save."
                  : "Select an RFQ supplier submission to import its quoted items."}
              </div>
            ) : form.items.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 px-4 py-12 text-center dark:border-slate-700">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                  <Plus size={24} />
                </div>

                <p className="mt-3 font-semibold text-slate-700 dark:text-slate-200">
                  No items added
                </p>

                <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                  Use the product field above to add your first product.
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700">
                <table className="w-full min-w-[1000px] text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      <th className={itemThClass}>#</th>
                      <th className={itemThClass}>Item</th>
                      <th className={itemThClass}>Description</th>
                      <th className={itemThClass}>UOM</th>
                      <th className={itemThClass}>Quantity</th>
                      <th className={itemThClass}>Unit Price</th>
                      <th className={itemThClass}>Discount</th>
                      <th className={itemThClass}>Tax %</th>
                      <th className={`${itemThClass} !text-right`}>
                        Line Total
                      </th>

                      {!viewOnly && (
                        <th className={`${itemThClass} !text-center`}>
                          Action
                        </th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {calculatedItems.map((item, index) => (
                      <tr
                        key={`${
                          item.productId ||
                          item.purchaseQuotationItemId ||
                          "item"
                        }-${index}`}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <td className="px-3 py-3 font-semibold text-slate-500">
                          {index + 1}
                        </td>

                        <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100">
                          {item.productName ||
                            item.sku ||
                            item.productId ||
                            "RFQ Item"}
                        </td>

                        <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                          {item.itemDescription}
                        </td>

                        <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                          {item.uom}
                        </td>

                        <td className="px-3 py-3">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            disabled={viewOnly}
                            value={item.quantity}
                            onChange={(event) =>
                              updateItem(index, "quantity", event.target.value)
                            }
                            className={`${inputClass} min-w-[100px]`}
                          />
                        </td>

                        <td className="px-3 py-3">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            disabled={viewOnly}
                            value={item.unitPrice}
                            onChange={(event) =>
                              updateItem(index, "unitPrice", event.target.value)
                            }
                            className={`${inputClass} min-w-[115px]`}
                          />
                        </td>

                        <td className="px-3 py-3">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            disabled={viewOnly}
                            value={item.discountAmount}
                            onChange={(event) =>
                              updateItem(
                                index,
                                "discountAmount",
                                event.target.value,
                              )
                            }
                            className={`${inputClass} min-w-[100px]`}
                          />
                        </td>

                        <td className="px-3 py-3">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="1"
                            disabled={viewOnly}
                            value={item.taxRate}
                            onChange={(event) =>
                              updateItem(index, "taxRate", event.target.value)
                            }
                            className={`${inputClass} min-w-[90px]`}
                          />
                        </td>

                        <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                          {formatMoney(item.lineTotal, form.currencyCode)}
                        </td>

                        {!viewOnly && (
                          <td className="px-3 py-3 text-center">
                            {form.sourceType === "MANUAL" ? (
                              <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                                title="Remove item"
                              >
                                Remove
                              </button>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400">
                                Locked
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 03 TERMS AND SUMMARY */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="03"
              title="Terms and Summary"
              subtitle="Add terms and remarks, then review the quotation totals."
              tone="emerald"
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
              <div className="min-w-0 space-y-4">
                <Field label="Terms and Conditions">
                  <textarea
                    rows={4}
                    disabled={viewOnly}
                    value={form.termsConditions}
                    onChange={(event) =>
                      updateForm("termsConditions", event.target.value)
                    }
                    className={inputClass}
                    placeholder="Enter payment, delivery, warranty, and other terms..."
                  />
                </Field>

                <Field label="Remarks">
                  <textarea
                    rows={3}
                    disabled={viewOnly}
                    value={form.remarks}
                    onChange={(event) =>
                      updateForm("remarks", event.target.value)
                    }
                    className={inputClass}
                    placeholder="Additional notes..."
                  />
                </Field>
              </div>

              <div className="self-start rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Quotation Summary
                  </h4>

                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    {form.currencyCode}
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatMoney(subtotal, form.currencyCode)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Discount</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      -{formatMoney(discountTotal, form.currencyCode)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Tax</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      +{formatMoney(taxTotal, form.currencyCode)}
                    </span>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Grand Total
                      </span>
                      <span className="break-all text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                        {formatMoney(grandTotal, form.currencyCode)}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  Exchange rate: {form.exchangeRate || "1"}
                </p>
              </div>
            </div>
          </section>

          {/* Footer */}
          <div className="no-print flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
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
                Close
              </button>

              {!viewOnly && (
                <button
                  type="submit"
                  disabled={saving}
                  className={`${primaryButton} min-w-[170px]`}
                >
                  {saving ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}

                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Quotation"
                      : "Save Quotation"}
                </button>
              )}
            </div>
          </div>

          {/* Print heading */}
          <div className="hidden print:block">
            <h2 className="text-center text-xl font-bold">
              PURCHASE QUOTATION
            </h2>

            <p className="mt-2 text-center text-sm">
              {selectedSupplier?.supplier_name || ""}
            </p>

            <p className="mt-1 text-center text-xs">
              Date: {formatDate(form.quotationDate)}
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
