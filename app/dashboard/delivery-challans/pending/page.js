"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  LockKeyhole,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
  PackageCheck,
  Truck,
  ArrowLeft,
  Filter,
  Plus,
  Columns3,
  ChevronDown,
  Eye,
  EyeOff,
} from "lucide-react";

const PERMISSION_KEY = "pending_delivery_challans";

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const thClass =
  "whitespace-nowrap px-4 py-4 text-left font-bold text-slate-500 dark:text-slate-300";

const NUMERIC_COLUMNS = ["item_balance", "line_quantity", "pending_quantity"];

const EMPTY_PERMISSIONS = {
  canView: false,
  canCreate: false,
  canUpdate: false,
  canDelete: false,
};

const TABLE_COLUMNS = [
  { key: "sequence_id", label: "Seq. ID" },
  { key: "transaction_date", label: "Transaction Date" },
  { key: "order_number", label: "Transaction Number" },
  { key: "customer_name", label: "Customer" },
  { key: "warehouse_name", label: "Location" },
  { key: "item_name", label: "Item Name" },
  { key: "item_description", label: "Item Description" },
  { key: "uom", label: "UOM" },
  { key: "item_balance", label: "Item Balance" },
  { key: "line_quantity", label: "Line Quantity" },
  { key: "pending_quantity", label: "Pending Quantity" },
];

async function readResponse(response) {
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    const error = new Error(
      result.message ||
        result.error ||
        (response.status === 403
          ? "You do not have permission to perform this action."
          : "The request could not be completed."),
    );

    error.status = response.status;
    throw error;
  }

  return result;
}

function toBoolean(value) {
  return (
    value === true ||
    value === 1 ||
    value === "1" ||
    (typeof value === "string" && value.toLowerCase() === "true")
  );
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    maximumFractionDigits: 3,
  });
}

function formatDate(value) {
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
}

function getRowKey(row) {
  return String(
    row.order_item_id ??
      row.invoice_item_id ??
      row.sales_invoice_item_id ??
      row.id,
  );
}

function getTransactionId(row) {
  return Number(row.order_id ?? row.invoice_id ?? row.sales_invoice_id ?? 0);
}

function getTransactionNumber(row) {
  return (
    row.order_number ?? row.invoice_number ?? row.transaction_number ?? "—"
  );
}

function uniqueOptions(rows, getter) {
  return [
    ...new Set(
      rows
        .map((row) => String(getter(row) || "").trim())
        .filter((value) => value && value !== "—"),
    ),
  ].sort((a, b) => a.localeCompare(b));
}

function AlertMessage({ type = "error", message, onClose }) {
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

      <span className="min-w-0 flex-1 pt-1 leading-6">{message}</span>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss message"
          className="rounded-lg px-2 py-0.5 text-lg leading-none opacity-70 hover:opacity-100"
        >
          ×
        </button>
      )}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, description, color }) {
  const tiles = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
    emerald:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
    violet:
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

export default function PendingDeliveryChallansPage() {
  const router = useRouter();

  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState({});
  const [quantities, setQuantities] = useState({});

  const [entity, setEntity] = useState("");
  const [type, setType] = useState("SALES_ORDER");
  const [transactionNumber, setTransactionNumber] = useState("");
  const [items, setItems] = useState("");
  const [search, setSearch] = useState("");

  const [permissions, setPermissions] = useState(EMPTY_PERMISSIONS);
  const permissionsRef = useRef(EMPTY_PERMISSIONS);

  const [permissionsLoading, setPermissionsLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Column visibility
  const [visibleColumns, setVisibleColumns] = useState(
    Object.fromEntries(TABLE_COLUMNS.map((column) => [column.key, true])),
  );

  const [columnsOpen, setColumnsOpen] = useState(false);
  const columnsRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (columnsRef.current && !columnsRef.current.contains(event.target)) {
        setColumnsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const loadPermissions = useCallback(async () => {
    setPermissionsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/permissions/current", {
        cache: "no-store",
      });

      const result = await readResponse(response);

      const permissionList = Array.isArray(result.permissions)
        ? result.permissions
        : [];

      const permission = permissionList.find(
        (item) =>
          String(item.permission_key || "")
            .trim()
            .toLowerCase() === PERMISSION_KEY,
      );

      const nextPermissions = {
        canView: toBoolean(permission?.can_view),
        canCreate: toBoolean(permission?.can_create),
        canUpdate: toBoolean(permission?.can_update),
        canDelete: toBoolean(permission?.can_delete),
      };

      permissionsRef.current = nextPermissions;
      setPermissions(nextPermissions);

      return nextPermissions;
    } catch (err) {
      permissionsRef.current = EMPTY_PERMISSIONS;
      setPermissions(EMPTY_PERMISSIONS);

      setError(err.message || "Unable to verify your delivery challan rights.");

      return null;
    } finally {
      setPermissionsLoading(false);
    }
  }, []);

  const load = useCallback(
    async (permissionOverride = null) => {
      const access = permissionOverride || permissionsRef.current;

      if (!access.canView) {
        setRows([]);
        setSelected({});
        setQuantities({});
        return;
      }

      setLoading(true);
      setError("");
      setSuccess("");

      try {
        const params = new URLSearchParams({
          type,
          entity: entity.trim(),
          transactionNumber: transactionNumber.trim(),
          items: items.trim(),
        });

        const response = await fetch(
          `/api/delivery-challans/pending?${params.toString()}`,
          { cache: "no-store" },
        );

        const result = await readResponse(response);

        const nextRows = Array.isArray(result.rows)
          ? result.rows
          : Array.isArray(result.pending)
            ? result.pending
            : [];

        setRows(nextRows);
        setSelected({});

        setQuantities(
          Object.fromEntries(
            nextRows.map((row) => [
              getRowKey(row),
              Number(row.pending_quantity || 0),
            ]),
          ),
        );
      } catch (err) {
        setRows([]);
        setSelected({});
        setQuantities({});

        setError(err.message || "Could not load pending delivery challans.");

        if (err.status === 403) {
          const nextPermissions = {
            ...permissionsRef.current,
            canView: false,
          };

          permissionsRef.current = nextPermissions;
          setPermissions(nextPermissions);
        }
      } finally {
        setLoading(false);
      }
    },
    [type, entity, transactionNumber, items],
  );

  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      const access = await loadPermissions();

      if (cancelled || !access) return;

      if (access.canView) {
        await loadRef.current(access);
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [loadPermissions]);

  useEffect(() => {
    let cancelled = false;

    async function handlePermissionsUpdated() {
      const access = await loadPermissions();

      if (cancelled || !access) return;

      if (access.canView) {
        await loadRef.current(access);
      } else {
        setRows([]);
        setSelected({});
        setQuantities({});
      }
    }

    window.addEventListener(
      "erp-permissions-updated",
      handlePermissionsUpdated,
    );

    return () => {
      cancelled = true;
      window.removeEventListener(
        "erp-permissions-updated",
        handlePermissionsUpdated,
      );
    };
  }, [loadPermissions]);

  // Dropdown options are generated from the currently loaded rows.
  const entityOptions = useMemo(
    () => uniqueOptions(rows, (row) => row.customer_name),
    [rows],
  );

  const transactionOptions = useMemo(
    () => uniqueOptions(rows, getTransactionNumber),
    [rows],
  );

  const itemOptions = useMemo(
    () => uniqueOptions(rows, (row) => row.item_name),
    [rows],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return rows;

    return rows.filter((row) =>
      [
        getTransactionNumber(row),
        row.customer_name,
        row.warehouse_name,
        row.item_name,
        row.item_description,
        row.uom,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [rows, search]);

  const selectedRows = useMemo(
    () => filtered.filter((row) => selected[getRowKey(row)]),
    [filtered, selected],
  );

  const selectedTransactionIds = useMemo(
    () => [...new Set(selectedRows.map((row) => getTransactionId(row)))],
    [selectedRows],
  );

  const totalQuantity = useMemo(
    () =>
      selectedRows.reduce(
        (sum, row) => sum + Number(quantities[getRowKey(row)] || 0),
        0,
      ),
    [selectedRows, quantities],
  );

  const totalPendingQuantity = useMemo(
    () => rows.reduce((sum, row) => sum + Number(row.pending_quantity || 0), 0),
    [rows],
  );

  const visibleColumnCount = TABLE_COLUMNS.filter(
    (column) => visibleColumns[column.key],
  ).length;

  function toggleColumn(key) {
    setVisibleColumns((previous) => {
      const currentlyVisible = TABLE_COLUMNS.filter(
        (column) => previous[column.key],
      ).length;

      if (previous[key] && currentlyVisible <= 1) {
        return previous;
      }

      setError("");

      return {
        ...previous,
        [key]: !previous[key],
      };
    });
  }

  function showAllColumns() {
    setVisibleColumns(
      Object.fromEntries(TABLE_COLUMNS.map((column) => [column.key, true])),
    );
    setError("");
  }

  function toggleRow(row) {
    if (!permissionsRef.current.canCreate) {
      setError("You do not have permission to create delivery challans.");
      return;
    }

    const key = getRowKey(row);

    if (selected[key]) {
      setSelected((previous) => {
        const next = { ...previous };
        delete next[key];
        return next;
      });

      setError("");
      return;
    }

    const currentlySelected = rows.filter((item) => selected[getRowKey(item)]);

    if (
      currentlySelected.length > 0 &&
      getTransactionId(currentlySelected[0]) !== getTransactionId(row)
    ) {
      setError(
        "Select lines from one transaction at a time. Create the challan, then select another transaction.",
      );
      return;
    }

    setError("");

    setSelected((previous) => ({
      ...previous,
      [key]: true,
    }));
  }

  function toggleAll() {
    if (!permissionsRef.current.canCreate || filtered.length === 0) {
      return;
    }

    const allVisibleSelected = filtered.every(
      (row) => selected[getRowKey(row)],
    );

    if (allVisibleSelected) {
      setSelected((previous) => {
        const next = { ...previous };

        filtered.forEach((row) => {
          delete next[getRowKey(row)];
        });

        return next;
      });

      setError("");
      return;
    }

    const firstSelected = rows.find((row) => selected[getRowKey(row)]);

    const transactionId = firstSelected
      ? getTransactionId(firstSelected)
      : getTransactionId(filtered[0]);

    const sameTransactionRows = filtered.filter(
      (row) => getTransactionId(row) === transactionId,
    );

    setSelected((previous) => {
      const next = { ...previous };

      sameTransactionRows.forEach((row) => {
        next[getRowKey(row)] = true;
      });

      return next;
    });

    if (filtered.some((row) => getTransactionId(row) !== transactionId)) {
      setError("Select All selects lines from the same transaction only.");
    } else {
      setError("");
    }
  }

  function updateQuantity(row, value) {
    if (!permissionsRef.current.canCreate) return;

    const number = value === "" ? "" : Number(value);
    const pending = Number(row.pending_quantity);

    if (number !== "" && (!Number.isFinite(number) || number < 0)) {
      return;
    }

    if (number !== "" && number > pending) {
      setError(
        `Quantity cannot exceed ${formatNumber(pending)} for ${row.item_name}.`,
      );
      return;
    }

    setError("");

    setQuantities((previous) => ({
      ...previous,
      [getRowKey(row)]: number,
    }));
  }

  async function createChallan() {
    setError("");
    setSuccess("");

    if (!permissionsRef.current.canCreate) {
      setError("You do not have permission to create delivery challans.");
      return;
    }

    if (!selectedRows.length) {
      setError("Select at least one transaction line.");
      return;
    }

    if (selectedTransactionIds.length !== 1) {
      setError("Select lines from one transaction at a time.");
      return;
    }

    if (type !== "SALES_ORDER") {
      setError(
        "Sales Invoice selection requires the Delivery Challan API to support invoice source references. The current creation flow supports Sales Orders only.",
      );
      return;
    }

    const order = selectedRows[0];

    const challanItems = selectedRows.map((row) => ({
      source_order_item_id: Number(row.order_item_id),
      product_id: row.product_id ? Number(row.product_id) : null,
      item_name: row.item_name,
      item_description: row.item_description || "",
      item_balance: Number(row.item_balance || 0),
      uom: row.uom || "",
      quantity: Number(quantities[getRowKey(row)]),
      unit_price: Number(row.unit_price ?? row.retail_price ?? 0),
      tax_code: row.tax_code || "",
      tax_rate: Number(row.tax_rate || 0),
      memo: row.line_memo || "",
    }));

    for (const item of challanItems) {
      const original = selectedRows.find(
        (row) => Number(row.order_item_id) === item.source_order_item_id,
      );

      if (
        !Number.isFinite(item.quantity) ||
        item.quantity <= 0 ||
        item.quantity > Number(original?.pending_quantity)
      ) {
        setError(
          `Enter a delivery quantity greater than zero and no more than the pending quantity for ${item.item_name}.`,
        );
        return;
      }
    }

    if (!order.customer_id || !order.warehouse_id) {
      setError(
        "The selected Sales Order is missing its customer or warehouse.",
      );
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/delivery-challans", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
        body: JSON.stringify({
          source_order_id: Number(order.order_id),
          customer_id: Number(order.customer_id),
          warehouse_id: Number(order.warehouse_id),
          transaction_date: new Date().toISOString().slice(0, 10),
          status: "APPROVED",
          challan_class: "Outbound Shipment",
          items: challanItems,
        }),
      });

      const result = await readResponse(response);

      const challanId =
        result.challan?.delivery_challan_id ?? result.delivery_challan_id;

      if (!challanId) {
        throw new Error(
          "The challan was created, but its document ID was not returned by the API.",
        );
      }

      setSuccess(result.message || "Delivery Challan created.");

      router.push(`/dashboard/delivery-challans/${challanId}`);

      router.refresh();
    } catch (err) {
      setError(err.message || "Could not create Delivery Challan.");

      if (err.status === 403) {
        const access = await loadPermissions();

        if (!access?.canCreate) {
          const nextPermissions = {
            ...permissionsRef.current,
            canCreate: false,
          };

          permissionsRef.current = nextPermissions;
          setPermissions(nextPermissions);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  function renderColumnValue(row, key) {
    switch (key) {
      case "sequence_id":
        return row.sequence_id ?? "—";
      case "transaction_date":
        return formatDate(row.transaction_date);
      case "order_number":
        return getTransactionNumber(row);
      case "customer_name":
        return row.customer_name || "—";
      case "warehouse_name":
        return row.warehouse_name || "—";
      case "item_name":
        return row.item_name || "—";
      case "item_description":
        return row.item_description || "—";
      case "uom":
        return row.uom || "—";
      case "item_balance":
        return formatNumber(row.item_balance);
      case "line_quantity":
        return formatNumber(row.line_quantity);
      case "pending_quantity":
        return formatNumber(row.pending_quantity);
      default:
        return "—";
    }
  }

  if (permissionsLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="text-center">
          <LoaderCircle
            size={38}
            className="mx-auto animate-spin text-blue-600"
          />
          <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-slate-200">
            Checking your access rights...
          </p>
        </div>
      </main>
    );
  }

  if (!permissions.canView) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
            <LockKeyhole size={30} />
          </div>

          <h1 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
            Access Denied
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
            You do not have View permission for Pending Delivery Challans.
            Please contact your administrator to request access.
          </p>

          {error && (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </p>
          )}

          <Link href="/dashboard" className={`${primaryButton} mt-6`}>
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>
        </div>
      </main>
    );
  }

  const activeColumns = TABLE_COLUMNS.filter(
    (column) => visibleColumns[column.key],
  );

  return (
    <main className="erp-listing-bg pending-challans-page min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8">
      <style jsx global>{`
        .pending-challans-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .pending-challans-page {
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

        .pending-challans-page * {
          box-sizing: border-box;
        }

        .pending-challans-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .pending-challans-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .pending-challans-page input,
        .pending-challans-page select,
        .pending-challans-page textarea {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .pending-challans-page input,
        html[data-theme="dark"] .pending-challans-page select,
        html[data-theme="dark"] .pending-challans-page textarea {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .pending-challans-page input::placeholder {
          color: #94a3b8;
        }

        .pending-challans-page input[type="checkbox"] {
          background-color: transparent;
        }

        .pending-challans-page input:focus,
        .pending-challans-page select:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .pending-challans-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .pending-challans-page th {
          white-space: nowrap;
        }
      `}</style>

      {/* PAGE HEADER */}
      <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
            <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
            Sales Fulfillment
          </div>

          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            Pending Delivery Challans
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
            Select approved transaction lines, confirm pending quantities, and
            create an outbound delivery document.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link href="/dashboard/delivery-challans" className={secondaryButton}>
            <ArrowLeft size={16} />
            Delivery Challans
          </Link>

          <button
            type="button"
            onClick={() => load()}
            disabled={loading || saving}
            className={secondaryButton}
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* STATISTICS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          icon={Truck}
          label="Pending Transaction Lines"
          value={loading ? "—" : rows.length}
          description="Lines awaiting delivery"
          color="blue"
        />

        <StatCard
          icon={PackageCheck}
          label="Pending Quantity"
          value={loading ? "—" : formatNumber(totalPendingQuantity)}
          description="Total quantity remaining to deliver"
          color="emerald"
        />

        <StatCard
          icon={CheckCircle2}
          label="Selected Lines"
          value={selectedRows.length}
          description="Lines selected for the new challan"
          color="violet"
        />
      </section>

      {/* FILTERS */}
      <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            <Filter size={19} />
          </div>

          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">
              Filter Pending Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filter by transaction type, customer, transaction number, or item.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="block min-w-0">
            <span className={labelClass}>Type</span>
            <select
              className={inputClass}
              value={type}
              onChange={(event) => {
                setType(event.target.value);
                setEntity("");
                setTransactionNumber("");
                setItems("");
                setSelected({});
              }}
            >
              <option value="SALES_ORDER">Sales Order</option>
              <option value="SALES_INVOICE">Sales Invoice</option>
            </select>
          </label>

          <label className="block min-w-0">
            <span className={labelClass}>Entity / Customer</span>
            <select
              className={inputClass}
              value={entity}
              onChange={(event) => setEntity(event.target.value)}
            >
              <option value="">All Entities</option>
              {entityOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className={labelClass}>Transaction Number</span>
            <select
              className={inputClass}
              value={transactionNumber}
              onChange={(event) => setTransactionNumber(event.target.value)}
            >
              <option value="">All Transactions</option>
              {transactionOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="block min-w-0">
            <span className={labelClass}>Items</span>
            <select
              className={inputClass}
              value={items}
              onChange={(event) => setItems(event.target.value)}
            >
              <option value="">All Items</option>
              {itemOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => load()}
            disabled={loading}
            className={primaryButton}
          >
            <Search size={16} />
            {loading ? "Applying..." : "Apply Filters"}
          </button>

          <button
            type="button"
            onClick={() => {
              setType("SALES_ORDER");
              setEntity("");
              setTransactionNumber("");
              setItems("");
              setSearch("");
              setSelected({});
              setError("");

              setTimeout(() => {
                loadRef.current?.();
              }, 0);
            }}
            className={secondaryButton}
          >
            Clear Filters
          </button>
        </div>
      </section>

      {/* MAIN TABLE (no overflow-hidden, so the Columns dropdown is never clipped) */}
      <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Pending{" "}
              {type === "SALES_INVOICE" ? "Sales Invoice" : "Sales Order"} Lines
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Select lines from the same transaction for each delivery challan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {filtered.length} records
            </span>

            {/* COLUMN DROPDOWN */}
            <div className="relative" ref={columnsRef}>
              <button
                type="button"
                onClick={() => setColumnsOpen((previous) => !previous)}
                aria-expanded={columnsOpen}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Columns3 size={16} />
                Columns
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                  {visibleColumnCount}/{TABLE_COLUMNS.length}
                </span>
                <ChevronDown
                  size={14}
                  className={`transition ${columnsOpen ? "rotate-180" : ""}`}
                />
              </button>

              {columnsOpen && (
                <div className="absolute right-0 top-full z-[100] mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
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
                    {TABLE_COLUMNS.map((column) => (
                      <label
                        key={column.key}
                        className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(visibleColumns[column.key])}
                          onChange={() => toggleColumn(column.key)}
                          className="h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 accent-blue-600"
                        />

                        <span className="min-w-0 flex-1">{column.label}</span>

                        {visibleColumns[column.key] ? (
                          <Eye
                            size={14}
                            className="shrink-0 text-blue-600 dark:text-blue-300"
                          />
                        ) : (
                          <EyeOff
                            size={14}
                            className="shrink-0 text-slate-400"
                          />
                        )}
                      </label>
                    ))}
                  </div>

                  <p className="px-2.5 pb-1 pt-2 text-[11px] text-slate-400 dark:text-slate-500">
                    At least one column must remain visible.
                  </p>
                </div>
              )}
            </div>

            {permissions.canCreate && (
              <button
                type="button"
                onClick={toggleAll}
                disabled={filtered.length === 0 || loading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {filtered.length > 0 &&
                filtered.every((row) => selected[getRowKey(row)])
                  ? "Deselect All"
                  : "Select All"}
              </button>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className={`${inputClass} pl-10`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search displayed rows..."
              aria-label="Search displayed rows"
            />
          </div>
        </div>

        {(error || success) && (
          <div className="space-y-3 px-5 pt-4 sm:px-6">
            <AlertMessage message={error} onClose={() => setError("")} />

            <AlertMessage
              type="success"
              message={success}
              onClose={() => setSuccess("")}
            />
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 p-16">
            <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Loading pending quantities...
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <CheckCircle2 size={26} />
            </div>

            <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
              No pending lines found
            </p>

            <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Matching approved transaction quantities may already have been
              delivered, or no records match your filters.
            </p>
          </div>
        ) : (
          <div className="max-h-[650px] w-full overflow-auto [scrollbar-width:thin]">
            <table className="w-full min-w-max text-sm">
              <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800">
                <tr>
                  {permissions.canCreate && <th className={thClass}>Select</th>}

                  {activeColumns.map((column) => (
                    <th
                      key={column.key}
                      className={`${thClass} ${
                        NUMERIC_COLUMNS.includes(column.key)
                          ? "!text-right"
                          : ""
                      }`}
                    >
                      {column.label}
                    </th>
                  ))}

                  {permissions.canCreate && (
                    <th className={thClass}>Do Qty.</th>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((row) => {
                  const key = getRowKey(row);
                  const isSelected = Boolean(selected[key]);

                  return (
                    <tr
                      key={key}
                      className={
                        isSelected
                          ? "bg-blue-50 dark:bg-blue-950/40"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      }
                    >
                      {permissions.canCreate && (
                        <td className="px-4 py-4">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleRow(row)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-blue-600"
                            aria-label={`Select ${row.item_name}`}
                          />
                        </td>
                      )}

                      {activeColumns.map((column) => (
                        <td
                          key={column.key}
                          className={`whitespace-nowrap px-4 py-4 ${
                            column.key === "order_number"
                              ? "font-extrabold text-blue-700 dark:text-blue-300"
                              : column.key === "customer_name"
                                ? "font-semibold text-slate-800 dark:text-slate-100"
                                : column.key === "item_name"
                                  ? "font-semibold text-slate-800 dark:text-slate-100"
                                  : column.key === "pending_quantity"
                                    ? "font-extrabold text-emerald-700 dark:text-emerald-300"
                                    : column.key === "sequence_id"
                                      ? "text-slate-500 dark:text-slate-400"
                                      : "text-slate-600 dark:text-slate-300"
                          } ${
                            NUMERIC_COLUMNS.includes(column.key)
                              ? "text-right tabular-nums"
                              : ""
                          }`}
                        >
                          {renderColumnValue(row, column.key)}
                        </td>
                      ))}

                      {permissions.canCreate && (
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            min="0"
                            max={row.pending_quantity}
                            step="1"
                            value={quantities[key] ?? ""}
                            onChange={(event) =>
                              updateQuantity(row, event.target.value)
                            }
                            disabled={saving}
                            className={`${inputClass} w-28 text-right font-semibold`}
                            aria-label={`Delivery quantity for ${row.item_name}`}
                          />
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* FOOTER */}
        <div className="flex flex-col gap-3 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            <span className="font-extrabold text-slate-900 dark:text-white">
              {selectedRows.length}
            </span>{" "}
            line(s) selected
            <span className="mx-2 text-slate-300 dark:text-slate-600">|</span>
            Total delivery quantity{" "}
            <span className="font-extrabold text-slate-900 dark:text-white">
              {formatNumber(totalQuantity)}
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/dashboard/delivery-challans"
              className={secondaryButton}
            >
              <ArrowLeft size={16} />
              Back
            </Link>

            {permissions.canCreate && (
              <button
                type="button"
                disabled={saving || loading || selectedRows.length === 0}
                onClick={createChallan}
                className={`${primaryButton} min-w-[210px]`}
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Creating Challan...
                  </>
                ) : (
                  <>
                    <Plus size={17} />
                    Create Delivery Challan
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </section>

      {!permissions.canCreate && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <LockKeyhole size={19} className="mt-0.5 shrink-0" />
          <p className="leading-6">
            You have permission to view Pending Delivery Challans, but you do
            not have Create permission. Contact your administrator if you need
            to create delivery challans.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2 pb-4 text-center text-xs text-slate-400 dark:text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:text-left">
        <span>ERP · Sales · Pending Delivery Challans</span>
        <span className="inline-flex items-center justify-center gap-1.5">
          <ShieldCheck
            size={14}
            className="text-emerald-600 dark:text-emerald-400"
          />
          Role-based access control
        </span>
      </div>
    </main>
  );
}
