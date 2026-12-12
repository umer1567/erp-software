"use client";

import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const PERMISSION_KEY = "sales_payment";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/10";

const labelClass =
  "mb-1.5 block text-sm font-semibold text-slate-700 dark:text-slate-200";

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700";

const defaultPermissions = {
  can_view: false,
  can_create: false,
  can_update: false,
  can_delete: false,
};

function getToday() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function Icon({ name, className = "h-5 w-5" }) {
  const common = {
    className,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    viewBox: "0 0 24 24",
    "aria-hidden": true,
  };

  const paths = {
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="2" />
        <path d="M3 9h18M16 14h.01M7 5V3h10v2" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    receipt: (
      <>
        <path d="M4 3h16v18l-3-2-3 2-2-2-3 2-2-2-3 2V3Z" />
        <path d="M8 8h8M8 12h8M8 16h4" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
    chevron: <path d="m6 9 6 6 6-6" />,
    eye: (
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    edit: (
      <>
        <path d="m15 5 4 4" />
        <path d="M4 20l4.5-1 11-11a2.12 2.12 0 0 0-3-3l-11 11L4 20Z" />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5" />
        <path d="M5 17v4h14v-4" />
      </>
    ),
    printer: (
      <>
        <path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
        <path d="M6 14h12v7H6zM18 12h.01" />
      </>
    ),
    arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
    bank: (
      <>
        <path d="m3 9 9-6 9 6M4 10h16M5 10v9m5-9v9m4-9v9m5-9v9M3 21h18" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h8" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </>
    ),
  };

  return <svg {...common}>{paths[name] || paths.file}</svg>;
}

function PaymentMethodBadge({ method }) {
  const normalized = String(method || "OTHER").toUpperCase();

  const styles = {
    CASH: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30",
    BANK: "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-500/30",
    CHEQUE:
      "bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-500/30",
    CARD: "bg-cyan-50 text-cyan-700 ring-cyan-600/20 dark:bg-cyan-950/60 dark:text-cyan-300 dark:ring-cyan-500/30",
    OTHER:
      "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${
        styles[normalized] || styles.OTHER
      }`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {normalized}
    </span>
  );
}

function SummaryCard({ title, value, description, icon, accent }) {
  const accents = {
    blue: "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300",
    green:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300",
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
            accents[accent] || accents.blue
          }`}
        >
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>

      <p className="mt-4 break-words text-2xl font-black tracking-tight text-slate-900 dark:text-white">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
        {description}
      </p>
    </div>
  );
}

function SectionHeading({ number, title, subtitle, tone = "blue" }) {
  const tones = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
    indigo:
      "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300",
  };

  return (
    <div className="mb-4 flex items-center gap-3">
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${
          tones[tone] || tones.blue
        }`}
      >
        {number}
      </span>
      <div>
        <h3 className="font-bold text-slate-900 dark:text-white">{title}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      </div>
    </div>
  );
}

function AccessDenied({ onBack }) {
  return (
    <div className="flex min-h-[75vh] items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-3xl border border-rose-200 bg-white p-8 text-center shadow-xl shadow-rose-950/5 dark:border-rose-900/60 dark:bg-slate-900">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-rose-100 text-rose-600 dark:bg-rose-400/10 dark:text-rose-300">
          <Icon name="lock" className="h-9 w-9" />
        </div>

        <h1 className="mt-6 text-2xl font-extrabold text-slate-900 dark:text-white">
          Access Denied
        </h1>

        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
          You do not have permission to view Sales Payments. Please contact your
          administrator to request access.
        </p>

        <div className="mt-5 inline-flex rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300">
          Required permission: sales_payment → View
        </div>

        <button
          type="button"
          onClick={onBack}
          className={`${secondaryButtonClass} mt-7`}
        >
          Back
        </button>
      </div>
    </div>
  );
}

function PermissionLoading() {
  return (
    <div className="flex min-h-[75vh] flex-col items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
      <div className="h-11 w-11 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
      <p className="mt-5 font-semibold text-slate-800 dark:text-slate-200">
        Checking Sales Payment permissions...
      </p>
      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
        Please wait while we verify your access.
      </p>
    </div>
  );
}

export default function SalesPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [accounts, setAccounts] = useState([]);

  const [invoiceId, setInvoiceId] = useState("");
  const [paymentNumber, setPaymentNumber] = useState("");
  const [paymentDate, setPaymentDate] = useState(getToday());
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [accountId, setAccountId] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [permissionLoading, setPermissionLoading] = useState(true);
  const [permissionError, setPermissionError] = useState("");
  const [permissions, setPermissions] = useState(defaultPermissions);
  const [permissionRetry, setPermissionRetry] = useState(0);

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [methodFilter, setMethodFilter] = useState("ALL");

  const DEFAULT_VISIBLE_COLUMNS = {
    payment: true,
    invoice: true,
    customer: true,
    date: true,
    amount: true,
    method: true,
    reference: true,
    actions: true,
  };

  const paymentColumns = [
    { key: "payment", label: "Payment" },
    { key: "invoice", label: "Invoice" },
    { key: "customer", label: "Customer" },
    { key: "date", label: "Date" },
    { key: "amount", label: "Amount" },
    { key: "method", label: "Method" },
    { key: "reference", label: "Reference" },
    { key: "actions", label: "Actions" },
  ];

  const [visibleColumns, setVisibleColumns] = useState({
    ...DEFAULT_VISIBLE_COLUMNS,
  });

  const [showColumnDropdown, setShowColumnDropdown] = useState(false);

  const visibleColumnCount = paymentColumns.filter(
    (column) => visibleColumns[column.key],
  ).length;

  const allColumnsVisible = visibleColumnCount === paymentColumns.length;

  const canView = permissions.can_view;
  const canCreate = permissions.can_create;
  const canEdit = permissions.can_update;

  const selectedInvoice = invoices.find(
    (invoice) => String(invoice.invoice_id) === String(invoiceId),
  );

  const selectedAccount = accounts.find(
    (account) => String(account.account_id) === String(accountId),
  );

  const totalCollected = useMemo(
    () =>
      payments.reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0,
      ),
    [payments],
  );

  const paymentMethodsUsed = useMemo(
    () => new Set(payments.map((payment) => payment.payment_method)).size,
    [payments],
  );

  const filteredPayments = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return payments.filter((payment) => {
      const matchesMethod =
        methodFilter === "ALL" ||
        String(payment.payment_method || "OTHER").toUpperCase() ===
          methodFilter;

      const searchableText = [
        payment.payment_number,
        payment.invoice_number,
        payment.customer_name,
        payment.reference_number,
        payment.payment_method,
        payment.account_code,
        payment.account_name,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesMethod && (!query || searchableText.includes(query));
    });
  }, [payments, searchTerm, methodFilter]);

  function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleDateString("en-GB");
  }

  function formatMoney(value) {
    return Number(value || 0).toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  function getAccountLabel(account) {
    if (!account) return "-";

    return [account.account_code, account.account_name]
      .filter(Boolean)
      .join(" - ");
  }

  function toggleColumn(key) {
    setVisibleColumns((previous) => {
      const selectedCount = paymentColumns.filter(
        (column) => previous[column.key],
      ).length;

      if (previous[key] && selectedCount <= 1) {
        return previous;
      }

      return {
        ...previous,
        [key]: !previous[key],
      };
    });
  }

  function toggleAllColumns() {
    const showAll = !allColumnsVisible;

    setVisibleColumns(
      Object.fromEntries(paymentColumns.map((column) => [column.key, showAll])),
    );
  }

  // Load current user's permissions.
  useEffect(() => {
    let cancelled = false;

    async function loadPermissions() {
      setPermissionLoading(true);
      setPermissionError("");

      try {
        const response = await fetch(
          `/api/permissions/current?permissionKey=${encodeURIComponent(
            PERMISSION_KEY,
          )}`,
          { cache: "no-store" },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Failed to load Sales Payment permissions.",
          );
        }

        let permission = data.permission || null;

        if (!permission && Array.isArray(data.permissions)) {
          permission = data.permissions.find(
            (item) =>
              String(item.permission_key || "")
                .trim()
                .toLowerCase() === PERMISSION_KEY,
          );
        }

        if (!permission && data.permission_key === PERMISSION_KEY) {
          permission = data;
        }

        const isEnabled = (value) =>
          value === true ||
          value === 1 ||
          value === "1" ||
          String(value).toLowerCase() === "true";

        if (!permission) {
          throw new Error(
            `Permission "${PERMISSION_KEY}" was not found in the API response.`,
          );
        }

        if (!cancelled) {
          setPermissions({
            can_view: isEnabled(permission.can_view),
            can_create: isEnabled(permission.can_create),
            can_update: isEnabled(permission.can_update),
            can_delete: isEnabled(permission.can_delete),
          });
        }
      } catch (err) {
        console.error("Sales Payment permission error:", err);

        if (!cancelled) {
          setPermissions(defaultPermissions);
          setPermissionError(
            err.message || "Unable to verify your permissions.",
          );
        }
      } finally {
        if (!cancelled) {
          setPermissionLoading(false);
        }
      }
    }

    loadPermissions();

    return () => {
      cancelled = true;
    };
  }, [permissionRetry]);

  // Load payments, invoices, and eligible Cash/Bank accounts.
  useEffect(() => {
    if (permissionLoading || !canView) return;

    let cancelled = false;

    async function loadData() {
      setLoading(true);

      try {
        const [paymentResponse, invoiceResponse] = await Promise.all([
          fetch("/api/sales-payments", { cache: "no-store" }),
          fetch("/api/sales-invoices", { cache: "no-store" }),
        ]);

        const paymentData = await paymentResponse.json();
        const invoiceData = await invoiceResponse.json();

        if (!paymentResponse.ok) {
          throw new Error(paymentData.message || "Failed to load payments.");
        }

        if (!invoiceResponse.ok) {
          throw new Error(invoiceData.message || "Failed to load invoices.");
        }

        if (!cancelled) {
          setPayments(paymentData.payments || []);
          setAccounts(paymentData.accounts || []);
          setInvoices(invoiceData.invoices || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          console.error(err);
          setError(err.message || "Failed to load data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [permissionLoading, canView]);

  function resetForm() {
    setEditingPaymentId(null);
    setInvoiceId("");
    setPaymentNumber("");
    setPaymentDate(getToday());
    setAmount("");
    setPaymentMethod("CASH");
    setAccountId("");
    setReferenceNumber("");
    setNotes("");
    setShowPaymentForm(false);
  }

  function addPayment() {
    if (!canCreate) {
      setError("You do not have permission to create Sales Payments.");
      return;
    }

    setError("");
    setSelectedPayment(null);
    setEditingPaymentId(null);
    setInvoiceId("");
    setPaymentNumber("");
    setPaymentDate(getToday());
    setAmount("");
    setPaymentMethod("CASH");
    setAccountId("");
    setReferenceNumber("");
    setNotes("");
    setShowPaymentForm(true);
  }

  async function refreshData() {
    const [paymentResponse, invoiceResponse] = await Promise.all([
      fetch("/api/sales-payments", { cache: "no-store" }),
      fetch("/api/sales-invoices", { cache: "no-store" }),
    ]);

    const paymentData = await paymentResponse.json();
    const invoiceData = await invoiceResponse.json();

    if (!paymentResponse.ok) {
      throw new Error(paymentData.message || "Failed to refresh payments.");
    }

    if (!invoiceResponse.ok) {
      throw new Error(invoiceData.message || "Failed to refresh invoices.");
    }

    setPayments(paymentData.payments || []);
    setAccounts(paymentData.accounts || []);
    setInvoices(invoiceData.invoices || []);
  }

  async function savePayment(e) {
    e.preventDefault();
    setError("");

    if (editingPaymentId && !canEdit) {
      setError("You do not have permission to edit Sales Payments.");
      return;
    }

    if (!editingPaymentId && !canCreate) {
      setError("You do not have permission to create Sales Payments.");
      return;
    }

    if (!invoiceId) {
      setError("Please select an invoice.");
      return;
    }

    if (!accountId) {
      setError("Please select the Cash/Bank account receiving this payment.");
      return;
    }

    if (
      !accounts.some(
        (account) => String(account.account_id) === String(accountId),
      )
    ) {
      setError(
        "The selected Cash/Bank account is not available. Refresh the page and try again.",
      );
      return;
    }

    if (!paymentDate) {
      setError("Please select the payment date.");
      return;
    }

    if (!amount || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setError("Payment amount must be greater than zero.");
      return;
    }

    if (
      !editingPaymentId &&
      selectedInvoice &&
      Number(amount) > Number(selectedInvoice.balance_amount)
    ) {
      setError("Payment cannot be greater than invoice balance.");
      return;
    }

    setSaving(true);

    try {
      const method = editingPaymentId ? "PUT" : "POST";

      const response = await fetch("/api/sales-payments", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingPaymentId ? { paymentId: editingPaymentId } : {}),
          paymentNumber,
          invoiceId: Number(invoiceId),
          paymentDate,
          amount: Number(amount),
          paymentMethod,
          accountId: Number(accountId),
          referenceNumber,
          notes,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            (editingPaymentId
              ? "Failed to update payment."
              : "Failed to save payment."),
        );
      }

      await refreshData();
      resetForm();
      setError("");
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to save payment.");
    } finally {
      setSaving(false);
    }
  }

  async function viewPayment(paymentId) {
    if (!canView) {
      setError("You do not have permission to view Sales Payments.");
      return;
    }

    try {
      setPaymentLoading(true);
      setError("");

      const response = await fetch(
        `/api/sales-payments?paymentId=${encodeURIComponent(paymentId)}`,
        { cache: "no-store" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load payment.");
      }

      if (!data.payment) {
        throw new Error("Payment not found.");
      }

      setSelectedPayment(data.payment);
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load payment.");
    } finally {
      setPaymentLoading(false);
    }
  }

  async function editPayment(paymentId) {
    if (!canEdit) {
      setError("You do not have permission to edit Sales Payments.");
      return;
    }

    try {
      setPaymentLoading(true);
      setError("");

      const response = await fetch(
        `/api/sales-payments?paymentId=${encodeURIComponent(paymentId)}`,
        { cache: "no-store" },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load payment.");
      }

      if (!data.payment) {
        throw new Error("Payment not found.");
      }

      const payment = data.payment;

      setEditingPaymentId(payment.payment_id);
      setPaymentNumber(payment.payment_number || "");
      setInvoiceId(payment.invoice_id ? String(payment.invoice_id) : "");
      setPaymentDate(
        payment.payment_date
          ? String(payment.payment_date).slice(0, 10)
          : getToday(),
      );
      setAmount(
        payment.amount !== null && payment.amount !== undefined
          ? String(payment.amount)
          : "",
      );
      setPaymentMethod(payment.payment_method || "CASH");

      // Restore the account previously selected for this payment.
      setAccountId(
        payment.account_id !== null && payment.account_id !== undefined
          ? String(payment.account_id)
          : "",
      );

      setReferenceNumber(payment.reference_number || "");
      setNotes(payment.notes || "");

      setSelectedPayment(null);
      setShowPaymentForm(true);

      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      console.error(err);
      setError(err.message || "Failed to load payment.");
    } finally {
      setPaymentLoading(false);
    }
  }

  function printPayment() {
    if (!canView || !selectedPayment) return;
    window.print();
  }

  function downloadPaymentPDF() {
    if (!canView || !selectedPayment) return;

    const payment = selectedPayment;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageWidth, 42, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("GOLDENLAKE", 14, 19);

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Customer Payment Receipt", 14, 28);

    doc.setFontSize(9);
    doc.text(`Payment #: ${payment.payment_number || "-"}`, pageWidth - 80, 16);
    doc.text(`Date: ${formatDate(payment.payment_date)}`, pageWidth - 80, 23);
    doc.text(`Method: ${payment.payment_method || "-"}`, pageWidth - 80, 30);

    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "bold");
    doc.text("RECEIVED FROM", 14, 56);

    doc.setFont("helvetica", "normal");
    doc.text(payment.customer_name || "-", 14, 64);

    if (payment.customer_code) {
      doc.text(`Customer Code: ${payment.customer_code}`, 14, 71);
    }

    doc.setFont("helvetica", "bold");
    doc.text("AGAINST INVOICE", pageWidth / 2, 56);

    doc.setFont("helvetica", "normal");
    doc.text(payment.invoice_number || "-", pageWidth / 2, 64);

    doc.setFont("helvetica", "bold");
    doc.text("DEPOSITED INTO", pageWidth / 2, 76);

    doc.setFont("helvetica", "normal");
    doc.text(
      getAccountLabel({
        account_code: payment.account_code,
        account_name: payment.account_name,
      }),
      pageWidth / 2,
      83,
    );

    autoTable(doc, {
      startY: 94,
      head: [
        [
          "Payment Number",
          "Invoice",
          "Method",
          "Account",
          "Reference",
          "Amount",
        ],
      ],
      body: [
        [
          payment.payment_number || "-",
          payment.invoice_number || "-",
          payment.payment_method || "-",
          getAccountLabel({
            account_code: payment.account_code,
            account_name: payment.account_name,
          }),
          payment.reference_number || "-",
          Number(payment.amount || 0).toFixed(2),
        ],
      ],
      theme: "grid",
      styles: {
        fontSize: 8,
        cellPadding: 3,
        textColor: [51, 65, 85],
        lineColor: [226, 232, 240],
      },
      headStyles: {
        fillColor: [37, 99, 235],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      columnStyles: {
        5: { halign: "right" },
      },
    });

    let finalY = doc.lastAutoTable.finalY + 16;

    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text("Payment Amount:", pageWidth - 80, finalY);

    doc.text(
      Number(payment.amount || 0).toLocaleString("en-PK", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      pageWidth - 14,
      finalY,
      { align: "right" },
    );

    if (payment.notes) {
      finalY += 20;

      doc.setFontSize(10);
      doc.text("Notes:", 14, finalY);

      finalY += 7;
      doc.setFont("helvetica", "normal");

      const noteLines = doc.splitTextToSize(payment.notes, pageWidth - 28);

      doc.text(noteLines, 14, finalY);
    }

    const pageHeight = doc.internal.pageSize.getHeight();

    doc.setDrawColor(226, 232, 240);
    doc.line(14, pageHeight - 29, pageWidth - 14, pageHeight - 29);

    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    doc.text("Thank you for your payment.", pageWidth / 2, pageHeight - 19, {
      align: "center",
    });

    const filename = String(payment.payment_number || "Receipt").replace(
      /[^a-zA-Z0-9_-]/g,
      "_",
    );

    doc.save(`Payment-${filename}.pdf`);
  }

  // All hooks must remain above the permission-based returns.
  if (permissionLoading) {
    return <PermissionLoading />;
  }

  if (!canView) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
        {permissionError && (
          <div className="mx-auto max-w-lg px-4 pt-6">
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
              {permissionError}
              <button
                type="button"
                onClick={() => setPermissionRetry((value) => value + 1)}
                className="ml-2 font-bold underline"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        <AccessDenied onBack={() => window.history.back()} />
      </div>
    );
  }

  return (
    <div className={`sales-payments-page min-h-screen space-y-6 text-slate-800 dark:text-slate-100 ${showPaymentForm ? "-mx-4 -my-5 sm:-mx-6 sm:-my-7 xl:-mx-9 xl:-my-8 p-2 sm:p-3 lg:p-4 w-auto max-w-none" : "erp-listing-bg p-4 sm:p-6 lg:p-8 dark:bg-slate-950"}`}>
      {/* Page header (register view) */}
      {!showPaymentForm && (
        <div className="erp-gradient-header flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-blue-700 dark:border-blue-900/70 dark:bg-blue-950/60 dark:text-blue-300">
              <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-400" />
              Sales Management
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              Sales Payments
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Record customer receipts, track invoice balances, and review your
              payment history.
            </p>
          </div>

          {canCreate && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={addPayment}
                className={primaryButtonClass}
              >
                <Icon name="plus" className="h-4 w-4" />
                Record Payment
              </button>
            </div>
          )}
        </div>
      )}

      {/* Error message */}
      {error && (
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
            className="rounded-lg p-1 transition hover:bg-red-100 dark:hover:bg-red-900/60"
            aria-label="Dismiss error"
          >
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary cards */}
      {!showPaymentForm && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <SummaryCard
            title="Total Payments Recorded"
            value={payments.length.toLocaleString("en-PK")}
            description="All receipts in payment history"
            icon="receipt"
            accent="blue"
          />

          <SummaryCard
            title="Total Amount Collected"
            value={`₨ ${formatMoney(totalCollected)}`}
            description="Combined value of recorded receipts"
            icon="wallet"
            accent="green"
          />

          <SummaryCard
            title="Payment Methods Used"
            value={paymentMethodsUsed.toLocaleString("en-PK")}
            description="Distinct methods in your records"
            icon="bank"
            accent="violet"
          />
        </section>
      )}

      {/* Payment form */}
      {showPaymentForm && (
        <form
          onSubmit={savePayment}
          className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"
        >
          {/* Header card */}
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                <Icon
                  name={editingPaymentId ? "edit" : "wallet"}
                  className="h-6 w-6"
                />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {editingPaymentId ? "Edit Payment" : "Record a Payment"}
                </h2>

                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {editingPaymentId
                    ? "Update the information for this customer receipt."
                    : "Enter the receipt details and link it to a sales invoice."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editingPaymentId && (
                <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                  Editing payment
                </span>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  resetForm();
                  setError("");
                }}
                className={secondaryButtonClass}
              >
                Cancel
              </button>
            </div>
          </div>

          {/* 01 PAYMENT DETAILS */}
          <section>
            <SectionHeading
              number="01"
              title="Payment Details"
              subtitle="Invoice, date, amount, method, and deposit account."
            />

            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="min-w-0">
                <label className={labelClass}>Payment Number</label>
                <input
                  value={paymentNumber}
                  onChange={(e) => setPaymentNumber(e.target.value)}
                  placeholder="e.g. PAY-001"
                  className={inputClass}
                />
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Leave blank if your API generates this number.
                </p>
              </div>

              <div className="min-w-0">
                <label className={labelClass}>Sales Invoice *</label>

                <select
                  value={invoiceId}
                  onChange={(e) => setInvoiceId(e.target.value)}
                  required
                  className={inputClass}
                >
                  <option value="">Select an invoice</option>

                  {invoices
                    .filter(
                      (invoice) =>
                        Number(invoice.balance_amount) > 0 ||
                        String(invoice.invoice_id) === String(invoiceId),
                    )
                    .map((invoice) => (
                      <option
                        key={invoice.invoice_id}
                        value={invoice.invoice_id}
                      >
                        {invoice.invoice_number} — {invoice.customer_name} —
                        Balance: {formatMoney(invoice.balance_amount)}
                      </option>
                    ))}
                </select>
              </div>

              <div className="min-w-0">
                <label className={labelClass}>Payment Date *</label>

                <input
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                  className={inputClass}
                />
              </div>

              <div className="min-w-0">
                <label className={labelClass}>Amount *</label>

                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-bold text-slate-400 dark:text-slate-500">
                    ₨
                  </span>

                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    placeholder="0"
                    className={`${inputClass} pl-9 font-semibold tabular-nums`}
                  />
                </div>

                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Enter a positive amount in PKR.
                </p>
              </div>

              <div className="min-w-0">
                <label className={labelClass}>Payment Method *</label>

                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  required
                  className={inputClass}
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK">Bank</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CARD">Card</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              {/* Cash / Bank account selection */}
              <div className="min-w-0">
                <label className={labelClass}>Deposit Account *</label>

                <select
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  required
                  className={inputClass}
                >
                  {/* <option value="">Select Cash/Bank account</option> */}

                  {accounts.map((account) => (
                    <option key={account.account_id} value={account.account_id}>
                      {getAccountLabel(account)}
                    </option>
                  ))}
                </select>

                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Select the Cash or Bank ledger account receiving this payment.
                </p>

                {accounts.length === 0 && (
                  <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                    No eligible Cash/Bank accounts were returned by the API.
                  </p>
                )}
              </div>
            </div>

            {/* Selected invoice summary */}
            {selectedInvoice && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Invoice Summary
                  </h4>
                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    {selectedInvoice.invoice_number || "Invoice"}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300 sm:block">
                    <span>Invoice Total</span>
                    <p className="font-semibold text-slate-900 dark:text-white sm:mt-1">
                      ₨ {formatMoney(selectedInvoice.total_amount)}
                    </p>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300 sm:block">
                    <span>Already Paid</span>
                    <p className="font-semibold text-emerald-700 dark:text-emerald-300 sm:mt-1">
                      ₨ {formatMoney(selectedInvoice.paid_amount)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-dashed border-slate-300 pt-4 dark:border-slate-600 sm:block sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Remaining Balance
                    </span>
                    <p className="text-xl font-black tracking-tight text-blue-700 dark:text-blue-300 sm:mt-1">
                      ₨ {formatMoney(selectedInvoice.balance_amount)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Selected account summary */}
            {selectedAccount && (
              <div className="mt-4 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-700 ring-1 ring-indigo-100 dark:bg-slate-900 dark:text-indigo-300 dark:ring-indigo-900/60">
                  <Icon name="bank" className="h-5 w-5" />
                </div>

                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Payment will be deposited into
                  </p>
                  <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">
                    {getAccountLabel(selectedAccount)}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* 02 ADDITIONAL INFORMATION */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <SectionHeading
              number="02"
              title="Additional Information"
              subtitle="Optional reference number and notes."
              tone="indigo"
            />

            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              <div className="min-w-0">
                <label className={labelClass}>Reference Number</label>
                <input
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Optional transaction reference"
                  className={inputClass}
                />
              </div>

              <div className="min-w-0 md:col-span-2 xl:col-span-3">
                <label className={labelClass}>Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                  placeholder="Add any relevant notes about this payment..."
                  className={`${inputClass} resize-y`}
                />
              </div>
            </div>
          </section>

          {/* Footer */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Fields marked with * are required.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  resetForm();
                  setError("");
                }}
                className={secondaryButtonClass}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  saving ||
                  accounts.length === 0 ||
                  (editingPaymentId ? !canEdit : !canCreate)
                }
                className={`${primaryButtonClass} min-w-[170px]`}
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    {editingPaymentId ? "Updating..." : "Saving..."}
                  </>
                ) : (
                  <>
                    <Icon name="check" className="h-4 w-4" />
                    {editingPaymentId ? "Update Payment" : "Save Payment"}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Payment history (no overflow-hidden, so the Columns dropdown is never clipped) */}
      {!showPaymentForm && (
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Payment History
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Search, review, and edit recorded customer payments.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                {payments.length} {payments.length === 1 ? "record" : "records"}
              </span>

              {/* Columns dropdown */}
              <div className="relative z-[60] shrink-0">
                <button
                  type="button"
                  onClick={() => setShowColumnDropdown((previous) => !previous)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  aria-expanded={showColumnDropdown}
                  aria-haspopup="dialog"
                >
                  <Icon name="eye" className="h-4 w-4" />
                  Columns
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-200">
                    {visibleColumnCount}/{paymentColumns.length}
                  </span>
                  <Icon
                    name="chevron"
                    className={`h-3.5 w-3.5 transition ${
                      showColumnDropdown ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showColumnDropdown && (
                  <>
                    <button
                      type="button"
                      aria-label="Close columns menu"
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setShowColumnDropdown(false)}
                    />

                    <div
                      className="absolute right-0 top-full z-50 mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900"
                      role="dialog"
                      aria-label="Table column settings"
                    >
                      <div className="flex items-center justify-between px-2 pb-2 pt-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Show columns
                        </p>

                        <button
                          type="button"
                          onClick={toggleAllColumns}
                          className="text-xs font-semibold text-blue-600 hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
                        >
                          {allColumnsVisible ? "Hide all" : "Show all"}
                        </button>
                      </div>

                      <div className="max-h-72 overflow-y-auto [scrollbar-width:thin]">
                        {paymentColumns.map((column) => (
                          <label
                            key={column.key}
                            className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(visibleColumns[column.key])}
                              onChange={() => toggleColumn(column.key)}
                              className="h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-600"
                            />
                            {column.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
            <div className="relative min-w-0 flex-1">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              />

              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search payment, invoice, customer, or reference..."
                className={`${inputClass} pl-10`}
                aria-label="Search payments"
              />
            </div>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className={`${inputClass} sm:w-[220px]`}
              aria-label="Filter by payment method"
            >
              <option value="ALL">All payment methods</option>
              <option value="CASH">Cash</option>
              <option value="BANK">Bank</option>
              <option value="CHEQUE">Cheque</option>
              <option value="CARD">Card</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 p-16">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                Loading payment history...
              </p>
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                <Icon name="receipt" className="h-7 w-7" />
              </div>

              <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                {payments.length === 0
                  ? "No payments recorded yet"
                  : "No matching payments"}
              </p>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {payments.length === 0
                  ? "Record your first customer payment to see it listed here."
                  : "Try changing your search term or selecting another payment method."}
              </p>

              {payments.length === 0 && canCreate ? (
                <button
                  type="button"
                  onClick={addPayment}
                  className={`${primaryButtonClass} mt-4`}
                >
                  <Icon name="plus" className="h-4 w-4" />
                  Record First Payment
                </button>
              ) : payments.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    setMethodFilter("ALL");
                  }}
                  className={`${secondaryButtonClass} mt-4`}
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          ) : (
            <div
              className="w-full overflow-x-auto [scrollbar-width:thin]"
              role="region"
              aria-label="Sales payment history table"
              tabIndex={0}
            >
              <table
                className="w-full text-sm"
                style={{
                  minWidth: `${Math.max(visibleColumnCount * 145, 350)}px`,
                }}
              >
                <thead className="bg-slate-50 dark:bg-slate-800">
                  <tr>
                    {paymentColumns
                      .filter((column) => visibleColumns[column.key])
                      .map((column) => (
                        <th
                          key={column.key}
                          className={`px-5 py-4 font-bold text-slate-500 dark:text-slate-300 ${
                            column.key === "amount"
                              ? "text-right"
                              : column.key === "actions"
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
                  {filteredPayments.map((payment) => (
                    <tr
                      key={payment.payment_id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      {visibleColumns.payment && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <button
                            type="button"
                            onClick={() => viewPayment(payment.payment_id)}
                            className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                          >
                            {payment.payment_number || "-"}
                          </button>

                          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                            ID: {payment.payment_id}
                          </p>
                        </td>
                      )}

                      {visibleColumns.invoice && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                            {payment.invoice_number || "-"}
                          </span>
                        </td>
                      )}

                      {visibleColumns.customer && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <p className="max-w-[200px] truncate font-semibold text-slate-800 dark:text-slate-100">
                            {payment.customer_name || "-"}
                          </p>
                        </td>
                      )}

                      {visibleColumns.date && (
                        <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                          {formatDate(payment.payment_date)}
                        </td>
                      )}

                      {visibleColumns.amount && (
                        <td className="whitespace-nowrap px-5 py-4 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                          ₨ {formatMoney(payment.amount)}
                        </td>
                      )}

                      {visibleColumns.method && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <PaymentMethodBadge method={payment.payment_method} />
                        </td>
                      )}

                      {visibleColumns.reference && (
                        <td className="max-w-[170px] truncate px-5 py-4 text-slate-500 dark:text-slate-400">
                          {payment.reference_number || "—"}
                        </td>
                      )}

                      {visibleColumns.actions && (
                        <td className="whitespace-nowrap px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => viewPayment(payment.payment_id)}
                              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                            >
                              View
                            </button>

                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => editPayment(payment.payment_id)}
                                className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                              >
                                Edit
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
              Showing {filteredPayments.length} of {payments.length} payment
              {payments.length === 1 ? "" : "s"}
            </span>
            <span>Amounts displayed in PKR format.</span>
          </div>
        </section>
      )}

      {/* Receipt modal */}
      {selectedPayment && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedPayment(null);
            }
          }}
        >
          <div
            className="max-h-[94vh] w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-receipt-title"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900 sm:px-7">
              <div className="min-w-0">
                <h2
                  id="payment-receipt-title"
                  className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
                >
                  Payment Receipt
                </h2>

                <p className="mt-1 truncate text-sm text-slate-500 dark:text-slate-400">
                  {selectedPayment.payment_number || "Receipt"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                aria-label="Close receipt"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
              >
                <Icon name="close" className="h-5 w-5" />
              </button>
            </div>

            <div
              id="payment-receipt"
              className="max-h-[72vh] overflow-y-auto bg-white p-5 text-slate-900 sm:p-8"
            >
              <div className="flex flex-col justify-between gap-5 border-b-2 border-slate-900 pb-6 sm:flex-row sm:items-start">
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-xl font-black text-white">
                      G
                    </span>
                    <h1 className="text-3xl font-black tracking-tight text-slate-900">
                      GOLDENLAKE
                    </h1>
                  </div>
                  <p className="mt-2 text-sm text-slate-500">
                    Customer Payment Receipt
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                    Payment Number
                  </p>
                  <p className="mt-1 break-all text-xl font-extrabold text-slate-900">
                    {selectedPayment.payment_number || "-"}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">
                    Date: {formatDate(selectedPayment.payment_date)}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Method: {selectedPayment.payment_method || "-"}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Account:{" "}
                    {getAccountLabel({
                      account_code: selectedPayment.account_code,
                      account_name: selectedPayment.account_name,
                    })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 border-b border-slate-200 py-6 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-5">
                  <p className="mb-3 text-xs font-extrabold uppercase tracking-widest text-slate-400">
                    Received From
                  </p>
                  <p className="text-lg font-bold text-slate-900">
                    {selectedPayment.customer_name || "-"}
                  </p>
                  {selectedPayment.customer_code && (
                    <p className="mt-1 text-sm text-slate-500">
                      Customer code: {selectedPayment.customer_code}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl bg-slate-50 p-5">
                  <p className="mb-3 text-xs font-extrabold uppercase tracking-widest text-slate-400">
                    Against Invoice
                  </p>
                  <p className="text-lg font-bold text-slate-900">
                    {selectedPayment.invoice_number || "-"}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Linked sales invoice
                  </p>
                </div>
              </div>

              <div className="mt-6 w-full overflow-x-auto rounded-xl border border-slate-200 [scrollbar-width:thin]">
                <table className="w-full min-w-[650px] text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      {[
                        "Payment Number",
                        "Invoice",
                        "Method",
                        "Deposit Account",
                        "Reference",
                        "Amount",
                      ].map((heading, index) => (
                        <th
                          key={heading}
                          className={`px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-slate-500 ${
                            index === 5 ? "text-right" : "text-left"
                          }`}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="px-4 py-4 text-slate-700">
                        {selectedPayment.payment_number || "-"}
                      </td>
                      <td className="px-4 py-4 text-slate-700">
                        {selectedPayment.invoice_number || "-"}
                      </td>
                      <td className="px-4 py-4 text-slate-700">
                        {selectedPayment.payment_method || "-"}
                      </td>
                      <td className="px-4 py-4 text-slate-700">
                        {getAccountLabel({
                          account_code: selectedPayment.account_code,
                          account_name: selectedPayment.account_name,
                        })}
                      </td>
                      <td className="px-4 py-4 text-slate-700">
                        {selectedPayment.reference_number || "-"}
                      </td>
                      <td className="px-4 py-4 text-right font-bold text-slate-900">
                        ₨ {formatMoney(selectedPayment.amount)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-6 flex justify-end">
                <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-extrabold text-slate-900">
                      Total Payment Received
                    </span>
                    <span className="text-xl font-black tabular-nums text-blue-700">
                      ₨ {formatMoney(selectedPayment.amount)}
                    </span>
                  </div>
                </div>
              </div>

              {selectedPayment.notes && (
                <div className="mt-6 border-t border-slate-200 pt-5">
                  <p className="font-bold text-slate-900">Notes</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                    {selectedPayment.notes}
                  </p>
                </div>
              )}

              <div className="mt-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-400">
                Thank you for your payment.
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => editPayment(selectedPayment.payment_id)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                >
                  <Icon name="edit" className="h-4 w-4" />
                  Edit Payment
                </button>
              )}

              <button
                type="button"
                onClick={printPayment}
                className={secondaryButtonClass}
              >
                <Icon name="printer" className="h-4 w-4" />
                Print
              </button>

              <button
                type="button"
                onClick={downloadPaymentPDF}
                className={primaryButtonClass}
              >
                <Icon name="download" className="h-4 w-4" />
                Download PDF
              </button>

              <button
                type="button"
                onClick={() => setSelectedPayment(null)}
                className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Loading overlay */}
      {paymentLoading && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Loading payment...
            </span>
          </div>
        </div>
      )}

      {/* Theme-aware styling and print receipt */}
      <style jsx global>{`
        .sales-payments-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f8fafc;
        }

        html[data-theme="dark"] .sales-payments-page {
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

        .sales-payments-page * {
          box-sizing: border-box;
        }

        .sales-payments-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .sales-payments-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .sales-payments-page input,
        .sales-payments-page select,
        .sales-payments-page textarea {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .sales-payments-page input,
        html[data-theme="dark"] .sales-payments-page select,
        html[data-theme="dark"] .sales-payments-page textarea {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .sales-payments-page input::placeholder,
        html[data-theme="dark"] .sales-payments-page textarea::placeholder {
          color: #94a3b8;
        }

        .sales-payments-page input:focus,
        .sales-payments-page select:focus,
        .sales-payments-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .sales-payments-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .sales-payments-page th {
          white-space: nowrap;
        }

        .sales-payments-page tbody tr {
          transition: background-color 150ms ease;
        }

        .sales-payments-page tbody tr:hover {
          background-color: #f8fafc;
        }

        html[data-theme="dark"] .sales-payments-page tbody tr:hover {
          background-color: #1e293b;
        }

        .sales-payments-page select option {
          background: white;
          color: #0f172a;
        }

        html[data-theme="dark"] .sales-payments-page select option {
          background: #0f172a;
          color: #f1f5f9;
        }

        #payment-receipt {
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

          #payment-receipt,
          #payment-receipt * {
            visibility: visible !important;
          }

          #payment-receipt {
            position: absolute !important;
            inset: 0 auto auto 0 !important;
            width: 100% !important;
            max-height: none !important;
            overflow: visible !important;
            padding: 0 !important;
            background: #fff !important;
            color: #0f172a !important;
            box-shadow: none !important;
          }

          #payment-receipt table {
            width: 100%;
          }

          .sales-payments-page {
            background: #ffffff !important;
          }
        }
      `}</style>
    </div>
  );
}
