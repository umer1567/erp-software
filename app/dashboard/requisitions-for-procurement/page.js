"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";

/* =========================================================
   STYLE CONSTANTS (same as Sales Invoices)
========================================================= */

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const indigoButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60";

// Banner buttons (white text on the blue gradient)
const bannerSecondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-white shadow-sm backdrop-blur-sm transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50";

const bannerPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-700 shadow-lg shadow-blue-950/10 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50";

const checkboxClass =
  "h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 accent-blue-600 focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50";

const thClass =
  "px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300";

function formatDate(value) {
  if (!value) return "-";

  const datePart = String(value).slice(0, 10);
  const [year, month, day] = datePart.split("-");

  if (!year || !month || !day) return String(value);

  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC",
  ];

  return `${day}-${months[Number(month) - 1] || month}-${year}`;
}

function getTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatQuantity(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return value ?? "-";

  return number.toLocaleString("en-US", {
    maximumFractionDigits: 3,
  });
}

function getItemId(row) {
  const id = Number(row?.seq_id);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function Modal({ children, onClose }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="my-auto flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ title, subtitle, onClose, disabled = false }) {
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
  );
}

function CountBadge({ count }) {
  if (!(count > 0)) return null;

  return (
    <span className="rounded-lg bg-black/10 px-2 py-0.5 text-xs">{count}</span>
  );
}

export default function RequisitionForProcurementPage() {
  const [rows, setRows] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);

  // Permissions
  const [canCreate, setCanCreate] = useState(false);
  const [canCreateRFQ, setCanCreateRFQ] = useState(false);
  const [permissionLoading, setPermissionLoading] = useState(true);

  // Page loading
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [creatingType, setCreatingType] = useState("");

  // Messages and search
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  // RFQ dialog
  const [showRFQModal, setShowRFQModal] = useState(false);
  const [rfqDate, setRfqDate] = useState(getTodayDate);
  const [rfqStatus, setRfqStatus] = useState("DRAFT");

  // Supplier selection
  const [suppliers, setSuppliers] = useState([]);
  const [selectedSupplierIds, setSelectedSupplierIds] = useState([]);
  const [suppliersLoading, setSuppliersLoading] = useState(false);

  const canSelectItems = canCreate || canCreateRFQ;

  // --------------------------------------------------
  // LOAD APPROVED PURCHASE REQUISITION ITEMS
  // AND USER PERMISSIONS
  // --------------------------------------------------

  const loadRows = useCallback(async (signal) => {
    setLoading(true);
    setPermissionLoading(true);
    setError("");

    try {
      const response = await fetch("/api/procurement-requisitions", {
        method: "GET",
        cache: "no-store",
        signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load requisition items.");
      }

      setRows(Array.isArray(data.rows) ? data.rows : []);

      setCanCreate(data.permissions?.canCreate === true);

      setCanCreateRFQ(data.permissions?.canCreateRFQ === true);

      setSelectedIds([]);
    } catch (err) {
      if (err.name !== "AbortError") {
        setCanCreate(false);
        setCanCreateRFQ(false);

        setError(
          err.message || "Unable to load Procurement Requisition items.",
        );
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setPermissionLoading(false);
      }
    }
  }, []);

  // --------------------------------------------------
  // INITIAL PAGE LOAD
  // --------------------------------------------------

  useEffect(() => {
    const controller = new AbortController();

    const startLoading = () => {
      if (!controller.signal.aborted) {
        loadRows(controller.signal);
      }
    };

    queueMicrotask(startLoading);

    return () => {
      controller.abort();
    };
  }, [loadRows]);

  // --------------------------------------------------
  // SEARCH
  // --------------------------------------------------

  const filteredRows = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return rows;

    return rows.filter((row) => {
      const searchable = [
        row.seq_id,
        row.req_date,
        row.req_number,
        row.item,
        row.item_description,
        row.uom,
        row.quantity_enter,
        row.department,
        row.class_name,
        row.location,
      ]
        .map((item) => String(item ?? ""))
        .join(" ")
        .toLowerCase();

      return searchable.includes(value);
    });
  }, [rows, search]);

  // --------------------------------------------------
  // VISIBLE ITEM IDS
  // --------------------------------------------------

  const visibleIds = useMemo(() => {
    return filteredRows.map(getItemId).filter((id) => id !== null);
  }, [filteredRows]);

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const someVisibleSelected = visibleIds.some((id) => selectedIds.includes(id));

  // --------------------------------------------------
  // SELECTED QUANTITY
  // --------------------------------------------------

  const totalQuantity = useMemo(() => {
    return selectedIds.reduce((total, id) => {
      const row = rows.find((item) => getItemId(item) === id);

      return total + Number(row?.quantity_enter || 0);
    }, 0);
  }, [rows, selectedIds]);

  // --------------------------------------------------
  // SELECT / DESELECT ONE ITEM
  // --------------------------------------------------

  const toggleRow = useCallback(
    (rawId) => {
      if (!canSelectItems || creating) return;

      const id = Number(rawId);

      if (!Number.isSafeInteger(id) || id <= 0) return;

      setSelectedIds((previous) => {
        if (previous.includes(id)) {
          return previous.filter((selectedId) => selectedId !== id);
        }

        return [...previous, id];
      });

      setError("");
      setSuccess("");
    },
    [canSelectItems, creating],
  );

  // --------------------------------------------------
  // SELECT / DESELECT ALL VISIBLE ITEMS
  // --------------------------------------------------

  const toggleAll = useCallback(() => {
    if (!canSelectItems || creating) return;

    setSelectedIds((previous) => {
      const everySelected =
        visibleIds.length > 0 && visibleIds.every((id) => previous.includes(id));

      if (everySelected) {
        return previous.filter((id) => !visibleIds.includes(id));
      }

      return [...new Set([...previous, ...visibleIds])];
    });

    setError("");
    setSuccess("");
  }, [visibleIds, canSelectItems, creating]);

  // --------------------------------------------------
  // CREATE PROCUREMENT REQUISITION
  // --------------------------------------------------

  const handleCreate = async () => {
    if (permissionLoading || !canCreate) {
      setError(
        "You do not have permission to create Procurement Requisitions.",
      );
      return;
    }

    if (creating) return;

    if (selectedIds.length === 0) {
      setError("Please select at least one item.");
      return;
    }

    const confirmed = window.confirm(
      `Create one Procurement Requisition for ${selectedIds.length} selected item(s)?`,
    );

    if (!confirmed) return;

    setCreating(true);
    setCreatingType("procurement");
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/procurement-requisitions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          selectedItemIds: selectedIds,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to create Procurement Requisition.",
        );
      }

      const transactionNumber = data.procurement?.transactionNumber || "-";

      setSelectedIds([]);

      setSuccess(
        `${data.message || "Procurement Requisition created successfully."} Transaction Number: ${transactionNumber}`,
      );

      await loadRows();
    } catch (err) {
      setError(err.message || "Unable to create Procurement Requisition.");
    } finally {
      setCreating(false);
      setCreatingType("");
    }
  };

  // --------------------------------------------------
  // LOAD SUPPLIERS FOR RFQ
  // --------------------------------------------------

  const loadSuppliers = async () => {
    setSuppliersLoading(true);
    setError("");

    try {
      /*
       * The existing RFQ GET endpoint returns active suppliers.
       * It also requires rfqs:view permission.
       */
      const response = await fetch("/api/rfqs", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to load suppliers. Check your RFQ view permission.",
        );
      }

      const supplierRows = Array.isArray(data.suppliers) ? data.suppliers : [];

      setSuppliers(supplierRows);

      if (supplierRows.length === 0) {
        setSelectedSupplierIds([]);
        setError(
          "No active suppliers are available. Add or activate a supplier before creating an RFQ.",
        );
      }
    } catch (err) {
      setSuppliers([]);
      setSelectedSupplierIds([]);

      setError(err.message || "Unable to load suppliers.");
    } finally {
      setSuppliersLoading(false);
    }
  };

  // --------------------------------------------------
  // OPEN RFQ DIALOG
  // --------------------------------------------------

  const handleOpenRFQ = async () => {
    if (permissionLoading || !canCreateRFQ) {
      setError("You do not have permission to create RFQs.");
      return;
    }

    if (creating) return;

    if (selectedIds.length === 0) {
      setError("Please select at least one item.");
      return;
    }

    setError("");
    setSuccess("");

    setRfqDate(getTodayDate());
    setRfqStatus("DRAFT");
    setSelectedSupplierIds([]);
    setShowRFQModal(true);

    await loadSuppliers();
  };

  // --------------------------------------------------
  // SELECT / DESELECT SUPPLIER
  // --------------------------------------------------

  const toggleSupplier = (supplierId) => {
    const id = Number(supplierId);

    if (!Number.isSafeInteger(id) || id <= 0) return;

    setSelectedSupplierIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((selectedId) => selectedId !== id);
      }

      return [...previous, id];
    });

    setError("");
  };

  const toggleAllSuppliers = () => {
    if (selectedSupplierIds.length === suppliers.length) {
      setSelectedSupplierIds([]);
    } else {
      setSelectedSupplierIds(
        suppliers
          .map((supplier) => Number(supplier.supplier_id))
          .filter((id) => Number.isSafeInteger(id) && id > 0),
      );
    }
  };

  // --------------------------------------------------
  // CREATE RFQ
  // --------------------------------------------------

  const handleCreateRFQ = async (event) => {
    event.preventDefault();

    if (!canCreateRFQ) {
      setError("You do not have permission to create RFQs.");
      return;
    }

    if (creating) return;

    if (selectedIds.length === 0) {
      setError("Please select at least one Purchase Requisition item.");
      return;
    }

    if (!rfqDate) {
      setError("Please select an RFQ transaction date.");
      return;
    }

    if (selectedSupplierIds.length === 0) {
      setError("Please select at least one supplier.");
      return;
    }

    const confirmed = window.confirm(
      `Create an RFQ for ${selectedIds.length} selected Purchase Requisition item(s) and ${selectedSupplierIds.length} supplier(s)?`,
    );

    if (!confirmed) return;

    setCreating(true);
    setCreatingType("rfq");
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/rfqs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transactionDate: rfqDate,
          status: rfqStatus,
          selectedItems: selectedIds.map((id) => ({
            sourceType: "PURCHASE_REQUISITION",
            sourceItemId: id,
          })),
          supplierIds: selectedSupplierIds,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create RFQ.");
      }

      const transactionNumber = data.rfq?.transactionNumber || "-";

      setSelectedIds([]);
      setShowRFQModal(false);

      setSuccess(
        `${data.message || "RFQ created successfully."} RFQ Number: ${transactionNumber}. The selected items have been removed from this available list.`,
      );

      /*
       * Refresh the source list.
       * The API excludes items already linked to RFQs.
       * Original Purchase Requisition records are not deleted.
       */
      await loadRows();
    } catch (err) {
      setError(err.message || "Unable to create RFQ.");
    } finally {
      setCreating(false);
      setCreatingType("");
    }
  };

  // --------------------------------------------------
  // CLOSE RFQ DIALOG
  // --------------------------------------------------

  const handleCloseRFQ = () => {
    if (creating) return;

    setShowRFQModal(false);
    setError("");
  };

  // --------------------------------------------------
  // REFRESH
  // --------------------------------------------------

  const handleRefresh = () => {
    if (creating) return;

    setError("");
    setSuccess("");
    setSearch("");
    loadRows();
  };

  const selectedCount = selectedIds.length;

  return (
    <div className="procurement-requisition-page erp-listing-bg min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8">
      <style jsx global>{`
        .procurement-requisition-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .procurement-requisition-page {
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

        .procurement-requisition-page * {
          box-sizing: border-box;
        }

        .procurement-requisition-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .procurement-requisition-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .procurement-requisition-page input[type="text"],
        .procurement-requisition-page input[type="search"],
        .procurement-requisition-page input[type="date"],
        .procurement-requisition-page select {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .procurement-requisition-page input[type="text"],
        html[data-theme="dark"]
          .procurement-requisition-page
          input[type="search"],
        html[data-theme="dark"] .procurement-requisition-page input[type="date"],
        html[data-theme="dark"] .procurement-requisition-page select {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"]
          .procurement-requisition-page
          input::placeholder {
          color: #94a3b8;
        }

        .procurement-requisition-page input:focus,
        .procurement-requisition-page select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .procurement-requisition-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .procurement-requisition-page th {
          white-space: nowrap;
        }
      `}</style>

      {/* PAGE HEADER BANNER */}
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
              Requisition for Procurement
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-6 text-blue-50/90 sm:text-base">
              Select approved Purchase Requisition items and create a
              Procurement Requisition or RFQ.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading || creating}
              className={bannerSecondary}
            >
              <span
                className={`text-base leading-none ${
                  loading ? "inline-block animate-spin" : ""
                }`}
              >
                ↻
              </span>
              Refresh
            </button>

            {!permissionLoading && canCreateRFQ && (
              <button
                type="button"
                onClick={handleOpenRFQ}
                disabled={creating || loading || selectedCount === 0}
                className={bannerSecondary}
              >
                <span className="text-lg leading-none">+</span>
                Create RFQ
                <CountBadge count={selectedCount} />
              </button>
            )}

            {!permissionLoading && canCreate && (
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating || loading || selectedCount === 0}
                className={bannerPrimary}
              >
                {creating && creatingType === "procurement" ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <span className="text-xl leading-none">+</span>
                )}

                {creating && creatingType === "procurement"
                  ? "Creating..."
                  : "Create Procurement Requisition"}

                <CountBadge count={selectedCount} />
              </button>
            )}
          </div>
        </div>
      </div>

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

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Available Items
            </p>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
              #
            </span>
          </div>
          <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            {rows.length}
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            Approved requisition items
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Selected Items
            </p>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-xl text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
              ✓
            </span>
          </div>
          <p className="mt-4 text-3xl font-black tracking-tight text-indigo-700 dark:text-indigo-300">
            {selectedCount}
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            Ready to convert
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
              Selected Quantity
            </p>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
              Σ
            </span>
          </div>
          <p className="mt-4 text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-300">
            {formatQuantity(totalQuantity)}
          </p>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            Total of selected items
          </p>
        </div>
      </div>

      {/* APPROVED REQUISITIONS REGISTER */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Approved Purchase Requisitions
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Only items not previously converted into a Procurement
              Requisition or RFQ are displayed.
            </p>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            {rows.length} records
          </span>
        </div>

        <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6">
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search requisitions..."
            aria-label="Search requisitions"
            className={`${inputClass} md:max-w-md`}
          />
        </div>

        {/* SELECTION TOOLBAR */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-800/50 sm:px-6">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleAll}
              disabled={
                !canSelectItems ||
                permissionLoading ||
                loading ||
                creating ||
                visibleIds.length === 0
              }
              className={checkboxClass}
            />
            Select all visible items
          </label>

          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {selectedCount} selected
            {someVisibleSelected && !allVisibleSelected
              ? " (partially selected)"
              : ""}
          </span>
        </div>

        {/* TABLE */}
        <div className="w-full overflow-x-auto [scrollbar-width:thin]">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800">
              <tr>
                <th className="w-14 px-5 py-4 text-center font-bold text-slate-500 dark:text-slate-300">
                  Select
                </th>
                <th className={thClass}>Seq. Id</th>
                <th className={thClass}>Req Date</th>
                <th className={thClass}>Req Number</th>
                <th className={thClass}>Item</th>
                <th className={thClass}>Item Description</th>
                <th className={thClass}>UOM</th>
                <th className="px-5 py-4 text-right font-bold text-slate-500 dark:text-slate-300">
                  Quantity Enter
                </th>
                <th className={thClass}>Department</th>
                <th className={thClass}>Class</th>
                <th className={thClass}>Location</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={11} className="px-6 py-16 text-center">
                    <LoaderCircle
                      size={28}
                      className="mx-auto animate-spin text-blue-600"
                    />
                    <p className="mt-3 text-sm font-medium text-slate-500 dark:text-slate-400">
                      Loading approved requisitions...
                    </p>
                  </td>
                </tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-6 py-16 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                      ▤
                    </div>
                    <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                      No available requisition items
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Approved items will appear here until they are converted
                      into a Procurement Requisition or RFQ.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, index) => {
                  const id = getItemId(row);

                  const checked = id !== null && selectedIds.includes(id);

                  return (
                    <tr
                      key={id ?? `row-${index}`}
                      className={
                        checked
                          ? "bg-blue-50/70 dark:bg-blue-950/20"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      }
                    >
                      <td className="px-5 py-4 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (id !== null) {
                              toggleRow(id);
                            }
                          }}
                          disabled={
                            !canSelectItems ||
                            permissionLoading ||
                            id === null ||
                            loading ||
                            creating
                          }
                          className={checkboxClass}
                          aria-label={`Select requisition item ${row.seq_id}`}
                        />
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-extrabold tabular-nums text-slate-800 dark:text-slate-100">
                        {row.seq_id ?? "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {formatDate(row.req_date)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {row.req_number || "-"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800 dark:text-slate-100">
                        {row.item || "-"}
                      </td>

                      <td className="max-w-xs px-5 py-4 text-slate-600 dark:text-slate-300">
                        <span className="block truncate">
                          {row.item_description || "-"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {row.uom || "-"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                        {formatQuantity(row.quantity_enter)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {row.department || "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {row.class_name || "-"}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {row.location || "-"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* TABLE FOOTER */}
        <div className="flex flex-col justify-between gap-3 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center sm:px-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Showing{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {filteredRows.length}
            </strong>{" "}
            of{" "}
            <strong className="text-slate-700 dark:text-slate-200">
              {rows.length}
            </strong>{" "}
            available items
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {canCreate && (
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating || loading || selectedCount === 0}
                className={primaryButton}
              >
                {creating && creatingType === "procurement" ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <span className="text-lg leading-none">+</span>
                )}

                {creating && creatingType === "procurement"
                  ? "Creating..."
                  : "Create Procurement Requisition"}

                {selectedCount > 0 && ` (${selectedCount})`}
              </button>
            )}

            {canCreateRFQ && (
              <button
                type="button"
                onClick={handleOpenRFQ}
                disabled={creating || loading || selectedCount === 0}
                className={indigoButton}
              >
                <span className="text-lg leading-none">+</span>
                Create RFQ
                {selectedCount > 0 && ` (${selectedCount})`}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* WORKFLOW INFORMATION */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <p className="text-sm font-bold text-slate-900 dark:text-white">
          Procurement workflow
        </p>

        <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
          Select approved Purchase Requisition items and either create a
          Procurement Requisition or send them directly to an RFQ. Once
          converted, those items are removed from this available list. Original
          Purchase Requisition records are preserved, and no inventory balances
          are changed by these actions.
        </p>
      </div>

      {/* CREATE RFQ MODAL */}
      {showRFQModal && (
        <Modal onClose={handleCloseRFQ}>
          <ModalHeader
            title="Create Request for Quotation"
            subtitle="Create an RFQ from selected Purchase Requisition items."
            onClose={handleCloseRFQ}
            disabled={creating}
          />

          <form onSubmit={handleCreateRFQ} className="flex min-h-0 flex-1 flex-col">
            <div className="max-h-[70vh] flex-1 space-y-6 overflow-y-auto p-5 sm:p-7">
              {/* SELECTED ITEMS SUMMARY */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      Selected Purchase Requisition items
                    </p>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      These items will be linked directly to the new RFQ.
                    </p>
                  </div>

                  <div className="rounded-xl bg-white px-4 py-2 text-center ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
                    <p className="text-2xl font-black tabular-nums text-blue-700 dark:text-blue-300">
                      {selectedCount}
                    </p>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Items
                    </p>
                  </div>
                </div>
              </div>

              {/* DATE AND STATUS */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Transaction Date *</label>

                  <input
                    type="date"
                    value={rfqDate}
                    onChange={(event) => setRfqDate(event.target.value)}
                    required
                    disabled={creating}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>RFQ Status</label>

                  <select
                    value={rfqStatus}
                    onChange={(event) => setRfqStatus(event.target.value)}
                    disabled={creating}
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
                </div>
              </div>

              {/* SUPPLIERS */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="text-sm font-bold text-slate-900 dark:text-white">
                      Select Suppliers <span className="text-red-500">*</span>
                    </label>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Select one or more suppliers to invite for quotation.
                    </p>
                  </div>

                  {suppliers.length > 0 && (
                    <button
                      type="button"
                      onClick={toggleAllSuppliers}
                      disabled={suppliersLoading || creating}
                      className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                    >
                      {selectedSupplierIds.length === suppliers.length
                        ? "Deselect All"
                        : "Select All"}
                    </button>
                  )}
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                  {suppliersLoading ? (
                    <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500 dark:text-slate-400">
                      <LoaderCircle
                        size={19}
                        className="animate-spin text-blue-600"
                      />
                      Loading active suppliers...
                    </div>
                  ) : suppliers.length === 0 ? (
                    <div className="p-8 text-center">
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        No active suppliers found
                      </p>

                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Add or activate suppliers before creating an RFQ.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                      {suppliers.map((supplier) => {
                        const id = Number(supplier.supplier_id);

                        const checked = selectedSupplierIds.includes(id);

                        return (
                          <label
                            key={id}
                            className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition ${
                              checked
                                ? "bg-blue-50 dark:bg-blue-950/30"
                                : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSupplier(id)}
                              disabled={creating}
                              className={checkboxClass}
                            />

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                                {supplier.supplier_name || "Unnamed Supplier"}
                              </p>

                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {supplier.supplier_code || "No supplier code"}
                                {supplier.phone ? ` • ${supplier.phone}` : ""}
                              </p>
                            </div>

                            {checked && (
                              <span className="shrink-0 font-bold text-blue-600 dark:text-blue-300">
                                ✓
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>

                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  {selectedSupplierIds.length} supplier(s) selected
                </p>
              </div>

              {/* RFQ INFORMATION */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/70">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  RFQ creation information
                </p>

                <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-600 dark:text-slate-300">
                  <li>• The RFQ number will be generated automatically.</li>
                  <li>
                    • Selected items will retain their original Purchase
                    Requisition linkage.
                  </li>
                  <li>
                    • Successfully linked items will no longer appear in this
                    selection list.
                  </li>
                  <li>
                    • Original Purchase Requisition records will not be deleted.
                  </li>
                </ul>
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:px-7">
              <button
                type="button"
                onClick={handleCloseRFQ}
                disabled={creating}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  creating ||
                  suppliersLoading ||
                  suppliers.length === 0 ||
                  selectedSupplierIds.length === 0 ||
                  !rfqDate ||
                  selectedCount === 0
                }
                className={`${primaryButton} min-w-[160px]`}
              >
                {creating && creatingType === "rfq" ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <span>✓</span>
                )}

                {creating && creatingType === "rfq"
                  ? "Creating RFQ..."
                  : "Create RFQ"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}