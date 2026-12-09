"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

const INITIAL_DATA = {
  challans: [],
  company: null,
};

const INITIAL_PERMISSIONS = {
  canView: false,
  canCreate: false,
  canUpdate: false,
  canDelete: false,
  canViewPending: false,
};

const REGISTER_COLUMNS = [
  { key: "transaction_date", label: "Tran Date" },
  { key: "transaction_number", label: "Transaction Number" },
  { key: "customer_name", label: "Customer" },
  { key: "warehouse_name", label: "Location Name" },
  { key: "source_order_number", label: "Created From" },
  { key: "status", label: "Status" },
  { key: "document_status", label: "Document Status" },
  { key: "gross_amount", label: "Gross Amount" },
];

const DEFAULT_VISIBLE_COLUMNS = REGISTER_COLUMNS.map((column) => column.key);

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const toBoolean = (value) =>
  value === true ||
  value === 1 ||
  value === "1" ||
  String(value).toLowerCase() === "true";

const money = (value, currency = "PKR") => {
  try {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: currency || "PKR",
      maximumFractionDigits: 2,
    }).format(Number(value || 0));
  } catch {
    return `PKR ${Number(value || 0).toLocaleString("en-PK", {
      maximumFractionDigits: 2,
    })}`;
  }
};

const dateText = (value) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10);
  }

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function normalizeData(result) {
  return {
    challans: Array.isArray(result?.challans) ? result.challans : [],
    company: result?.company || null,
  };
}

function normalizePermissions(result) {
  const rows = Array.isArray(result?.permissions) ? result.permissions : [];

  const delivery = rows.find(
    (item) => item.permission_key === "delivery_challans",
  );

  const pending = rows.find(
    (item) => item.permission_key === "pending_delivery_challans",
  );

  return {
    canView: toBoolean(delivery?.can_view),
    canCreate: toBoolean(delivery?.can_create),
    canUpdate: toBoolean(delivery?.can_update),
    canDelete: toBoolean(delivery?.can_delete),
    canViewPending: toBoolean(pending?.can_view),
  };
}

function Icon({ name, className = "h-5 w-5" }) {
  const paths = {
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
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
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

export default function DeliveryChallansPage() {
  const [data, setData] = useState(INITIAL_DATA);
  const [permissions, setPermissions] = useState(INITIAL_PERMISSIONS);

  const [loading, setLoading] = useState(true);
  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [view, setView] = useState("table");
  const [requesting, setRequesting] = useState(false);

  // Column dropdown state.
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_VISIBLE_COLUMNS);

  // Reference used to detect clicks outside the Columns dropdown.
  const columnsMenuRef = useRef(null);

  /*
   * Close Columns dropdown when clicking outside.
   * Also close it when Escape is pressed.
   */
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

  /*
   * Toggle an individual table column.
   */
  const toggleColumn = useCallback((columnKey) => {
    setVisibleColumns((previous) => {
      if (previous.includes(columnKey)) {
        return previous.filter((key) => key !== columnKey);
      }

      return [...previous, columnKey];
    });
  }, []);

  /*
   * Show all columns.
   */
  const showAllColumns = useCallback(() => {
    setVisibleColumns(DEFAULT_VISIBLE_COLUMNS);
  }, []);

  /*
   * Load current user's permissions.
   */
  const loadPermissions = useCallback(async () => {
    try {
      const response = await fetch("/api/permissions/current", {
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Could not load user permissions.");
      }

      setPermissions(normalizePermissions(result));
    } catch (err) {
      console.error("Delivery Challans permission error:", err);

      setPermissions(INITIAL_PERMISSIONS);
    } finally {
      setPermissionsLoading(false);
    }
  }, []);

  /*
   * Load Delivery Challans.
   */
  const loadChallans = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setRequesting(true);
    }

    setError("");

    try {
      const response = await fetch("/api/delivery-challans", {
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not load Delivery Challans.");
      }

      setData(normalizeData(result));
    } catch (err) {
      setError(err.message || "Could not load Delivery Challans.");
    } finally {
      setLoading(false);
      setRequesting(false);
    }
  }, []);

  /*
   * Initial data loading.
   */
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadChallans();
    }, 0);

    return () => {
      clearTimeout(timer);
    };
  }, [loadChallans]);

  /*
   * Initial permission loading.
   */
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPermissions();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadPermissions]);

  /*
   * Refresh permissions when User Rights are updated.
   */
  useEffect(() => {
    const handlePermissionsUpdated = () => {
      void loadPermissions();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void loadPermissions();
      }
    };

    window.addEventListener(
      "erp-permissions-updated",
      handlePermissionsUpdated,
    );

    window.addEventListener("focus", handlePermissionsUpdated);

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener(
        "erp-permissions-updated",
        handlePermissionsUpdated,
      );

      window.removeEventListener("focus", handlePermissionsUpdated);

      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [loadPermissions]);

  /*
   * Refresh records and permissions.
   */
  const handleRefresh = useCallback(async () => {
    await Promise.all([loadChallans(true), loadPermissions()]);
  }, [loadChallans, loadPermissions]);

  /*
   * Search and status filtering.
   */
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return (data.challans || []).filter((row) => {
      const matchesStatus =
        statusFilter === "ALL" ||
        String(row.status || "").toUpperCase() === statusFilter;

      const searchable = [
        row.transaction_number,
        row.customer_name,
        row.warehouse_name,
        row.source_order_number,
        row.status,
        row.document_status,
        row.driver_name,
        row.vehicle_no,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!query || searchable.includes(query));
    });
  }, [data.challans, search, statusFilter]);

  /*
   * Summary totals.
   */
  const totals = useMemo(() => {
    const challans = data.challans || [];

    return {
      count: challans.length,

      pending: challans.filter(
        (row) =>
          String(row.document_status || "").toLowerCase() === "pending invoice",
      ).length,

      approved: challans.filter(
        (row) => String(row.status || "").toUpperCase() === "APPROVED",
      ).length,

      amount: challans.reduce(
        (sum, row) => sum + Number(row.gross_amount || 0),
        0,
      ),
    };
  }, [data.challans]);

  /*
   * Print report.
   */
  function printReport(row) {
    window.open(
      `/dashboard/delivery-challans/${row.delivery_challan_id}?print=1`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  /*
   * Delete draft challan.
   */
  async function deleteDraft(row) {
    if (!permissions.canDelete) {
      window.alert("You do not have permission to delete Delivery Challans.");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete ${row.transaction_number}?`,
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/delivery-challans/${row.delivery_challan_id}`,
        {
          method: "DELETE",
          credentials: "same-origin",
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Could not delete the challan.");
      }

      await loadChallans();
    } catch (err) {
      window.alert(err.message || "Could not delete the challan.");
    }
  }

  const statusClass = (status) => {
    const normalized = String(status || "").toUpperCase();

    if (normalized === "APPROVED") {
      return "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30";
    }

    if (normalized === "VOID") {
      return "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/60 dark:text-red-300 dark:ring-red-500/30";
    }

    return "bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-500/30";
  };

  const summaryCards = [
    {
      label: "Total Challans",
      value: totals.count,
      icon: "file",
      tile: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
      valueClass: "text-3xl text-slate-900 dark:text-white",
    },
    {
      label: "Pending Invoice",
      value: totals.pending,
      icon: "clock",
      tile: "bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300",
      valueClass: "text-3xl text-amber-800 dark:text-amber-300",
    },
    {
      label: "Approved",
      value: totals.approved,
      icon: "check",
      tile: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
      valueClass: "text-3xl text-emerald-700 dark:text-emerald-300",
    },
    {
      label: "Gross Amount",
      value: money(totals.amount, data.company?.currency),
      icon: "wallet",
      tile: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300",
      valueClass: "text-2xl text-slate-900 dark:text-white",
    },
  ];

  /*
   * Permissions loading.
   */
  if (permissionsLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />

          <p className="mt-4 font-semibold text-slate-700 dark:text-slate-200">
            Checking user permissions...
          </p>
        </div>
      </main>
    );
  }

  /*
   * VIEW permission denied.
   */
  if (!permissions.canView) {
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6 dark:bg-slate-950">
        <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400">
            <Icon name="lock" className="h-8 w-8" />
          </div>

          <h1 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
            Access Restricted
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
            You do not have View permission for Delivery Challans. Please
            contact your administrator to request access.
          </p>

          <button
            type="button"
            onClick={loadPermissions}
            className={`${primaryButton} mt-6`}
          >
            Recheck Permissions
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="delivery-challans-page erp-listing-bg min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8">
      <style jsx global>{`
        .delivery-challans-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f8fafc;
        }

        html[data-theme="dark"] .delivery-challans-page {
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

        .delivery-challans-page * {
          box-sizing: border-box;
        }

        .delivery-challans-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .delivery-challans-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .delivery-challans-page input,
        .delivery-challans-page select {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .delivery-challans-page input,
        html[data-theme="dark"] .delivery-challans-page select {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .delivery-challans-page input::placeholder {
          color: #94a3b8;
        }

        .delivery-challans-page input:focus,
        .delivery-challans-page select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .delivery-challans-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .delivery-challans-page th {
          white-space: nowrap;
        }
      `}</style>

      {/* Page header */}
      <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
            Sales Management
          </div>

          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Delivery Challans
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
            Manage outbound deliveries, track pending invoices, and print
            delivery documents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {permissions.canViewPending && (
            <Link
              href="/dashboard/delivery-challans/pending"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
            >
              Pending Delivery Challans
              <Icon name="arrow" className="h-4 w-4" />
            </Link>
          )}

          {permissions.canCreate && (
            <Link
              href="/dashboard/delivery-challans/new"
              className={primaryButton}
            >
              <Icon name="plus" className="h-4 w-4" />
              Create Manually
            </Link>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {card.label}
              </p>

              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tile}`}
              >
                <Icon name={card.icon} className="h-5 w-5" />
              </span>
            </div>

            <p
              className={`mt-4 break-words font-black tracking-tight ${card.valueClass}`}
            >
              {card.value}
            </p>
          </div>
        ))}
      </section>

      {/* Delivery Challan Register (no overflow-hidden, so the Columns dropdown is never clipped) */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Register header */}
        <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Delivery Challan Register
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Browse challans, review their status, and print delivery
              documents.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {filtered.length} records
            </span>

            {/* Columns dropdown */}
            <div className="relative" ref={columnsMenuRef}>
              <button
                type="button"
                onClick={() => setColumnsOpen((previous) => !previous)}
                aria-expanded={columnsOpen}
                aria-haspopup="true"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Icon name="eye" className="h-4 w-4" />
                Columns
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                  {visibleColumns.length}/{REGISTER_COLUMNS.length}
                </span>
                <Icon
                  name="chevron"
                  className={`h-3.5 w-3.5 transition ${
                    columnsOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {columnsOpen && (
                <div
                  className="absolute right-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                  role="dialog"
                  aria-label="Choose visible columns"
                >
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

                  <div className="max-h-72 overflow-y-auto overscroll-contain [scrollbar-width:thin]">
                    {REGISTER_COLUMNS.map((column) => (
                      <label
                        key={column.key}
                        className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={visibleColumns.includes(column.key)}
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
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
          <input
            className={`${inputClass} min-w-0 flex-1`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search challan, customer, location..."
            aria-label="Search delivery challans"
          />

          <select
            className={`${inputClass} sm:w-[200px]`}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="ALL">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="APPROVED">Approved</option>
            <option value="VOID">Void</option>
          </select>

          {/* Table / Cards buttons */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setView("table")}
              aria-pressed={view === "table"}
              className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
                view === "table"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              Table
            </button>

            <button
              type="button"
              onClick={() => setView("cards")}
              aria-pressed={view === "cards"}
              className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:flex-none ${
                view === "cards"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              Cards
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="m-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            <p className="font-semibold">Could not load Delivery Challans</p>

            <p className="mt-1">{error}</p>

            <button
              type="button"
              onClick={handleRefresh}
              className="mt-3 rounded-lg bg-red-600 px-4 py-2 font-semibold text-white transition hover:bg-red-700"
            >
              Retry loading
            </button>
          </div>
        )}

        {/* Loading / Empty / Records */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 p-16">
            <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />

            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Loading Delivery Challans...
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <Icon name="file" className="h-7 w-7" />
            </div>

            <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
              No Delivery Challans found
            </p>

            <p className="mx-auto mt-1 max-w-lg text-sm text-slate-500 dark:text-slate-400">
              {data.challans.length === 0
                ? "No delivery challans were returned by the API."
                : "No challans match your current search or status filter. Try changing your search or selecting All statuses."}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {(search || statusFilter !== "ALL") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("ALL");
                  }}
                  className={secondaryButton}
                >
                  Clear filters
                </button>
              )}

              {permissions.canCreate && (
                <Link
                  href="/dashboard/delivery-challans/new"
                  className={primaryButton}
                >
                  <Icon name="plus" className="h-4 w-4" />
                  Create Challan
                </Link>
              )}
            </div>
          </div>
        ) : view === "cards" ? (
          /* Card view */
          <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((row) => (
              <article
                key={row.delivery_challan_id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="break-words font-extrabold text-blue-700 dark:text-blue-300">
                      {row.transaction_number || "Unnumbered"}
                    </p>

                    <h3 className="mt-1 break-words text-lg font-bold text-slate-900 dark:text-white">
                      {row.customer_name || "No customer"}
                    </h3>
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusClass(
                      row.status,
                    )}`}
                  >
                    <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
                    {row.status || "UNKNOWN"}
                  </span>
                </div>

                <div className="mt-4 space-y-2 text-sm text-slate-500 dark:text-slate-400">
                  <p>
                    Date:{" "}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {dateText(row.transaction_date)}
                    </span>
                  </p>

                  <p>
                    Location:{" "}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {row.warehouse_name || "—"}
                    </span>
                  </p>

                  <p>
                    Created from:{" "}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {row.source_order_number || "Manual"}
                    </span>
                  </p>

                  <p>
                    Document:{" "}
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {row.document_status || "—"}
                    </span>
                  </p>
                </div>

                <p className="mt-4 text-xl font-black text-slate-900 dark:text-white">
                  {money(row.gross_amount, row.currency)}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                    href={`/dashboard/delivery-challans/${row.delivery_challan_id}`}
                  >
                    View
                  </Link>

                  {row.status === "DRAFT" && permissions.canUpdate && (
                    <Link
                      className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                      href={`/dashboard/delivery-challans/${row.delivery_challan_id}?edit=1`}
                    >
                      Edit
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => printReport(row)}
                    className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Report / Print
                  </button>

                  {row.status === "DRAFT" &&
                    permissions.canDelete &&
                    !row.source_order_id && (
                      <button
                        type="button"
                        onClick={() => deleteDraft(row)}
                        className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70"
                      >
                        Delete
                      </button>
                    )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          /* Table view */
          <div className="w-full overflow-x-auto [scrollbar-width:thin]">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  {/* Actions column is always visible */}
                  <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                    Actions
                  </th>

                  {REGISTER_COLUMNS.filter((column) =>
                    visibleColumns.includes(column.key),
                  ).map((column) => (
                    <th
                      key={column.key}
                      className={`px-5 py-4 font-bold text-slate-500 dark:text-slate-300 ${
                        column.key === "gross_amount"
                          ? "text-right"
                          : "text-left"
                      }`}
                    >
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((row) => (
                  <tr
                    key={row.delivery_challan_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    {/* Actions column is always visible */}
                    <td className="whitespace-nowrap px-5 py-4">
                      <div className="flex items-center gap-2">
                        <Link
                          title="View challan"
                          className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                          href={`/dashboard/delivery-challans/${row.delivery_challan_id}`}
                        >
                          View
                        </Link>

                        {row.status === "DRAFT" && permissions.canUpdate && (
                          <Link
                            title="Edit challan"
                            className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                            href={`/dashboard/delivery-challans/${row.delivery_challan_id}?edit=1`}
                          >
                            Edit
                          </Link>
                        )}

                        <button
                          type="button"
                          title="Print challan"
                          onClick={() => printReport(row)}
                          className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                        >
                          Print
                        </button>

                        {row.status === "DRAFT" &&
                          permissions.canDelete &&
                          !row.source_order_id && (
                            <button
                              type="button"
                              onClick={() => deleteDraft(row)}
                              className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
                            >
                              Delete
                            </button>
                          )}
                      </div>
                    </td>

                    {visibleColumns.includes("transaction_date") && (
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {dateText(row.transaction_date)}
                      </td>
                    )}

                    {visibleColumns.includes("transaction_number") && (
                      <td className="whitespace-nowrap px-5 py-4 font-extrabold text-blue-700 dark:text-blue-300">
                        {row.transaction_number || "—"}
                      </td>
                    )}

                    {visibleColumns.includes("customer_name") && (
                      <td className="px-5 py-4 font-semibold text-slate-800 dark:text-slate-100">
                        {row.customer_name || "—"}
                      </td>
                    )}

                    {visibleColumns.includes("warehouse_name") && (
                      <td className="px-5 py-4 text-slate-600 dark:text-slate-300">
                        {row.warehouse_name || "—"}
                      </td>
                    )}

                    {visibleColumns.includes("source_order_number") && (
                      <td className="whitespace-nowrap px-5 py-4">
                        {row.source_order_number ? (
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {row.source_order_number}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            Manual
                          </span>
                        )}
                      </td>
                    )}

                    {visibleColumns.includes("status") && (
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusClass(
                            row.status,
                          )}`}
                        >
                          <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
                          {row.status || "UNKNOWN"}
                        </span>
                      </td>
                    )}

                    {visibleColumns.includes("document_status") && (
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                        {row.document_status || "—"}
                      </td>
                    )}

                    {visibleColumns.includes("gross_amount") && (
                      <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-slate-900 dark:text-white">
                        {money(row.gross_amount, row.currency)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
          <span>
            Showing {filtered.length} of {data.challans.length} challans
          </span>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={requesting}
            className={`${secondaryButton} !px-3 !py-1.5 !text-xs`}
          >
            {requesting ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </section>
    </main>
  );
}
