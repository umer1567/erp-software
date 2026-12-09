"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/* =========================================================
   STYLE CONSTANTS (same as Sales Invoices)
========================================================= */

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const readOnlyClass = `${inputClass} bg-slate-100 dark:bg-slate-800`;

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const dangerButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300";

// Banner buttons (white text on the blue gradient)
const bannerSecondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white shadow-sm backdrop-blur-sm transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50";

const bannerPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 shadow-lg shadow-blue-950/10 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50";

const thClass =
  "px-4 py-3 text-left font-bold text-slate-500 dark:text-slate-300";

const tableWrap =
  "w-full overflow-x-auto rounded-2xl border border-slate-200 [scrollbar-width:thin] dark:border-slate-700";

const SOURCE_PURCHASE = "PURCHASE_REQUISITION";
const SOURCE_PROCUREMENT = "PROCUREMENT_REQUISITION";

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function today() {
  const date = new Date();
  const offset = date.getTimezoneOffset();

  return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function formatQuantity(value) {
  return Number(value || 0).toLocaleString(undefined, {
    maximumFractionDigits: 3,
  });
}

function formatMoney(value, currency = "PKR") {
  return `${currency} ${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function statusClass(status) {
  const value = String(status || "DRAFT").toUpperCase();

  if (["APPROVED", "RECEIVED", "RESPONDED", "ACCEPTED"].includes(value)) {
    return "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30";
  }

  if (["CANCELLED", "REJECTED", "DECLINED"].includes(value)) {
    return "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30";
  }

  if (["SENT", "PARTIALLY_RECEIVED", "INVITED", "PENDING"].includes(value)) {
    return "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30";
  }

  return "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30";
}

function normalizeSourceType(value) {
  return value === SOURCE_PROCUREMENT ? SOURCE_PROCUREMENT : SOURCE_PURCHASE;
}

function sourceLabel(value) {
  if (value === SOURCE_PROCUREMENT) {
    return "Requisition for Procurement";
  }

  if (value === "MULTIPLE") {
    return "Multiple Sources";
  }

  return "Purchase Requisition";
}

function itemId(item) {
  return Number(
    item?.source_requisition_item_id || item?.seq_id || item?.requisition_item_id,
  );
}

function itemSource(item) {
  return normalizeSourceType(item?.source_type);
}

function itemKey(item) {
  return `${itemSource(item)}:${itemId(item)}`;
}

function isValidId(value) {
  return Number.isSafeInteger(Number(value)) && Number(value) > 0;
}

function numberValue(value) {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}

function getQuoteLines(vendor) {
  return (
    vendor?.quote_lines ||
    vendor?.quotation_items ||
    vendor?.items ||
    vendor?.quotes ||
    []
  );
}

function getQuoteAmount(line) {
  const quantity = numberValue(line.quoted_quantity ?? line.quantity);
  const unitPrice = numberValue(line.unit_price ?? line.unitPrice);
  const discount = numberValue(line.discount_amount ?? line.discountAmount);
  const taxRate = numberValue(line.tax_rate ?? line.taxRate);

  const gross = quantity * unitPrice;
  const taxable = Math.max(0, gross - discount);
  const tax = (taxable * taxRate) / 100;

  return {
    gross,
    discount,
    tax,
    total: taxable + tax,
  };
}

function makeEmptyQuoteLine(item) {
  return {
    rfqItemId: Number(item.rfq_item_id || item.rfqItemId || item.id),
    item: item.item || item.item_name || "",
    description: item.item_description || item.description || "",
    uom: item.uom || "",
    requestedQuantity: numberValue(item.quantity ?? item.requested_quantity),
    quotedQuantity: numberValue(item.quantity ?? item.requested_quantity),
    unitPrice: "",
    taxRate: 0,
    discountAmount: 0,
  };
}

function normalizeQuoteLine(line, item) {
  const quantity = line.quoted_quantity ?? line.quotedQuantity;
  const unitPrice = line.unit_price ?? line.unitPrice;
  const taxRate = line.tax_rate ?? line.taxRate;
  const discount = line.discount_amount ?? line.discountAmount;

  return {
    rfqItemId: Number(
      line.rfq_item_id ?? line.rfqItemId ?? item?.rfq_item_id,
    ),
    item: line.item || line.item_name || item?.item || "",
    description:
      line.item_description || line.description || item?.item_description || "",
    uom: line.uom || item?.uom || "",
    requestedQuantity: numberValue(item?.quantity ?? item?.requested_quantity),
    quotedQuantity: numberValue(quantity),
    unitPrice: numberValue(unitPrice),
    taxRate: numberValue(taxRate),
    discountAmount: numberValue(discount),
  };
}

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusClass(
        status,
      )}`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {status || "DRAFT"}
    </span>
  );
}

function Spinner({ spinning = false }) {
  return (
    <span
      className={`text-base leading-none ${
        spinning ? "inline-block animate-spin" : ""
      }`}
    >
      ↻
    </span>
  );
}

function Modal({ children, onClose }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="my-auto flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ title, subtitle, onClose, disabled = false, badge }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900 sm:px-7">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>

        {subtitle && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        {badge}
        <button
          type="button"
          onClick={onClose}
          disabled={disabled}
          aria-label="Close dialog"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          ×
        </button>
      </div>
    </div>
  );
}

function SectionHead({ number, tone = "blue", title, description }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    indigo:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
    emerald:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  };

  return (
    <div className="mb-4 flex items-center gap-3">
      <span
        className={`flex h-8 w-8 items-center justify-center rounded-lg text-sm font-extrabold ${tones[tone]}`}
      >
        {number}
      </span>
      <div>
        <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {description}
        </p>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block min-w-0">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

function CountCard({ title, value, highlight = false }) {
  return (
    <div
      className={`rounded-2xl border p-4 ${
        highlight
          ? "border-blue-200 bg-blue-50/60 dark:border-blue-900 dark:bg-blue-950/20"
          : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70"
      }`}
    >
      <p
        className={`text-xs font-semibold ${
          highlight
            ? "text-blue-700 dark:text-blue-300"
            : "text-slate-500 dark:text-slate-400"
        }`}
      >
        {title}
      </p>
      <p
        className={`mt-1 text-xl font-black ${
          highlight
            ? "text-blue-700 dark:text-blue-300"
            : "text-slate-900 dark:text-white"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function SummaryLine({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span
        className={
          strong
            ? "font-bold text-slate-900 dark:text-white"
            : "text-slate-600 dark:text-slate-300"
        }
      >
        {label}
      </span>
      <span
        className={
          strong
            ? "text-xl font-black tracking-tight text-blue-700 dark:text-blue-300"
            : "font-semibold text-slate-900 dark:text-white"
        }
      >
        {value}
      </span>
    </div>
  );
}

export default function RFQsPage() {
  const [rfqs, setRfqs] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [availableItems, setAvailableItems] = useState([]);
  const [procurementItems, setProcurementItems] = useState([]);
  const [company, setCompany] = useState({});

  const [permissions, setPermissions] = useState({
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  // list | create | edit | view
  const [screen, setScreen] = useState("list");
  const [activeTab, setActiveTab] = useState("lines");

  const [currentId, setCurrentId] = useState(null);
  const [currentItems, setCurrentItems] = useState([]);

  const [transactionNumber, setTransactionNumber] = useState("TO BE GENERATED");

  const [transactionDate, setTransactionDate] = useState(today());
  const [status, setStatus] = useState("DRAFT");
  const [project, setProject] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [memo, setMemo] = useState("");

  const [selectedItemIds, setSelectedItemIds] = useState([]);
  const [selectedSupplierIds, setSelectedSupplierIds] = useState([]);

  const [itemSearch, setItemSearch] = useState("");
  const [supplierSearch, setSupplierSearch] = useState("");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  // Supplier quotation states
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteSaving, setQuoteSaving] = useState(false);
  const [quoteData, setQuoteData] = useState(null);
  const [quoteItems, setQuoteItems] = useState([]);
  const [quoteVendors, setQuoteVendors] = useState([]);
  const [quoteVendorId, setQuoteVendorId] = useState(null);
  const [quoteVendor, setQuoteVendor] = useState(null);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quoteMode, setQuoteMode] = useState("edit");
  const [quoteValidityDate, setQuoteValidityDate] = useState("");
  const [quoteDeliveryDays, setQuoteDeliveryDays] = useState("");
  const [quotePaymentTerms, setQuotePaymentTerms] = useState("");
  const [quoteNotes, setQuoteNotes] = useState("");
  const [quoteResponseDate, setQuoteResponseDate] = useState(today());
  const [quoteCurrency, setQuoteCurrency] = useState("PKR");

  const readOnly = screen === "view";

  const loadData = useCallback(async (refresh = false) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const response = await fetch("/api/rfqs", {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load RFQ records.");
      }

      setRfqs(Array.isArray(data.rfqs) ? data.rfqs : []);
      setSuppliers(Array.isArray(data.suppliers) ? data.suppliers : []);

      setAvailableItems(
        Array.isArray(data.availableItems)
          ? data.availableItems.map((item) => ({
              ...item,
              source_type: SOURCE_PURCHASE,
            }))
          : [],
      );

      setProcurementItems(
        Array.isArray(data.procurementItems)
          ? data.procurementItems.map((item) => ({
              ...item,
              source_type: SOURCE_PROCUREMENT,
            }))
          : [],
      );

      setCompany(data.company || {});
      setPermissions(data.permissions || {});
    } catch (err) {
      setError(err.message || "Unable to load RFQ records.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadData]);

  const filteredRfqs = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return rfqs;

    return rfqs.filter((rfq) =>
      [
        rfq.transaction_number,
        rfq.status,
        rfq.location,
        rfq.memo,
        rfq.project,
        rfq.created_from,
      ]
        .filter(Boolean)
        .some((item) => String(item).toLowerCase().includes(value)),
    );
  }, [rfqs, search]);

  const allItems = useMemo(() => {
    const combined = [...currentItems, ...availableItems, ...procurementItems];

    const unique = new Map();

    combined.forEach((item) => {
      const id = itemId(item);

      if (isValidId(id)) {
        const normalized = {
          ...item,
          source_type: itemSource(item),
        };

        unique.set(Number(id), normalized);
      }
    });

    return [...unique.values()];
  }, [currentItems, availableItems, procurementItems]);

  const selectableItems = useMemo(() => {
    const searchValue = itemSearch.trim().toLowerCase();

    return allItems.filter((item) => {
      const source = itemSource(item);

      if (sourceFilter !== "ALL" && source !== sourceFilter) {
        return false;
      }

      if (!searchValue) return true;

      return [
        item.item,
        item.item_description,
        item.req_number,
        item.source_transaction_number,
        item.procurement_transaction_number,
        item.uom,
        item.department,
        item.class_name,
        item.location,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(searchValue));
    });
  }, [allItems, itemSearch, sourceFilter]);

  const filteredSuppliers = useMemo(() => {
    const value = supplierSearch.trim().toLowerCase();

    return suppliers.filter((supplier) =>
      [
        supplier.supplier_name,
        supplier.supplier_code,
        supplier.phone,
        supplier.email,
      ]
        .filter(Boolean)
        .some((text) => String(text).toLowerCase().includes(value)),
    );
  }, [suppliers, supplierSearch]);

  const selectedItems = useMemo(() => {
    const selected = new Set(selectedItemIds.map(Number));

    return allItems.filter((item) => selected.has(itemId(item)));
  }, [allItems, selectedItemIds]);

  const selectedSuppliers = useMemo(() => {
    const selected = new Set(selectedSupplierIds.map(Number));

    return suppliers.filter((supplier) =>
      selected.has(Number(supplier.supplier_id)),
    );
  }, [suppliers, selectedSupplierIds]);

  const totalQuantity = selectedItems.reduce(
    (total, item) => total + numberValue(item.quantity),
    0,
  );

  const selectedPurchaseCount = selectedItems.filter(
    (item) => itemSource(item) === SOURCE_PURCHASE,
  ).length;

  const selectedProcurementCount = selectedItems.filter(
    (item) => itemSource(item) === SOURCE_PROCUREMENT,
  ).length;

  const createdFromLabel = useMemo(() => {
    if (!selectedItems.length) return "—";

    if (selectedPurchaseCount && selectedProcurementCount) {
      return "Multiple Sources";
    }

    if (selectedProcurementCount) {
      return "Requisition for Procurement";
    }

    return "Purchase Requisition";
  }, [selectedItems.length, selectedPurchaseCount, selectedProcurementCount]);

  const quoteTotals = useMemo(() => {
    return quoteItems.reduce(
      (totals, line) => {
        const amount = getQuoteAmount(line);

        totals.gross += amount.gross;
        totals.discount += amount.discount;
        totals.tax += amount.tax;
        totals.total += amount.total;

        return totals;
      },
      {
        gross: 0,
        discount: 0,
        tax: 0,
        total: 0,
      },
    );
  }, [quoteItems]);

  const comparisonRows = useMemo(() => {
    const rows = [];

    quoteVendors.forEach((vendor) => {
      const lines = getQuoteLines(vendor);

      if (!lines.length) return;

      const total = lines.reduce(
        (sum, line) => sum + getQuoteAmount(line).total,
        0,
      );

      rows.push({
        vendor,
        total,
        count: lines.length,
      });
    });

    return rows.sort((a, b) => a.total - b.total);
  }, [quoteVendors]);

  function resetForm() {
    setCurrentId(null);
    setCurrentItems([]);

    setTransactionNumber("TO BE GENERATED");
    setTransactionDate(today());
    setStatus("DRAFT");
    setProject("");
    setReferenceNumber("");
    setMemo("");

    setSelectedItemIds([]);
    setSelectedSupplierIds([]);

    setItemSearch("");
    setSupplierSearch("");
    setSourceFilter("ALL");
    setActiveTab("lines");

    setQuoteData(null);
    setQuoteItems([]);
    setQuoteVendors([]);
    setQuoteVendorId(null);
    setQuoteVendor(null);
    setQuoteModalOpen(false);
  }

  function openCreate() {
    if (!permissions.canCreate) return;

    resetForm();
    setError("");
    setSuccess("");
    setScreen("create");
  }

  async function openExisting(rfq, mode) {
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/rfqs/${rfq.rfq_id}`, {
        cache: "no-store",
        credentials: "same-origin",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load RFQ.");
      }

      const record = data.rfq;

      const items = Array.isArray(record.items)
        ? record.items.map((item) => ({
            ...item,
            source_type: itemSource(item),
          }))
        : [];

      const vendors = Array.isArray(record.vendors) ? record.vendors : [];

      setCurrentId(record.rfq_id);
      setTransactionNumber(record.transaction_number || "TO BE GENERATED");

      setTransactionDate(
        record.transaction_date
          ? String(record.transaction_date).slice(0, 10)
          : today(),
      );

      setStatus(record.status || "DRAFT");
      setProject(record.project || "");
      setReferenceNumber(record.reference_number || "");
      setMemo(record.memo || "");

      setCurrentItems(items);

      setSelectedItemIds([
        ...new Set(items.map(itemId).filter(isValidId).map(Number)),
      ]);

      setSelectedSupplierIds(
        vendors.map((vendor) => Number(vendor.supplier_id)).filter(isValidId),
      );

      setScreen(mode);
      setActiveTab("lines");
      setSourceFilter("ALL");

      // Load supplier quotation responses when opening an RFQ.
      if (isValidId(record.rfq_id)) {
        await loadQuoteResponses(record.rfq_id);
      }
    } catch (err) {
      setError(err.message || "Unable to open RFQ.");
    }
  }

  async function loadQuoteResponses(rfqId, showLoading = true) {
    if (!isValidId(rfqId)) return;

    if (showLoading) setQuoteLoading(true);

    try {
      const response = await fetch(`/api/rfqs/${rfqId}/quotes`, {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load supplier quotations.");
      }

      setQuoteData(data);

      setQuoteItems(Array.isArray(data.items) ? data.items : []);

      setQuoteVendors(Array.isArray(data.vendors) ? data.vendors : []);

      return data;
    } catch (err) {
      setError(err.message || "Unable to load supplier quotations.");
      return null;
    } finally {
      if (showLoading) setQuoteLoading(false);
    }
  }

  function toggleItem(id) {
    if (readOnly || !isValidId(id)) return;

    const numericId = Number(id);

    setSelectedItemIds((current) =>
      current.includes(numericId)
        ? current.filter((value) => value !== numericId)
        : [...current, numericId],
    );
  }

  function toggleSupplier(id) {
    if (readOnly || !isValidId(id)) return;

    const numericId = Number(id);

    setSelectedSupplierIds((current) =>
      current.includes(numericId)
        ? current.filter((value) => value !== numericId)
        : [...current, numericId],
    );
  }

  async function handleSave() {
    setError("");
    setSuccess("");

    if (!transactionDate) {
      setError("Please select a transaction date.");
      return;
    }

    if (!selectedItemIds.length) {
      setError("Please select at least one transaction line.");
      setActiveTab("lines");
      return;
    }

    if (!selectedSupplierIds.length) {
      setError("Please select at least one supplier.");
      setActiveTab("vendors");
      return;
    }

    const selectedItemsPayload = selectedItemIds.map((id) => {
      const item = allItems.find((entry) => itemId(entry) === Number(id));

      return {
        sourceType: item ? itemSource(item) : SOURCE_PURCHASE,
        sourceItemId: Number(id),
      };
    });

    if (
      selectedItemsPayload.some(
        (item) =>
          !isValidId(item.sourceItemId) ||
          ![SOURCE_PURCHASE, SOURCE_PROCUREMENT].includes(item.sourceType),
      )
    ) {
      setError(
        "One or more selected items have invalid source information. Refresh the page and try again.",
      );
      return;
    }

    setSaving(true);

    try {
      const payload = {
        transactionDate,
        status,
        project,
        referenceNumber,
        memo,
        selectedItems: selectedItemsPayload,
        selectedItemIds,
        supplierIds: selectedSupplierIds,
      };

      const response = await fetch(
        screen === "edit" ? `/api/rfqs/${currentId}` : "/api/rfqs",
        {
          method: screen === "edit" ? "PATCH" : "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(payload),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save RFQ.");
      }

      setSuccess(data.message || "RFQ saved successfully.");

      await loadData(true);

      if (screen === "create" && data.rfq?.rfqId) {
        await openExisting(
          {
            rfq_id: data.rfq.rfqId,
            transaction_number: data.rfq.transactionNumber,
          },
          "edit",
        );
      } else {
        setScreen("edit");

        if (currentId) {
          await loadQuoteResponses(currentId);
        }
      }
    } catch (err) {
      setError(err.message || "Unable to save RFQ.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!currentId || !permissions.canDelete) return;

    const confirmed = window.confirm(
      `Delete ${transactionNumber}? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(`/api/rfqs/${currentId}`, {
        method: "DELETE",
        credentials: "same-origin",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to delete RFQ.");
      }

      resetForm();
      setScreen("list");
      setSuccess(data.message || "RFQ deleted successfully.");

      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to delete RFQ.");
    } finally {
      setSaving(false);
    }
  }

  // ---------------- SUPPLIER QUOTATION FUNCTIONS ----------------

  function findVendorQuote(vendor) {
    const lines = getQuoteLines(vendor);
    return lines.length > 0 ? lines : [];
  }

  function openQuoteEntry(vendor) {
    if (!permissions.canUpdate) {
      setError("You do not have permission to enter supplier quotations.");
      return;
    }

    if (!currentId) {
      setError("Save the RFQ before entering supplier quotations.");
      return;
    }

    if (["CLOSED", "CANCELLED"].includes(String(status).toUpperCase())) {
      setError(
        "Supplier quotations cannot be entered for a closed or cancelled RFQ.",
      );
      return;
    }

    const vendorId = Number(vendor.rfq_vendor_id ?? vendor.rfqVendorId);

    if (!isValidId(vendorId)) {
      setError("This supplier does not have a valid RFQ vendor record.");
      return;
    }

    const existingLines = findVendorQuote(vendor);

    const mappedItems = quoteItems.map((item) => {
      const rfqItemId = Number(item.rfq_item_id);

      const existing = existingLines.find(
        (line) => Number(line.rfq_item_id ?? line.rfqItemId) === rfqItemId,
      );

      return existing
        ? normalizeQuoteLine(existing, item)
        : makeEmptyQuoteLine(item);
    });

    setQuoteVendorId(vendorId);
    setQuoteVendor(vendor);

    setQuoteItems(mappedItems);

    setQuoteValidityDate(
      vendor.validity_date ? String(vendor.validity_date).slice(0, 10) : "",
    );

    setQuoteDeliveryDays(vendor.delivery_days ?? "");

    setQuotePaymentTerms(vendor.payment_terms || "");
    setQuoteNotes(vendor.notes || "");

    setQuoteResponseDate(
      vendor.response_date
        ? String(vendor.response_date).slice(0, 10)
        : today(),
    );

    setQuoteCurrency(vendor.currency || "PKR");

    setQuoteMode(existingLines.length ? "edit" : "create");
    setQuoteModalOpen(true);
    setError("");
    setSuccess("");
  }

  function updateQuoteLine(index, field, value) {
    setQuoteItems((current) =>
      current.map((line, lineIndex) =>
        lineIndex === index
          ? {
              ...line,
              [field]: value,
            }
          : line,
      ),
    );
  }

  async function saveSupplierQuote() {
    setError("");
    setSuccess("");

    if (!currentId || !quoteVendorId) {
      setError("RFQ or supplier information is missing.");
      return;
    }

    if (!permissions.canUpdate) {
      setError("You do not have permission to submit supplier quotations.");
      return;
    }

    if (!quoteItems.length) {
      setError("There are no RFQ items available for quotation.");
      return;
    }

    if (!quoteResponseDate) {
      setError("Please select the quotation response date.");
      return;
    }

    if (
      quoteDeliveryDays !== "" &&
      (!Number.isFinite(Number(quoteDeliveryDays)) ||
        Number(quoteDeliveryDays) < 0)
    ) {
      setError("Delivery days must be zero or greater.");
      return;
    }

    for (let index = 0; index < quoteItems.length; index++) {
      const line = quoteItems[index];

      if (!isValidId(line.rfqItemId)) {
        setError(`Invalid RFQ item on line ${index + 1}.`);
        return;
      }

      if (
        !Number.isFinite(Number(line.quotedQuantity)) ||
        Number(line.quotedQuantity) <= 0
      ) {
        setError(
          `Enter a quoted quantity greater than zero for ${line.item || `line ${index + 1}`}.`,
        );
        return;
      }

      if (
        !Number.isFinite(Number(line.unitPrice)) ||
        Number(line.unitPrice) < 0
      ) {
        setError(
          `Enter a valid unit price for ${line.item || `line ${index + 1}`}.`,
        );
        return;
      }

      if (
        !Number.isFinite(Number(line.taxRate)) ||
        Number(line.taxRate) < 0
      ) {
        setError(
          `Enter a valid tax rate for ${line.item || `line ${index + 1}`}.`,
        );
        return;
      }

      if (
        !Number.isFinite(Number(line.discountAmount)) ||
        Number(line.discountAmount) < 0
      ) {
        setError(
          `Enter a valid discount for ${line.item || `line ${index + 1}`}.`,
        );
        return;
      }

      const gross = Number(line.quotedQuantity) * Number(line.unitPrice);

      if (Number(line.discountAmount) > gross) {
        setError(
          `Discount cannot exceed the gross amount for ${line.item || `line ${index + 1}`}.`,
        );
        return;
      }
    }

    setQuoteSaving(true);

    try {
      const payload = {
        rfqVendorId: Number(quoteVendorId),
        responseDate: quoteResponseDate,
        validityDate: quoteValidityDate || null,
        deliveryDays:
          quoteDeliveryDays === "" ? null : Number(quoteDeliveryDays),
        paymentTerms: quotePaymentTerms,
        notes: quoteNotes,
        items: quoteItems.map((line) => ({
          rfqItemId: Number(line.rfqItemId),
          quotedQuantity: Number(line.quotedQuantity),
          unitPrice: Number(line.unitPrice),
          taxRate: Number(line.taxRate),
          discountAmount: Number(line.discountAmount),
          currency: quoteCurrency,
        })),
      };

      const response = await fetch(`/api/rfqs/${currentId}/quotes`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save supplier quotation.");
      }

      setQuoteModalOpen(false);

      await loadQuoteResponses(currentId, false);

      setSuccess(data.message || "Supplier quotation saved successfully.");
    } catch (err) {
      setError(err.message || "Unable to save supplier quotation.");
    } finally {
      setQuoteSaving(false);
    }
  }

  function closeQuoteModal() {
    if (quoteSaving) return;

    setQuoteModalOpen(false);
    setQuoteVendorId(null);
    setQuoteVendor(null);
    setQuoteItems([]);
  }

  // ---------------- REPORTING ----------------

  function reportRows(rfq) {
    const lines = rfq.items || [];

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    doc.setFontSize(18);
    doc.text("REQUEST FOR QUOTATION", 14, 18);

    doc.setFontSize(10);
    doc.text(`Transaction Number: ${rfq.transaction_number || ""}`, 14, 29);
    doc.text(`Transaction Date: ${formatDate(rfq.transaction_date)}`, 14, 36);
    doc.text(`Status: ${rfq.status || "DRAFT"}`, 14, 43);
    doc.text(
      `Subsidiary: ${company.companyName || rfq.company_name || "—"}`,
      14,
      50,
    );
    doc.text(`Project: ${rfq.project || "—"}`, 14, 57);
    doc.text(`Reference: ${rfq.reference_number || "—"}`, 14, 64);
    doc.text(`Created From: ${rfq.created_from || "—"}`, 14, 71);

    autoTable(doc, {
      startY: 78,
      head: [
        [
          "Seq. ID",
          "Created From",
          "Source Requisition",
          "Item",
          "Description",
          "UOM",
          "Quantity",
          "Department",
          "Class",
          "Location",
        ],
      ],
      body: lines.map((item) => [
        item.source_requisition_item_id || item.seq_id || "",
        sourceLabel(itemSource(item)),
        item.procurement_transaction_number ||
          item.source_transaction_number ||
          item.req_number ||
          "",
        item.item || "",
        item.item_description || "",
        item.uom || "",
        formatQuantity(item.quantity),
        item.department || "",
        item.class_name || "",
        item.location || "",
      ]),
      styles: {
        fontSize: 7,
        cellPadding: 2,
      },
      headStyles: {
        fillColor: [37, 99, 235],
      },
    });

    const vendorStart = (doc.lastAutoTable?.finalY || 90) + 10;

    doc.setFontSize(12);
    doc.text("Vendors", 14, vendorStart);

    autoTable(doc, {
      startY: vendorStart + 4,
      head: [["Supplier", "Code", "Phone", "Email", "Status"]],
      body: (rfq.vendors || []).map((vendor) => [
        vendor.supplier_name || "",
        vendor.supplier_code || "",
        vendor.phone || "",
        vendor.email || "",
        vendor.status || "INVITED",
      ]),
      styles: {
        fontSize: 8,
      },
      headStyles: {
        fillColor: [5, 150, 105],
      },
    });

    if (rfq.memo) {
      const y = (doc.lastAutoTable?.finalY || vendorStart + 15) + 10;

      doc.setFontSize(9);
      doc.text(`Remarks: ${rfq.memo}`, 14, y, { maxWidth: 260 });
    }

    return doc;
  }

  async function handleReport(rfq) {
    try {
      const response = await fetch(`/api/rfqs/${rfq.rfq_id}`, {
        cache: "no-store",
        credentials: "same-origin",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load report.");
      }

      return reportRows(data.rfq);
    } catch (err) {
      setError(err.message || "Unable to generate report.");
      return null;
    }
  }

  async function downloadReport(rfq) {
    const doc = await handleReport(rfq);

    if (!doc) return;

    doc.save(`${rfq.transaction_number || "RFQ"}.pdf`);
  }

  async function printReport(rfq) {
    const doc = await handleReport(rfq);

    if (!doc) return;

    doc.autoPrint();

    const blobUrl = doc.output("bloburl");
    window.open(blobUrl, "_blank");
  }

  const selectedRecord = {
    rfq_id: currentId,
    transaction_number: transactionNumber,
    transaction_date: transactionDate,
    status,
    project,
    reference_number: referenceNumber,
    memo,
    created_from: createdFromLabel,
    items: selectedItems,
    vendors: selectedSuppliers,
  };

  const tabList = [
    ["lines", "Transaction Lines"],
    ["vendors", "Vendors"],
    ["comparison", "Comparison Statement"],
    ["related", "Related Transactions"],
    ["system", "System Information"],
  ];

  function goBackToList() {
    setError("");
    setScreen("list");
    resetForm();
  }

  return (
    <div className="rfq-page erp-listing-bg min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8">
      <style jsx global>{`
        .rfq-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .rfq-page {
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

        .rfq-page * {
          box-sizing: border-box;
        }

        .rfq-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .rfq-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .rfq-page input:not([type="checkbox"]),
        .rfq-page select,
        .rfq-page textarea {
          color: #1e293b;
          background-color: #fff;
        }

        .rfq-page input[readonly] {
          background-color: #f1f5f9;
        }

        html[data-theme="dark"] .rfq-page input:not([type="checkbox"]),
        html[data-theme="dark"] .rfq-page select,
        html[data-theme="dark"] .rfq-page textarea {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .rfq-page input::placeholder,
        html[data-theme="dark"] .rfq-page textarea::placeholder {
          color: #94a3b8;
        }

        .rfq-page input:focus,
        .rfq-page select:focus,
        .rfq-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .rfq-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .rfq-page th {
          white-space: nowrap;
        }

        .rfq-page tbody tr {
          transition: background-color 150ms ease;
        }

        .rfq-page tbody tr:hover {
          background-color: #f8fafc;
        }

        html[data-theme="dark"] .rfq-page tbody tr:hover {
          background-color: #1e293b;
        }
      `}</style>

      {/* LIST VIEW BANNER */}
      {screen === "list" && (
        <div className="erp-gradient-header relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-blue-600 to-emerald-600 p-6 text-white shadow-xl shadow-blue-900/10 sm:p-8">
          <div className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border-[28px] border-white/10" />
          <div className="pointer-events-none absolute -bottom-24 right-36 h-64 w-64 rounded-full border-[35px] border-white/10" />

          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold tracking-wide text-blue-50 backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                PURCHASE MANAGEMENT
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Request for Quotation
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-blue-50/90 sm:text-base">
                RFQ transaction history and supplier requests.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={refreshing || loading}
                className={bannerSecondary}
              >
                <Spinner spinning={refreshing} />
                Refresh
              </button>

              {permissions.canCreate && (
                <button
                  type="button"
                  onClick={openCreate}
                  className={bannerPrimary}
                >
                  <span className="text-xl leading-none">+</span>
                  Create
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FEEDBACK */}
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold dark:bg-red-900/70">
            !
          </span>
          <div className="flex-1 pt-1">{error}</div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error"
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span>✓ {success}</span>
          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss success"
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      {screen === "list" ? (
        <>
          {/* SUMMARY CARDS */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Total RFQs
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                  #
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {rfqs.length}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Recorded RFQ documents
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Purchase Requisition Items
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-xl text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                  ▤
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {availableItems.length}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Available to quote
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Procurement Requisition Items
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                  ✓
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-300">
                {procurementItems.length}
              </p>
              <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                Available to quote
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-900/70 dark:from-amber-950/50 dark:to-slate-900">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                  Active Suppliers
                </p>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-xl text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                  !
                </span>
              </div>
              <p className="mt-4 text-3xl font-black tracking-tight text-amber-800 dark:text-amber-300">
                {suppliers.length}
              </p>
              <p className="mt-1 text-xs text-amber-700/70 dark:text-amber-400">
                Invitable vendors
              </p>
            </div>
          </div>

          {/* RFQ REGISTER */}
          <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  RFQ History
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Edit, view and print saved Request for Quotation documents.
                </p>
              </div>

              <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                {filteredRfqs.length} records
              </span>
            </div>

            <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6">
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search RFQ history..."
                aria-label="Search RFQ history"
                className={`${inputClass} md:max-w-md`}
              />
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 p-16">
                <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Loading RFQ history...
                </p>
              </div>
            ) : (
              <div className="w-full overflow-x-auto [scrollbar-width:thin]">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                        Transaction Number
                      </th>
                      <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                        Created From
                      </th>
                      <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                        Trandate
                      </th>
                      <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                        Location
                      </th>
                      <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                        Transaction Status
                      </th>
                      <th className="px-5 py-4 text-center font-bold text-slate-500 dark:text-slate-300">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredRfqs.map((rfq) => (
                      <tr
                        key={rfq.rfq_id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            onClick={() => openExisting(rfq, "view")}
                            className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                          >
                            {rfq.transaction_number}
                          </button>
                          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                            ID: {rfq.rfq_id}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {sourceLabel(
                              rfq.created_from === "Multiple Sources"
                                ? "MULTIPLE"
                                : rfq.created_from ===
                                    "Requisition for Procurement"
                                  ? SOURCE_PROCUREMENT
                                  : SOURCE_PURCHASE,
                            )}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {formatDate(rfq.transaction_date)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {rfq.location || "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <StatusBadge status={rfq.status} />
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => openExisting(rfq, "view")}
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                            >
                              View
                            </button>

                            {permissions.canUpdate && rfq.status === "DRAFT" && (
                              <button
                                type="button"
                                onClick={() => openExisting(rfq, "edit")}
                                className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                              >
                                Edit
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => downloadReport(rfq)}
                              className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
                            >
                              PDF
                            </button>

                            <button
                              type="button"
                              onClick={() => printReport(rfq)}
                              className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                              Print
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {!filteredRfqs.length && (
                      <tr>
                        <td colSpan={6} className="px-6 py-16 text-center">
                          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                            ▤
                          </div>
                          <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                            {search ? "No matching RFQs" : "No RFQs created yet"}
                          </p>
                          <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500 dark:text-slate-400">
                            Create an RFQ using approved Purchase Requisition
                            items or items from a Requisition for Procurement.
                          </p>
                          {!search && permissions.canCreate && (
                            <button
                              type="button"
                              onClick={openCreate}
                              className={`${primaryButton} mt-4`}
                            >
                              + Create RFQ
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
                Showing {filteredRfqs.length} of {rfqs.length} RFQ records
              </span>
              <span>Purchase Management</span>
            </div>
          </section>
        </>
      ) : (
        /* CREATE / EDIT / VIEW FORM */
        <div className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7">
          {/* FORM HEADER */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 lg:flex-row lg:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                {screen === "create" ? "+" : screen === "edit" ? "✎" : "▤"}
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  Request for Quotation
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {screen === "create"
                    ? "New RFQ transaction"
                    : screen === "edit"
                      ? "Edit RFQ transaction"
                      : "View RFQ transaction"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={status} />

              {screen !== "create" && (
                <>
                  <button
                    type="button"
                    onClick={() => downloadReport(selectedRecord)}
                    className={secondaryButton}
                  >
                    Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => printReport(selectedRecord)}
                    className={secondaryButton}
                  >
                    Print
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={goBackToList}
                className={secondaryButton}
              >
                Back
              </button>
            </div>
          </div>

          {/* 01 RFQ DETAILS */}
          <section>
            <SectionHead
              number="01"
              tone="blue"
              title="RFQ Details"
              description="General transaction information."
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="Transaction Number">
                <input
                  value={transactionNumber}
                  readOnly
                  className={readOnlyClass}
                />
              </Field>

              <Field label="Status">
                <select
                  value={status}
                  disabled={readOnly}
                  onChange={(event) => setStatus(event.target.value)}
                  className={inputClass}
                >
                  {[
                    "DRAFT",
                    "APPROVED",
                    "SENT",
                    "PARTIALLY_RECEIVED",
                    "RECEIVED",
                    "CLOSED",
                    "CANCELLED",
                  ].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Transaction Date">
                <input
                  type="date"
                  value={transactionDate}
                  disabled={readOnly}
                  onChange={(event) => setTransactionDate(event.target.value)}
                  className={inputClass}
                />
              </Field>

              <Field label="Subsidiary">
                <input
                  value={company.companyName || ""}
                  readOnly
                  className={readOnlyClass}
                />
              </Field>

              <Field label="Department">
                <input
                  value={[
                    ...new Set(
                      selectedItems
                        .map((item) => item.department)
                        .filter(Boolean),
                    ),
                  ].join(", ")}
                  readOnly
                  className={readOnlyClass}
                  placeholder="Derived from transaction lines"
                />
              </Field>

              <Field label="Project">
                <input
                  value={project}
                  disabled={readOnly}
                  onChange={(event) => setProject(event.target.value)}
                  className={inputClass}
                  placeholder="Enter project"
                />
              </Field>

              <Field label="Class">
                <input
                  value={[
                    ...new Set(
                      selectedItems
                        .map((item) => item.class_name)
                        .filter(Boolean),
                    ),
                  ].join(", ")}
                  readOnly
                  className={readOnlyClass}
                  placeholder="Derived from transaction lines"
                />
              </Field>

              <Field label="Location">
                <input
                  value={[
                    ...new Set(
                      selectedItems
                        .map((item) => item.location)
                        .filter(Boolean),
                    ),
                  ].join(", ")}
                  readOnly
                  className={readOnlyClass}
                  placeholder="Derived from transaction lines"
                />
              </Field>

              <Field label="Reference">
                <input
                  value={referenceNumber}
                  disabled={readOnly}
                  onChange={(event) => setReferenceNumber(event.target.value)}
                  className={inputClass}
                  placeholder="Enter reference"
                />
              </Field>
            </div>
          </section>

          {/* 02 TABS */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHead
              number="02"
              tone="indigo"
              title="Lines, Vendors and Quotations"
              description="Select items, invite suppliers, and compare quotations."
            />

            <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800">
              {tabList.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`border-b-2 px-3 py-3 text-sm font-semibold transition ${
                    activeTab === key
                      ? "border-blue-600 text-blue-700 dark:text-sky-300"
                      : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* TRANSACTION LINES */}
            {activeTab === "lines" && (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select items from approved Purchase Requisitions or
                    Requisitions for Procurement.
                  </p>

                  <input
                    value={itemSearch}
                    onChange={(event) => setItemSearch(event.target.value)}
                    className={`${inputClass} xl:max-w-xs`}
                    placeholder="Search transaction items..."
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Item Source:
                  </span>

                  {[
                    { value: "ALL", label: "All Sources" },
                    {
                      value: SOURCE_PURCHASE,
                      label: "Purchase Requisition",
                    },
                    {
                      value: SOURCE_PROCUREMENT,
                      label: "Requisition for Procurement",
                    },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setSourceFilter(option.value)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                        sourceFilter === option.value
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <CountCard
                    title="Available Purchase Requisition Items"
                    value={availableItems.length}
                  />
                  <CountCard
                    title="Available Procurement Requisition Items"
                    value={procurementItems.length}
                  />
                  <CountCard
                    title="Selected Transaction Lines"
                    value={selectedItemIds.length}
                    highlight
                  />
                </div>

                <div className={tableWrap}>
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800">
                      <tr>
                        <th className={thClass}>Select</th>
                        <th className={thClass}>Seq. ID</th>
                        <th className={thClass}>Created From</th>
                        <th className={thClass}>Req Number</th>
                        <th className={thClass}>Item Name</th>
                        <th className={thClass}>Item Description</th>
                        <th className={thClass}>Item Balance</th>
                        <th className={thClass}>UOM</th>
                        <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                          Enter Quantity
                        </th>
                        <th className={thClass}>Department</th>
                        <th className={thClass}>Class</th>
                        <th className={thClass}>Location</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {selectableItems.map((item) => {
                        const id = itemId(item);
                        const checked = selectedItemIds.includes(id);
                        const source = itemSource(item);

                        return (
                          <tr
                            key={`${source}-${id}`}
                            className={
                              checked
                                ? "bg-blue-50/60 dark:bg-blue-950/20"
                                : ""
                            }
                          >
                            <td className="px-4 py-3">
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={readOnly}
                                onChange={() => toggleItem(id)}
                                className="h-4 w-4 cursor-pointer rounded accent-blue-600"
                              />
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-bold">
                              {id}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span className="inline-flex rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                {sourceLabel(source)}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {item.procurement_transaction_number ||
                                item.req_number ||
                                item.source_transaction_number ||
                                "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold">
                              {item.item || "—"}
                            </td>
                            <td className="max-w-[220px] px-4 py-3">
                              {item.item_description || "—"}
                            </td>
                            <td className="px-4 py-3">
                              {formatQuantity(
                                item.item_balance ?? item.quantity,
                              )}
                            </td>
                            <td className="px-4 py-3">{item.uom || "—"}</td>
                            <td className="px-4 py-3 text-right font-bold">
                              {formatQuantity(item.quantity)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {item.department || "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {item.class_name || "—"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              {item.location || "—"}
                            </td>
                          </tr>
                        );
                      })}

                      {selectableItems.length === 0 && (
                        <tr>
                          <td
                            colSpan={12}
                            className="px-4 py-12 text-center text-slate-500"
                          >
                            No available items found for this source.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-700 dark:bg-slate-800/70 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-slate-500 dark:text-slate-400">
                    <span>
                      <strong className="text-slate-900 dark:text-white">
                        {selectedItemIds.length}
                      </strong>{" "}
                      selected line(s)
                    </span>
                    <span>
                      Purchase Requisition:{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {selectedPurchaseCount}
                      </strong>
                    </span>
                    <span>
                      Requisition for Procurement:{" "}
                      <strong className="text-slate-900 dark:text-white">
                        {selectedProcurementCount}
                      </strong>
                    </span>
                  </div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Total quantity:{" "}
                    <strong className="text-slate-900 dark:text-white">
                      {formatQuantity(totalQuantity)}
                    </strong>
                  </span>
                </div>
              </div>
            )}

            {/* VENDORS AND SUPPLIER QUOTATIONS */}
            {activeTab === "vendors" && (
              <div className="space-y-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Invite suppliers and record the quotations received from
                    them.
                  </p>

                  <input
                    value={supplierSearch}
                    onChange={(event) => setSupplierSearch(event.target.value)}
                    className={`${inputClass} sm:max-w-xs`}
                    placeholder="Search suppliers..."
                  />
                </div>

                {screen !== "create" && currentId && (
                  <div className="flex flex-col gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 text-sm text-slate-700 dark:border-indigo-900/60 dark:bg-indigo-950/20 dark:text-slate-200 sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      Record the supplier&apos;s received quotation against
                      this RFQ.
                    </span>
                    <button
                      type="button"
                      onClick={() => loadQuoteResponses(currentId)}
                      disabled={quoteLoading}
                      className="inline-flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-300"
                    >
                      <Spinner spinning={quoteLoading} />
                      Refresh responses
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {filteredSuppliers.map((supplier) => {
                    const id = Number(supplier.supplier_id);
                    const checked = selectedSupplierIds.includes(id);

                    const vendorRecord = quoteVendors.find(
                      (vendor) => Number(vendor.supplier_id) === id,
                    );

                    const quoteLines = vendorRecord
                      ? getQuoteLines(vendorRecord)
                      : [];

                    const hasQuote = quoteLines.length > 0;

                    const vendorStatus =
                      vendorRecord?.status ||
                      (checked ? "INVITED" : "NOT SELECTED");

                    const vendorId =
                      vendorRecord?.rfq_vendor_id ?? vendorRecord?.rfqVendorId;

                    return (
                      <div
                        key={id}
                        className={`rounded-2xl border p-4 ${
                          checked
                            ? "border-blue-300 bg-blue-50/60 dark:border-blue-800 dark:bg-blue-950/20"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={readOnly}
                            onChange={() => toggleSupplier(id)}
                            className="mt-1 h-4 w-4 cursor-pointer rounded accent-blue-600"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-bold text-slate-900 dark:text-white">
                                {supplier.supplier_name}
                              </p>

                              <StatusBadge status={vendorStatus} />
                            </div>

                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {supplier.supplier_code || `Supplier #${id}`}
                            </p>

                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {supplier.phone || supplier.email || ""}
                            </p>

                            {vendorRecord && (
                              <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                                {hasQuote ? (
                                  <>
                                    <span>
                                      {quoteLines.length} quoted line(s)
                                    </span>
                                    <span className="mx-1">•</span>
                                    <span>
                                      {formatMoney(
                                        quoteLines.reduce(
                                          (sum, line) =>
                                            sum + getQuoteAmount(line).total,
                                          0,
                                        ),
                                        vendorRecord.currency || "PKR",
                                      )}
                                    </span>
                                  </>
                                ) : (
                                  "Quotation not received yet"
                                )}
                              </div>
                            )}

                            {checked && currentId && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openQuoteEntry({
                                      ...vendorRecord,
                                      supplier_id: id,
                                      supplier_name: supplier.supplier_name,
                                      rfq_vendor_id: vendorId,
                                    })
                                  }
                                  disabled={
                                    !permissions.canUpdate ||
                                    !vendorId ||
                                    ["CLOSED", "CANCELLED"].includes(
                                      String(status).toUpperCase(),
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {hasQuote
                                    ? "Edit Quotation"
                                    : "+ Enter Quotation"}
                                </button>

                                {hasQuote && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openQuoteEntry({
                                        ...vendorRecord,
                                        supplier_id: id,
                                        supplier_name: supplier.supplier_name,
                                        rfq_vendor_id: vendorId,
                                      })
                                    }
                                    className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                  >
                                    View
                                  </button>
                                )}
                              </div>
                            )}

                            {checked && !currentId && (
                              <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                                Save this RFQ before entering quotations.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {filteredSuppliers.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No active suppliers found.
                  </p>
                )}

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-400">
                  {selectedSupplierIds.length} supplier(s) selected
                </div>

                {/* SUPPLIER RESPONSE SUMMARY */}
                {currentId && (
                  <div className="space-y-3 border-t border-slate-100 pt-5 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white">
                          Supplier Response Summary
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          Responses received for this RFQ.
                        </p>
                      </div>

                      <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {
                          quoteVendors.filter(
                            (vendor) => getQuoteLines(vendor).length > 0,
                          ).length
                        }{" "}
                        responses
                      </span>
                    </div>

                    {quoteLoading ? (
                      <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                        <Spinner spinning />
                        Loading supplier responses...
                      </div>
                    ) : quoteVendors.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                        No supplier quotation responses have been recorded yet.
                      </div>
                    ) : (
                      <div className={tableWrap}>
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 dark:bg-slate-800">
                            <tr>
                              <th className={thClass}>Supplier</th>
                              <th className={thClass}>Response Date</th>
                              <th className={thClass}>Validity</th>
                              <th className={thClass}>Delivery Days</th>
                              <th className={thClass}>Quoted Lines</th>
                              <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                                Quotation Total
                              </th>
                              <th className={thClass}>Status</th>
                            </tr>
                          </thead>

                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {quoteVendors.map((vendor) => {
                              const lines = getQuoteLines(vendor);
                              const total = lines.reduce(
                                (sum, line) =>
                                  sum + getQuoteAmount(line).total,
                                0,
                              );

                              return (
                                <tr key={vendor.rfq_vendor_id}>
                                  <td className="whitespace-nowrap px-4 py-3 font-bold">
                                    {vendor.supplier_name || "Supplier"}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3">
                                    {formatDate(vendor.response_date)}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3">
                                    {formatDate(vendor.validity_date)}
                                  </td>
                                  <td className="px-4 py-3">
                                    {vendor.delivery_days ?? "—"}
                                  </td>
                                  <td className="px-4 py-3">{lines.length}</td>
                                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold">
                                    {formatMoney(
                                      total,
                                      vendor.currency || "PKR",
                                    )}
                                  </td>
                                  <td className="whitespace-nowrap px-4 py-3">
                                    <StatusBadge
                                      status={vendor.status || "INVITED"}
                                    />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* COMPARISON STATEMENT */}
            {activeTab === "comparison" && (
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      Supplier Comparison Statement
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Compare submitted quotations by total quoted amount.
                    </p>
                  </div>

                  {currentId && (
                    <button
                      type="button"
                      onClick={() => loadQuoteResponses(currentId)}
                      disabled={quoteLoading}
                      className={secondaryButton}
                    >
                      <Spinner spinning={quoteLoading} />
                      Refresh Comparison
                    </button>
                  )}
                </div>

                {!currentId ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500 dark:border-slate-700">
                    Save the RFQ first to view supplier quotation comparisons.
                  </div>
                ) : quoteLoading ? (
                  <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                    <Spinner spinning />
                    Loading comparison...
                  </div>
                ) : comparisonRows.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                      No supplier quotations available
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Enter quotations in the Vendors tab to generate the
                      comparison statement.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <CountCard
                        title="Supplier Responses"
                        value={comparisonRows.length}
                      />
                      <CountCard
                        title="Lowest Quotation"
                        value={formatMoney(comparisonRows[0].total, "PKR")}
                        highlight
                      />
                      <CountCard title="RFQ Items" value={quoteItems.length} />
                    </div>

                    <div className={tableWrap}>
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 dark:bg-slate-800">
                          <tr>
                            <th className={thClass}>Rank</th>
                            <th className={thClass}>Supplier</th>
                            <th className={thClass}>Quoted Lines</th>
                            <th className={thClass}>Response Date</th>
                            <th className={thClass}>Delivery Days</th>
                            <th className={thClass}>Payment Terms</th>
                            <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                              Quotation Total
                            </th>
                          </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {comparisonRows.map((row, index) => (
                            <tr
                              key={row.vendor.rfq_vendor_id}
                              className={
                                index === 0
                                  ? "bg-emerald-50/60 dark:bg-emerald-950/20"
                                  : ""
                              }
                            >
                              <td className="whitespace-nowrap px-4 py-3 font-extrabold">
                                #{index + 1}
                                {index === 0 && (
                                  <span className="ml-2 text-[10px] font-bold text-emerald-600">
                                    Lowest
                                  </span>
                                )}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-bold">
                                {row.vendor.supplier_name}
                              </td>
                              <td className="px-4 py-3">{row.count}</td>
                              <td className="whitespace-nowrap px-4 py-3">
                                {formatDate(row.vendor.response_date)}
                              </td>
                              <td className="px-4 py-3">
                                {row.vendor.delivery_days ?? "—"}
                              </td>
                              <td className="px-4 py-3">
                                {row.vendor.payment_terms || "—"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-extrabold">
                                {formatMoney(
                                  row.total,
                                  row.vendor.currency || "PKR",
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Lowest quotation is ranked by the sum of submitted
                      quotation line totals. Compare delivery, validity and
                      payment terms before selecting a supplier.
                    </p>
                  </>
                )}
              </div>
            )}

            {/* RELATED TRANSACTIONS */}
            {activeTab === "related" && (
              <div className="space-y-3">
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Related Transactions
                </h3>

                {selectedItems.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Select transaction lines to view their source transactions.
                  </p>
                ) : (
                  <div className={tableWrap}>
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 dark:bg-slate-800">
                        <tr>
                          <th className={thClass}>Source Type</th>
                          <th className={thClass}>Source Transaction</th>
                          <th className={thClass}>Item ID</th>
                          <th className={thClass}>Item</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {selectedItems.map((item) => (
                          <tr key={itemKey(item)}>
                            <td className="px-4 py-3">
                              {sourceLabel(itemSource(item))}
                            </td>
                            <td className="px-4 py-3">
                              {item.procurement_transaction_number ||
                                item.req_number ||
                                item.source_transaction_number ||
                                "—"}
                            </td>
                            <td className="px-4 py-3">{itemId(item)}</td>
                            <td className="px-4 py-3">
                              {item.item || item.item_description || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* SYSTEM INFORMATION */}
            {activeTab === "system" && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field label="RFQ ID">
                  <input
                    value={currentId || "Not saved"}
                    readOnly
                    className={readOnlyClass}
                  />
                </Field>
                <Field label="Transaction Number">
                  <input
                    value={transactionNumber}
                    readOnly
                    className={readOnlyClass}
                  />
                </Field>
                <Field label="Subsidiary">
                  <input
                    value={company.companyName || "—"}
                    readOnly
                    className={readOnlyClass}
                  />
                </Field>
                <Field label="Created From">
                  <input
                    value={createdFromLabel}
                    readOnly
                    className={readOnlyClass}
                  />
                </Field>
              </div>
            )}
          </section>

          {/* 03 MEMO */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHead
              number="03"
              tone="emerald"
              title="Memo / Remarks"
              description="Add optional notes for this RFQ."
            />

            <textarea
              rows={4}
              value={memo}
              disabled={readOnly}
              onChange={(event) => setMemo(event.target.value)}
              className={inputClass}
              placeholder="Enter additional information..."
            />
          </section>

          {/* FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={goBackToList}
              className={secondaryButton}
            >
              Back to History
            </button>

            <div className="flex flex-wrap gap-3">
              {screen === "edit" &&
                permissions.canDelete &&
                status === "DRAFT" && (
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={saving}
                    className={dangerButton}
                  >
                    Delete
                  </button>
                )}

              {!readOnly && (
                <button
                  type="button"
                  onClick={handleSave}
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
                      <span>✓</span>
                      Save
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUPPLIER QUOTATION MODAL */}
      {quoteModalOpen && (
        <Modal onClose={closeQuoteModal}>
          <ModalHeader
            title="Supplier Quotation"
            subtitle={`${quoteVendor?.supplier_name || "Supplier"} • ${transactionNumber}`}
            onClose={closeQuoteModal}
            disabled={quoteSaving}
            badge={
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusClass(
                  quoteMode === "edit" ? "RESPONDED" : "INVITED",
                )}`}
              >
                {quoteMode === "edit" ? "EDIT RESPONSE" : "NEW RESPONSE"}
              </span>
            }
          />

          <div className="max-h-[75vh] flex-1 space-y-6 overflow-y-auto p-5 sm:p-7">
            <section>
              <SectionHead
                number="01"
                tone="blue"
                title="Quotation Information"
                description="Supplier response dates, currency, and terms."
              />

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <Field label="Supplier">
                  <input
                    value={quoteVendor?.supplier_name || ""}
                    readOnly
                    className={readOnlyClass}
                  />
                </Field>

                <Field label="Response Date">
                  <input
                    type="date"
                    value={quoteResponseDate}
                    onChange={(event) => setQuoteResponseDate(event.target.value)}
                    className={inputClass}
                  />
                </Field>

                <Field label="Quotation Valid Until">
                  <input
                    type="date"
                    value={quoteValidityDate}
                    min={quoteResponseDate || today()}
                    onChange={(event) => setQuoteValidityDate(event.target.value)}
                    className={inputClass}
                  />
                </Field>

                <Field label="Delivery Days">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={quoteDeliveryDays}
                    onChange={(event) => setQuoteDeliveryDays(event.target.value)}
                    className={inputClass}
                    placeholder="e.g. 15"
                  />
                </Field>

                <Field label="Currency">
                  <select
                    value={quoteCurrency}
                    onChange={(event) => setQuoteCurrency(event.target.value)}
                    className={inputClass}
                  >
                    <option value="PKR">PKR</option>
                    <option value="USD">USD</option>
                    <option value="EUR">EUR</option>
                    <option value="GBP">GBP</option>
                    <option value="AED">AED</option>
                    <option value="SAR">SAR</option>
                  </select>
                </Field>

                <Field label="Payment Terms">
                  <input
                    value={quotePaymentTerms}
                    onChange={(event) => setQuotePaymentTerms(event.target.value)}
                    className={inputClass}
                    placeholder="e.g. 30 Days"
                  />
                </Field>
              </div>
            </section>

            <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
              <SectionHead
                number="02"
                tone="indigo"
                title="Quotation Items"
                description={`Enter the supplier's offered quantity and prices. ${quoteItems.length} RFQ item(s).`}
              />

              <div className={tableWrap}>
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800">
                    <tr>
                      <th className={thClass}>Item</th>
                      <th className={thClass}>Description</th>
                      <th className={thClass}>UOM</th>
                      <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                        Requested Qty
                      </th>
                      <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                        Quoted Qty
                      </th>
                      <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                        Unit Price
                      </th>
                      <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                        Discount
                      </th>
                      <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                        Tax %
                      </th>
                      <th className="px-4 py-3 text-right font-bold text-slate-500 dark:text-slate-300">
                        Line Total
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {quoteItems.map((line, index) => {
                      const amount = getQuoteAmount(line);

                      return (
                        <tr key={line.rfqItemId}>
                          <td className="whitespace-nowrap px-4 py-3 font-bold">
                            {line.item || `Item ${index + 1}`}
                          </td>
                          <td className="max-w-[180px] px-4 py-3">
                            {line.description || "—"}
                          </td>
                          <td className="px-4 py-3">{line.uom || "—"}</td>
                          <td className="px-4 py-3 text-right">
                            {formatQuantity(line.requestedQuantity)}
                          </td>
                          <td className="w-32 px-2 py-3">
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={line.quotedQuantity}
                              onChange={(event) =>
                                updateQuoteLine(
                                  index,
                                  "quotedQuantity",
                                  event.target.value,
                                )
                              }
                              className={`${inputClass} min-w-[105px] text-right`}
                            />
                          </td>
                          <td className="w-36 px-2 py-3">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={line.unitPrice}
                              onChange={(event) =>
                                updateQuoteLine(
                                  index,
                                  "unitPrice",
                                  event.target.value,
                                )
                              }
                              className={`${inputClass} min-w-[115px] text-right`}
                              placeholder="0"
                            />
                          </td>
                          <td className="w-32 px-2 py-3">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={line.discountAmount}
                              onChange={(event) =>
                                updateQuoteLine(
                                  index,
                                  "discountAmount",
                                  event.target.value,
                                )
                              }
                              className={`${inputClass} min-w-[105px] text-right`}
                            />
                          </td>
                          <td className="w-28 px-2 py-3">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={line.taxRate}
                              onChange={(event) =>
                                updateQuoteLine(
                                  index,
                                  "taxRate",
                                  event.target.value,
                                )
                              }
                              className={`${inputClass} min-w-[90px] text-right`}
                            />
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-bold">
                            {formatMoney(amount.total, quoteCurrency)}
                          </td>
                        </tr>
                      );
                    })}

                    {quoteItems.length === 0 && (
                      <tr>
                        <td
                          colSpan={9}
                          className="px-4 py-12 text-center text-slate-500"
                        >
                          No RFQ items are available for quotation.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
              <SectionHead
                number="03"
                tone="emerald"
                title="Remarks and Summary"
                description="Add supplier remarks and review the quotation totals."
              />

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
                <div>
                  <label className={labelClass}>Supplier Remarks</label>
                  <textarea
                    rows={5}
                    value={quoteNotes}
                    onChange={(event) => setQuoteNotes(event.target.value)}
                    className={inputClass}
                    placeholder="Enter supplier remarks, delivery conditions or other quotation details..."
                  />
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                  <div className="mb-4 flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      Quotation Summary
                    </h4>
                    <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                      {quoteCurrency}
                    </span>
                  </div>

                  <div className="space-y-3 text-sm">
                    <SummaryLine
                      label="Gross Amount"
                      value={formatMoney(quoteTotals.gross, quoteCurrency)}
                    />
                    <SummaryLine
                      label="Discount"
                      value={formatMoney(quoteTotals.discount, quoteCurrency)}
                    />
                    <SummaryLine
                      label="Tax"
                      value={formatMoney(quoteTotals.tax, quoteCurrency)}
                    />
                    <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                      <SummaryLine
                        label="Total Quotation"
                        value={formatMoney(quoteTotals.total, quoteCurrency)}
                        strong
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-5 text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
              Saving this response changes the supplier status to RESPONDED and
              makes the quotation available for import into Purchase Quotations.
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <button
              type="button"
              onClick={closeQuoteModal}
              disabled={quoteSaving}
              className={secondaryButton}
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={saveSupplierQuote}
              disabled={quoteSaving || quoteItems.length === 0}
              className={`${primaryButton} min-w-[220px]`}
            >
              {quoteSaving ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Saving Response...
                </>
              ) : (
                <>
                  <span>✓</span>
                  Save Supplier Quotation
                </>
              )}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}