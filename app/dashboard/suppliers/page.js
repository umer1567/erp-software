"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const emptyForm = {
  supplierCode: "",
  supplierName: "",
  phone: "",
  email: "",
  address: "",
  openingBalance: "0",
  creditLimit: "0",
  isActive: true,
};

const PERMISSIONS_URL = "/api/permissions/current";
const SUPPLIERS_URL = "/api/suppliers";
const PERMISSION_KEY = "vendors";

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

function toBoolean(value) {
  return (
    value === true ||
    value === 1 ||
    value === "1" ||
    String(value).toLowerCase() === "true"
  );
}

function formatAmount(value) {
  const amount = Number(value ?? 0);

  return (Number.isFinite(amount) ? amount : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getInitials(name = "") {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "V"
  );
}

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${
        active
          ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30"
          : "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30"
      }`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function FormField({ label, htmlFor, children, hint }) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

function SectionHead({ number, tone = "blue", title, description }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    indigo:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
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

function AccessDenied({ message, onRetry, retrying }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
        <div className="text-5xl">🔒</div>

        <h1 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
          Access Restricted
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
          {message ||
            "You do not have permission to view supplier accounts. Contact your administrator to request access."}
        </p>

        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className={`${primaryButton} mt-6`}
        >
          {retrying ? "Checking..." : "Check Permission Again"}
        </button>
      </div>
    </div>
  );
}

export default function SuppliersPage() {
  const [form, setForm] = useState({ ...emptyForm });
  const [suppliers, setSuppliers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);

  // User Rights
  const [permissions, setPermissions] = useState({
    can_view: false,
    can_create: false,
    can_update: false,
    can_delete: false,
  });

  const [permissionLoading, setPermissionLoading] = useState(true);
  const [permissionError, setPermissionError] = useState("");

  const canView = permissions.can_view;
  const canCreate = permissions.can_create;
  const canUpdate = permissions.can_update;
  const canDelete = permissions.can_delete;

  // Load supplier records.
  const loadSuppliers = useCallback(async () => {
    const response = await fetch(SUPPLIERS_URL, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
      },
    });

    const data = await response.json();

    if (!response.ok) {
      if (response.status === 403) {
        throw new Error("You are not authorized to view supplier records.");
      }

      throw new Error(data.message || "Failed to load suppliers.");
    }

    setSuppliers(data.suppliers || []);
  }, []);

  // Load current user's Vendors permissions.
  const checkPermissions = useCallback(async (signal) => {
    const response = await fetch(PERMISSIONS_URL, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal,
      headers: {
        Accept: "application/json",
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load user permissions.");
    }

    if (!Array.isArray(data.permissions)) {
      throw new Error(
        "Invalid permissions response. Expected a permissions array.",
      );
    }

    const permission = data.permissions.find(
      (item) =>
        String(item.permission_key || "")
          .trim()
          .toLowerCase() === PERMISSION_KEY,
    );

    const nextPermissions = {
      can_view: toBoolean(permission?.can_view),
      can_create: toBoolean(permission?.can_create),
      can_update: toBoolean(permission?.can_update),
      can_delete: toBoolean(permission?.can_delete),
    };

    setPermissions(nextPermissions);
    setPermissionError("");

    return nextPermissions;
  }, []);

  // Check permission first; load suppliers only after View is granted.
  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    async function initializePage() {
      setPermissionLoading(true);

      try {
        const rights = await checkPermissions(controller.signal);

        if (cancelled) return;

        if (!rights.can_view) {
          setSuppliers([]);
          setLoading(false);
          return;
        }

        const response = await fetch(SUPPLIERS_URL, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            Accept: "application/json",
          },
        });

        const data = await response.json();

        if (!response.ok) {
          if (response.status === 403) {
            throw new Error("The server denied access to supplier records.");
          }

          throw new Error(data.message || "Failed to load suppliers.");
        }

        if (!cancelled) {
          setSuppliers(data.suppliers || []);
          setError("");
        }
      } catch (err) {
        if (cancelled || err.name === "AbortError") {
          return;
        }

        setSuppliers([]);
        setPermissionError(err.message || "Unable to verify your permissions.");
      } finally {
        if (!cancelled) {
          setPermissionLoading(false);
          setLoading(false);
        }
      }
    }

    initializePage();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [checkPermissions]);

  // Re-check permissions when User Rights are changed elsewhere.
  useEffect(() => {
    let active = true;
    let controller = null;

    async function refreshPermissions() {
      controller?.abort();
      controller = new AbortController();

      try {
        const rights = await checkPermissions(controller.signal);

        if (!active) return;

        if (!rights.can_view) {
          setSuppliers([]);
          setShowForm(false);
          setEditingId(null);
          setLoading(false);
          return;
        }

        const response = await fetch(SUPPLIERS_URL, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
          headers: {
            Accept: "application/json",
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load suppliers.");
        }

        if (active) {
          setSuppliers(data.suppliers || []);
          setError("");
        }
      } catch (err) {
        if (!active || err.name === "AbortError") {
          return;
        }

        setPermissionError(err.message || "Unable to refresh permissions.");
      }
    }

    function handlePermissionsUpdated() {
      void refreshPermissions();
    }

    window.addEventListener(
      "erp-permissions-updated",
      handlePermissionsUpdated,
    );

    return () => {
      active = false;
      controller?.abort();

      window.removeEventListener(
        "erp-permissions-updated",
        handlePermissionsUpdated,
      );
    };
  }, [checkPermissions]);

  async function retryPermissionCheck() {
    setPermissionLoading(true);
    setPermissionError("");
    setError("");

    const controller = new AbortController();

    try {
      const rights = await checkPermissions(controller.signal);

      if (!rights.can_view) {
        setSuppliers([]);
        setShowForm(false);
        setEditingId(null);
        return;
      }

      await loadSuppliers();
    } catch (err) {
      setPermissionError(err.message || "Unable to verify permissions.");
    } finally {
      setPermissionLoading(false);
      setLoading(false);
    }
  }

  async function refreshSuppliers() {
    if (!canView) return;

    setRefreshing(true);
    setError("");

    try {
      await loadSuppliers();
    } catch (err) {
      setError(err.message || "Failed to refresh suppliers.");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }

  function handleChange(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function closeForm() {
    if (saving) return;

    setForm({ ...emptyForm });
    setEditingId(null);
    setShowForm(false);
    setError("");
  }

  function openAddForm() {
    if (!canCreate) {
      setError("You do not have permission to create suppliers.");
      return;
    }

    setForm({ ...emptyForm });
    setEditingId(null);
    setError("");
    setMessage("");
    setShowForm(true);
  }

  function editSupplier(supplier) {
    if (!canUpdate) {
      setError("You do not have permission to edit suppliers.");
      return;
    }

    setEditingId(supplier.supplier_id);

    setForm({
      supplierCode: supplier.supplier_code || "",
      supplierName: supplier.supplier_name || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
      openingBalance: String(supplier.opening_balance ?? 0),
      creditLimit: String(supplier.credit_limit ?? 0),
      isActive: supplier.is_active !== false,
    });

    setError("");
    setMessage("");
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  async function saveSupplier(event) {
    event.preventDefault();

    const wasEditing = Boolean(editingId);

    if (!canView) {
      setError("You do not have permission to access suppliers.");
      return;
    }

    if (wasEditing && !canUpdate) {
      setError("You do not have permission to edit suppliers.");
      return;
    }

    if (!wasEditing && !canCreate) {
      setError("You do not have permission to create suppliers.");
      return;
    }

    const openingBalance = Number(form.openingBalance || 0);
    const creditLimit = Number(form.creditLimit || 0);

    if (
      !Number.isFinite(openingBalance) ||
      openingBalance < 0 ||
      !Number.isFinite(creditLimit) ||
      creditLimit < 0
    ) {
      setError(
        "Opening balance and credit limit must be valid non-negative numbers.",
      );
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const url = wasEditing ? `${SUPPLIERS_URL}/${editingId}` : SUPPLIERS_URL;

      const response = await fetch(url, {
        method: wasEditing ? "PUT" : "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          ...form,
          openingBalance,
          creditLimit,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error(
            "The server denied this action. Your supplier permissions may have changed.",
          );
        }

        throw new Error(data.message || "Failed to save supplier.");
      }

      await loadSuppliers();

      setForm({ ...emptyForm });
      setEditingId(null);
      setShowForm(false);

      setMessage(
        wasEditing
          ? "Supplier updated successfully."
          : "Supplier added successfully.",
      );
    } catch (err) {
      setError(err.message || "Failed to save supplier.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteSupplier(id) {
    if (!canDelete) {
      setError("You do not have permission to delete suppliers.");
      return;
    }

    const supplier = suppliers.find(
      (item) => String(item.supplier_id) === String(id),
    );

    const confirmed = window.confirm(
      `Delete supplier "${supplier?.supplier_name || ""}"? This action cannot be undone.`,
    );

    if (!confirmed) return;

    setDeletingId(id);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${SUPPLIERS_URL}/${id}`, {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          Accept: "application/json",
        },
      });

      const data = await response.json();

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error(
            "The server denied this action. You do not have delete permission.",
          );
        }

        throw new Error(data.message || "Failed to delete supplier.");
      }

      if (String(editingId) === String(id)) {
        setForm({ ...emptyForm });
        setEditingId(null);
        setShowForm(false);
      }

      await loadSuppliers();
      setMessage("Supplier deleted successfully.");
    } catch (err) {
      setError(err.message || "Failed to delete supplier.");
    } finally {
      setDeletingId(null);
    }
  }

  const filteredSuppliers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return suppliers.filter((supplier) => {
      const searchableText = [
        supplier.supplier_code,
        supplier.supplier_name,
        supplier.phone,
        supplier.email,
        supplier.address,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && supplier.is_active) ||
        (statusFilter === "inactive" && !supplier.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [suppliers, search, statusFilter]);

  const activeCount = suppliers.filter((supplier) => supplier.is_active).length;

  const inactiveCount = suppliers.length - activeCount;

  const totalBalance = suppliers.reduce(
    (total, supplier) => total + Number(supplier.balance || 0),
    0,
  );

  // Permission loading screen.
  if (permissionLoading || (loading && !permissionError && !canView)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
          Verifying supplier permissions...
        </div>
      </div>
    );
  }

  // Do not render supplier data without View permission.
  if (!canView || permissionError) {
    return (
      <AccessDenied
        message={
          permissionError ||
          "You do not have View permission for Vendors. Contact your administrator to request access."
        }
        onRetry={retryPermissionCheck}
        retrying={permissionLoading}
      />
    );
  }

  return (
    <div className={showForm ? "-mx-4 -my-5 sm:-mx-6 sm:-my-7 xl:-mx-9 xl:-my-8 p-2 sm:p-3 lg:p-4 w-auto max-w-none space-y-6 text-slate-800 dark:text-slate-100" : "erp-listing-bg suppliers-page min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8"}>
      <style jsx global>{`
        .suppliers-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .suppliers-page {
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

        .suppliers-page * {
          box-sizing: border-box;
        }

        .suppliers-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .suppliers-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .suppliers-page input,
        .suppliers-page select,
        .suppliers-page textarea {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .suppliers-page input,
        html[data-theme="dark"] .suppliers-page select,
        html[data-theme="dark"] .suppliers-page textarea {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .suppliers-page input::placeholder,
        html[data-theme="dark"] .suppliers-page textarea::placeholder {
          color: #94a3b8;
        }

        .suppliers-page input:focus,
        .suppliers-page select:focus,
        .suppliers-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .suppliers-page input[type="checkbox"] {
          background-color: transparent;
          box-shadow: none;
        }

        .suppliers-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .suppliers-page th {
          white-space: nowrap;
        }

        .suppliers-page tbody tr {
          transition: background-color 150ms ease;
        }

        .suppliers-page tbody tr:hover {
          background-color: #f8fafc;
        }

        html[data-theme="dark"] .suppliers-page tbody tr:hover {
          background-color: #1e293b;
        }
      `}</style>

      {/* PAGE HEADER */}
      {!showForm && (
        <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              Purchase Management
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Supplier Accounts
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Manage supplier information, credit limits, purchase activity, and
              outstanding balances.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={refreshSuppliers}
              disabled={refreshing}
              className={`${secondaryButton} py-3`}
            >
              <span
                className={`text-base leading-none ${
                  refreshing ? "inline-block animate-spin" : ""
                }`}
              >
                ↻
              </span>
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={openAddForm}
                className={`${primaryButton} py-3`}
              >
                <span className="text-xl leading-none">+</span>
                Add Supplier
              </button>
            )}
          </div>
        </div>
      )}

      {/* PERMISSION SUMMARY */}
      {!showForm && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <span className="mr-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            Your access:
          </span>

          {[
            ["View", canView],
            ["Create", canCreate],
            ["Edit", canUpdate],
            ["Delete", canDelete],
          ].map(([label, allowed]) => (
            <span
              key={label}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                allowed
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
              }`}
            >
              {label}: {allowed ? "Allowed" : "Not allowed"}
            </span>
          ))}
        </div>
      )}

      {/* FEEDBACK */}
      {message && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span>✓ {message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="Dismiss success message"
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      {error && !showForm && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold dark:bg-red-900/70">
            !
          </span>
          <div className="flex-1 pt-1">{error}</div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Dismiss error message"
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      {/* SUMMARY CARDS */}
      {!showForm && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                Total Suppliers
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                #
              </span>
            </div>
            {loading ? (
              <div className="mt-4 h-9 w-24 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            ) : (
              <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                {suppliers.length.toLocaleString("en-PK")}
              </p>
            )}
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              All supplier accounts in your system
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                Active Suppliers
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                ✓
              </span>
            </div>
            {loading ? (
              <div className="mt-4 h-9 w-24 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-700" />
            ) : (
              <p className="mt-4 text-3xl font-black tracking-tight text-emerald-700 dark:text-emerald-300">
                {activeCount.toLocaleString("en-PK")}
              </p>
            )}
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              {inactiveCount} inactive account{inactiveCount === 1 ? "" : "s"}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-900/70 dark:from-amber-950/50 dark:to-slate-900">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Outstanding Balance
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-xl text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                !
              </span>
            </div>
            {loading ? (
              <div className="mt-4 h-9 w-32 animate-pulse rounded-lg bg-amber-100 dark:bg-slate-700" />
            ) : (
              <p className="mt-4 break-words text-2xl font-black tracking-tight text-amber-800 dark:text-amber-300">
                {formatAmount(totalBalance)}
              </p>
            )}
            <p className="mt-1 text-xs text-amber-700/70 dark:text-amber-400">
              Combined balance across all suppliers
            </p>
          </div>
        </div>
      )}

      {/* ADD / EDIT FORM */}
      {showForm && (
        <form
          onSubmit={saveSupplier}
          className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                {editingId ? "✎" : "+"}
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {editingId ? "Edit Supplier" : "Create Supplier"}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {editingId
                    ? "Update this supplier's account information."
                    : "Add a new supplier to your procurement records."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editingId && (
                <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                  Editing supplier
                </span>
              )}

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

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold dark:bg-red-900/70">
                !
              </span>
              <p className="flex-1 pt-1">{error}</p>
            </div>
          )}

          {/* 01 BASIC INFORMATION */}
          <section>
            <SectionHead
              number="01"
              tone="blue"
              title="Basic Information"
              description="Supplier identity and contact details."
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <FormField label="Supplier Code *" htmlFor="supplierCode">
                <input
                  id="supplierCode"
                  name="supplierCode"
                  value={form.supplierCode}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="e.g. SUP-001"
                  required
                  maxLength={50}
                />
              </FormField>

              <FormField label="Supplier Name *" htmlFor="supplierName">
                <input
                  id="supplierName"
                  name="supplierName"
                  value={form.supplierName}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Enter supplier name"
                  required
                  maxLength={150}
                />
              </FormField>

              <FormField label="Phone Number" htmlFor="phone">
                <input
                  id="phone"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="Enter phone number"
                />
              </FormField>

              <FormField label="Email Address" htmlFor="email">
                <input
                  id="email"
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  className={inputClass}
                  placeholder="supplier@example.com"
                />
              </FormField>

              <div className="md:col-span-2">
                <FormField label="Address" htmlFor="address">
                  <textarea
                    id="address"
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    className={`${inputClass} resize-y`}
                    rows={3}
                    placeholder="Enter supplier's complete address"
                  />
                </FormField>
              </div>
            </div>
          </section>

          {/* 02 FINANCIAL INFORMATION */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHead
              number="02"
              tone="indigo"
              title="Financial Information"
              description="Opening balance, credit terms, and account status."
            />

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <FormField
                label="Opening Balance"
                htmlFor="openingBalance"
                hint="Initial balance recorded for this supplier."
              >
                <input
                  id="openingBalance"
                  type="number"
                  min="0"
                  step="1"
                  name="openingBalance"
                  value={form.openingBalance}
                  onChange={handleChange}
                  className={inputClass}
                  required
                />
              </FormField>

              <FormField
                label="Credit Limit"
                htmlFor="creditLimit"
                hint="Maximum credit allowed for this supplier."
              >
                <input
                  id="creditLimit"
                  type="number"
                  min="0"
                  step="1"
                  name="creditLimit"
                  value={form.creditLimit}
                  onChange={handleChange}
                  className={inputClass}
                  required
                />
              </FormField>

              <div>
                <span className={labelClass}>Account Status</span>
                <label className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:bg-slate-800">
                  <span>
                    <span className="block text-sm font-bold text-slate-800 dark:text-slate-100">
                      Active Supplier
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Allow this account to be active
                    </span>
                  </span>

                  <input
                    type="checkbox"
                    name="isActive"
                    checked={form.isActive}
                    onChange={handleChange}
                    className="h-5 w-5 shrink-0 cursor-pointer rounded accent-blue-600"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Fields marked with * are required.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setForm({ ...emptyForm });
                  setError("");
                }}
                disabled={saving}
                className={secondaryButton}
              >
                Clear Fields
              </button>

              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || (editingId ? !canUpdate : !canCreate)}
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
                    {editingId ? "Update Supplier" : "Save Supplier"}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* SUPPLIER DIRECTORY */}
      {!showForm && (
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Supplier Directory
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Search, review, and maintain supplier accounts.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {filteredSuppliers.length} records
            </span>
          </div>

          <div className="flex flex-col gap-3 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:px-6">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search suppliers..."
              aria-label="Search supplier accounts"
              className={`${inputClass} sm:max-w-md sm:flex-1`}
            />

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter suppliers by status"
              className={`${inputClass} cursor-pointer sm:w-[200px]`}
            >
              <option value="all">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 p-16">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Loading suppliers...
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto [scrollbar-width:thin]">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                      Supplier
                    </th>
                    <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                      Contact
                    </th>
                    <th className="px-5 py-4 text-right font-bold text-slate-500 dark:text-slate-300">
                      Purchases
                    </th>
                    <th className="px-5 py-4 text-right font-bold text-slate-500 dark:text-slate-300">
                      Paid
                    </th>
                    <th className="px-5 py-4 text-right font-bold text-slate-500 dark:text-slate-300">
                      Balance
                    </th>
                    <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                      Status
                    </th>
                    <th className="px-5 py-4 text-center font-bold text-slate-500 dark:text-slate-300">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredSuppliers.map((supplier) => (
                    <tr
                      key={supplier.supplier_id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-extrabold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            {getInitials(supplier.supplier_name)}
                          </div>

                          <div className="min-w-0">
                            <p className="max-w-[220px] truncate font-extrabold text-slate-900 dark:text-slate-100">
                              {supplier.supplier_name || "Unnamed supplier"}
                            </p>

                            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                              Code:{" "}
                              <span className="font-semibold text-blue-700 dark:text-blue-300">
                                {supplier.supplier_code || "—"}
                              </span>
                            </p>

                            {supplier.email && (
                              <p className="mt-1 max-w-[220px] truncate text-xs text-slate-500 dark:text-slate-400">
                                {supplier.email}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        {supplier.phone ? (
                          <span className="whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {supplier.phone}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">
                            No phone
                          </span>
                        )}

                        {supplier.address && (
                          <p className="mt-1 max-w-[180px] truncate text-xs text-slate-500 dark:text-slate-400">
                            {supplier.address}
                          </p>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatAmount(supplier.total_purchases)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatAmount(supplier.total_paid)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                        {formatAmount(supplier.balance)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <StatusBadge active={Boolean(supplier.is_active)} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => editSupplier(supplier)}
                              aria-label={`Edit ${supplier.supplier_name}`}
                              className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                            >
                              Edit
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              onClick={() =>
                                deleteSupplier(supplier.supplier_id)
                              }
                              disabled={deletingId === supplier.supplier_id}
                              aria-label={`Delete ${supplier.supplier_name}`}
                              className="rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/50"
                            >
                              {deletingId === supplier.supplier_id
                                ? "Deleting..."
                                : "Delete"}
                            </button>
                          )}

                          {!canUpdate && !canDelete && (
                            <span className="text-xs text-slate-400 dark:text-slate-500">
                              No actions
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredSuppliers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-16 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                          ▤
                        </div>

                        <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                          {search || statusFilter !== "all"
                            ? "No matching suppliers"
                            : "No suppliers yet"}
                        </p>

                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                          {search || statusFilter !== "all"
                            ? "Try changing your search text or status filter."
                            : "Add your first supplier to start managing procurement accounts."}
                        </p>

                        {!search && statusFilter === "all" && canCreate && (
                          <button
                            type="button"
                            onClick={openAddForm}
                            className={`${primaryButton} mt-4`}
                          >
                            + Add First Supplier
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {!loading && (
            <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
              <span>
                Showing {filteredSuppliers.length} of {suppliers.length}{" "}
                supplier
                {suppliers.length === 1 ? "" : "s"}
              </span>
              <span>Amounts displayed in PKR format.</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
