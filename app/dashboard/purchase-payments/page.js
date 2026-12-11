"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

/* =========================================================
   DATE AND FORM HELPERS
========================================================= */

const getToday = () => {
  const date = new Date();

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getDate()).padStart(2, "0")}`;
};

const createEmptyForm = () => ({
  paymentNumber: "",
  purchaseId: "",
  paymentDate: getToday(),
  amount: "",
  paymentMethod: "CASH",
  referenceNumber: "",
  notes: "",
});

const formatAmount = (value) =>
  Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const getPaymentAmount = (payment) => Number(payment?.amount || 0);

const getPurchaseBalance = (purchase) => Number(purchase?.balance_amount || 0);

const getPaymentIdentifier = (payment) =>
  payment?.payment_number || `PAY-${payment?.payment_id ?? "-"}`;

const getPaymentMethodLabel = (method) => {
  const methods = {
    CASH: "Cash",
    BANK: "Bank",
    CHEQUE: "Cheque",
    CARD: "Card",
    OTHER: "Other",
  };

  return methods[String(method || "").toUpperCase()] || method || "—";
};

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

/* =========================================================
   SMALL UI COMPONENTS
========================================================= */

function Field({ label, children, hint }) {
  return (
    <div className="min-w-0">
      <label className={labelClass}>{label}</label>
      {children}
      {hint && (
        <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

function PaymentMethodBadge({ method }) {
  const value = String(method || "OTHER").toUpperCase();

  const styles = {
    CASH: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-500/30",
    BANK: "bg-blue-50 text-blue-700 ring-blue-600/20 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-500/30",
    CHEQUE:
      "bg-indigo-50 text-indigo-700 ring-indigo-600/20 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-500/30",
    CARD: "bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-950/60 dark:text-violet-300 dark:ring-violet-500/30",
    OTHER:
      "bg-slate-100 text-slate-700 ring-slate-600/20 dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-500/30",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${
        styles[value] || styles.OTHER
      }`}
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {getPaymentMethodLabel(value)}
    </span>
  );
}

function Modal({ children, onClose, wide = false }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[94vh] w-full ${
          wide ? "max-w-6xl" : "max-w-3xl"
        } overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900`}
      >
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ title, subtitle, onClose }) {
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
        aria-label="Close dialog"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xl text-slate-500 transition hover:bg-slate-200 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
      >
        ×
      </button>
    </div>
  );
}

function ReceiptField({ label, value }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4">
      <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
        {label}
      </p>

      <p className="mt-2 break-words text-sm font-bold text-slate-900">
        {value || "—"}
      </p>
    </div>
  );
}

/* =========================================================
   MAIN PAGE
========================================================= */

export default function PurchasePaymentsPage() {
  const [purchases, setPurchases] = useState([]);
  const [payments, setPayments] = useState([]);
  const [rights, setRights] = useState({
    canView: false,
    canCreate: false,
    canUpdate: false,
    canDelete: false,
  });

  const [permissionLoading, setPermissionLoading] = useState(true);

  const [form, setForm] = useState(createEmptyForm);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [popupLoading, setPopupLoading] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingPaymentId, setEditingPaymentId] = useState(null);

  const [selectedPayment, setSelectedPayment] = useState(null);
  const [showReceipt, setShowReceipt] = useState(false);

  const [search, setSearch] = useState("");

  /* ---------------------------------------------------------
     API RESPONSE HELPER
  --------------------------------------------------------- */

  const readApiResponse = useCallback(async (response) => {
    const text = await response.text();

    let data = {};

    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(
          `Invalid API response (${response.status}). Check the server logs.`,
        );
      }
    }

    if (!response.ok || data.success === false) {
      throw new Error(
        data.message || data.error || `Request failed (${response.status})`,
      );
    }

    return data;
  }, []);

  /* ---------------------------------------------------------
     FETCH DATA
  --------------------------------------------------------- */

  const fetchData = useCallback(
    async ({ silent = false } = {}) => {
      if (!rights.canView) {
        return;
      }
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const [purchasesResponse, paymentsResponse] = await Promise.all([
          fetch("/api/purchases"),
          fetch("/api/purchase-payments"),
        ]);

        const [purchasesData, paymentsData] = await Promise.all([
          readApiResponse(purchasesResponse),
          readApiResponse(paymentsResponse),
        ]);

        setPurchases(purchasesData.purchases || []);
        setPayments(paymentsData.payments || []);

        if (silent) {
          setMessage("Payment history refreshed successfully.");
          setError("");
        }
      } catch (err) {
        setError(err.message || "Failed to load payment data.");
      } finally {
        if (silent) {
          setRefreshing(false);
        } else {
          setLoading(false);
        }
      }
    },
    [readApiResponse, rights.canView],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadPermissionsAndData() {
      try {
        setPermissionLoading(true);
        setLoading(true);
        setError("");

        // First load the current user's permissions.
        const permissionResponse = await fetch("/api/permissions/current", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const permissionData = await readApiResponse(permissionResponse);

        const toBoolean = (value) =>
          value === true ||
          value === 1 ||
          value === "1" ||
          String(value).toLowerCase() === "true";

        const paymentPermission = (permissionData.permissions || []).find(
          (permission) =>
            String(permission.permission_key || "").toLowerCase() ===
            "purchase_payment",
        );

        const userRights = {
          canView: toBoolean(paymentPermission?.can_view),
          canCreate: toBoolean(paymentPermission?.can_create),
          canUpdate: toBoolean(paymentPermission?.can_update),
          canDelete: toBoolean(paymentPermission?.can_delete),
        };

        if (cancelled) return;

        setRights(userRights);

        // Do not load payment data when the user cannot view this module.
        if (!userRights.canView) {
          setLoading(false);
          return;
        }

        const [purchasesResponse, paymentsResponse] = await Promise.all([
          fetch("/api/purchases", {
            credentials: "same-origin",
            cache: "no-store",
          }),
          fetch("/api/purchase-payments", {
            credentials: "same-origin",
            cache: "no-store",
          }),
        ]);

        const [purchasesData, paymentsData] = await Promise.all([
          readApiResponse(purchasesResponse),
          readApiResponse(paymentsResponse),
        ]);

        if (cancelled) return;

        setPurchases(purchasesData.purchases || []);
        setPayments(paymentsData.payments || []);
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to load payment data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setPermissionLoading(false);
        }
      }
    }

    loadPermissionsAndData();

    return () => {
      cancelled = true;
    };
  }, [readApiResponse]);

  /* ---------------------------------------------------------
     DERIVED DATA
  --------------------------------------------------------- */

  const selectedPurchase = useMemo(
    () =>
      purchases.find(
        (purchase) => Number(purchase.purchase_id) === Number(form.purchaseId),
      ),
    [purchases, form.purchaseId],
  );

  const totalPayments = useMemo(
    () => payments.reduce((sum, payment) => sum + getPaymentAmount(payment), 0),
    [payments],
  );

  const totalOutstanding = useMemo(
    () =>
      purchases.reduce(
        (sum, purchase) => sum + getPurchaseBalance(purchase),
        0,
      ),
    [purchases],
  );

  const filteredPayments = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return payments;

    return payments.filter((payment) => {
      const searchable = [
        payment.payment_number,
        payment.purchase_number,
        payment.supplier_name,
        payment.supplier_code,
        payment.reference_number,
        payment.payment_method,
        payment.payment_date,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchable.includes(query);
    });
  }, [payments, search]);

  /* ---------------------------------------------------------
     FORM ACTIONS
  --------------------------------------------------------- */

  function updateForm(name, value) {
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function resetForm() {
    setForm(createEmptyForm());
    setEditingPaymentId(null);
  }

  function openAddForm() {
    if (!rights.canCreate) {
      setError("You do not have permission to create purchase payments.");
      return;
    }

    resetForm();
    setSelectedPayment(null);
    setShowReceipt(false);
    setError("");
    setMessage("");
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function cancelForm() {
    resetForm();
    setShowForm(false);
    setError("");
    setMessage("");
  }

  /* ---------------------------------------------------------
     SAVE PAYMENT
  --------------------------------------------------------- */

  async function savePayment(event) {
    event.preventDefault();
    const isEditing = editingPaymentId !== null;

    if (isEditing && !rights.canUpdate) {
      setError("You do not have permission to update purchase payments.");
      return;
    }

    if (!isEditing && !rights.canCreate) {
      setError("You do not have permission to create purchase payments.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (!form.purchaseId) {
        throw new Error("Please select a purchase.");
      }

      if (!form.paymentDate) {
        throw new Error("Payment date is required.");
      }

      const amount = Number(form.amount);

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error("Payment amount must be greater than zero.");
      }

      const isEditing = editingPaymentId !== null;

      const payload = {
        ...form,
        paymentId: editingPaymentId,
        purchaseId: Number(form.purchaseId),
        amount,
      };

      const response = await fetch("/api/purchase-payments", {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      await readApiResponse(response);

      await fetchData({ silent: true });

      setMessage(
        isEditing
          ? "Purchase payment updated successfully."
          : "Purchase payment recorded successfully.",
      );

      resetForm();
      setShowForm(false);
      setSelectedPayment(null);
      setShowReceipt(false);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  /* ---------------------------------------------------------
     VIEW PAYMENT RECEIPT
  --------------------------------------------------------- */

  async function openPayment(payment) {
    try {
      setError("");
      setMessage("");
      setPopupLoading(true);

      const response = await fetch(
        `/api/purchase-payments?id=${payment.payment_id}`,
      );

      const data = await readApiResponse(response);

      const detailedPayment =
        data.payment ||
        (data.payments || []).find(
          (item) => Number(item.payment_id) === Number(payment.payment_id),
        );

      setSelectedPayment(detailedPayment || payment);
      setShowReceipt(true);
    } catch {
      setSelectedPayment(payment);
      setShowReceipt(true);

      setError(
        "Could not load additional receipt details. Showing the available payment information.",
      );
    } finally {
      setPopupLoading(false);
    }
  }

  /* ---------------------------------------------------------
     EDIT PAYMENT
  --------------------------------------------------------- */

  async function editPayment(payment) {
    if (!rights.canUpdate) {
      setError("You do not have permission to edit purchase payments.");
      return;
    }
    try {
      setError("");
      setMessage("");
      setPopupLoading(true);

      let detail = payment;

      try {
        const response = await fetch(
          `/api/purchase-payments?id=${payment.payment_id}`,
        );

        const data = await readApiResponse(response);

        detail =
          data.payment ||
          (data.payments || []).find(
            (item) => Number(item.payment_id) === Number(payment.payment_id),
          ) ||
          payment;
      } catch {
        detail = payment;
      }

      setSelectedPayment(null);
      setShowReceipt(false);

      setEditingPaymentId(detail.payment_id);

      setForm({
        paymentNumber: detail.payment_number || "",
        purchaseId: String(detail.purchase_id || ""),
        paymentDate: detail.payment_date
          ? String(detail.payment_date).split("T")[0]
          : getToday(),
        amount:
          detail.amount !== null && detail.amount !== undefined
            ? String(detail.amount)
            : "",
        paymentMethod: detail.payment_method || "CASH",
        referenceNumber: detail.reference_number || "",
        notes: detail.notes || "",
      });

      setShowForm(true);

      setMessage(
        `Editing Payment ${detail.payment_number || detail.payment_id}`,
      );

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (err) {
      setError(err.message || "Failed to open payment for editing.");
    } finally {
      setPopupLoading(false);
    }
  }

  /* ---------------------------------------------------------
     RECEIPT ACTIONS
  --------------------------------------------------------- */

  function closeReceipt() {
    setShowReceipt(false);
    setSelectedPayment(null);
  }

  function printReceipt() {
    window.print();
  }

  function downloadPDF() {
    if (!selectedPayment) return;

    const payment = selectedPayment;
    const doc = new jsPDF();

    const amount = Number(payment.amount || 0).toFixed(2);

    const purchaseTotal = Number(
      payment.purchase_total ?? payment.total_amount ?? 0,
    ).toFixed(2);

    const paidAmount = Number(
      payment.paid_amount ?? payment.purchase_paid_amount ?? 0,
    ).toFixed(2);

    const balanceAmount = Number(
      payment.balance_amount ?? payment.purchase_balance_amount ?? 0,
    ).toFixed(2);

    doc.setFillColor(15, 40, 75);
    doc.rect(0, 0, 210, 39, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text("ERP SYSTEM", 105, 16, {
      align: "center",
    });

    doc.setFontSize(12);
    doc.text("PURCHASE PAYMENT RECEIPT", 105, 27, {
      align: "center",
    });

    doc.setFontSize(10);
    doc.setTextColor(60, 70, 85);
    doc.setFont("helvetica", "normal");

    doc.text(`Payment #: ${payment.payment_number || "-"}`, 20, 51);

    doc.text(`Date: ${formatDate(payment.payment_date)}`, 20, 59);

    doc.text(`Purchase #: ${payment.purchase_number || "-"}`, 20, 67);

    doc.text(`Supplier: ${payment.supplier_name || "-"}`, 20, 75);

    doc.text(`Supplier Code: ${payment.supplier_code || "-"}`, 20, 83);

    autoTable(doc, {
      startY: 94,
      head: [["Description", "Amount"]],
      body: [
        ["Purchase Total", purchaseTotal],
        ["Paid Amount", paidAmount],
        ["Payment Made", amount],
        ["Remaining Balance", balanceAmount],
      ],
      theme: "grid",
      styles: {
        fontSize: 10,
        cellPadding: 4,
        textColor: [45, 55, 72],
        lineColor: [226, 232, 240],
      },
      headStyles: {
        fillColor: [30, 64, 110],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY + 15 : 130;

    doc.setFont("helvetica", "bold");
    doc.text("Payment Method:", 20, finalY);

    doc.setFont("helvetica", "normal");
    doc.text(getPaymentMethodLabel(payment.payment_method), 65, finalY);

    doc.setFont("helvetica", "bold");
    doc.text("Reference Number:", 20, finalY + 8);

    doc.setFont("helvetica", "normal");
    doc.text(payment.reference_number || "-", 65, finalY + 8);

    doc.setFont("helvetica", "bold");
    doc.text("Notes:", 20, finalY + 20);

    doc.setFont("helvetica", "normal");

    const noteLines = doc.splitTextToSize(payment.notes || "-", 165);

    doc.text(noteLines, 20, finalY + 28);

    doc.setFontSize(9);
    doc.setTextColor(120, 130, 145);
    doc.text("Generated by ERP System", 105, 285, {
      align: "center",
    });

    const filename = String(
      payment.payment_number || "purchase-payment",
    ).replace(/[<>:"/\\|?*]+/g, "-");

    doc.save(`${filename}.pdf`);
  }

  /* ---------------------------------------------------------
     LOADING / ACCESS STATES
  --------------------------------------------------------- */

  if (loading || permissionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 text-sm font-semibold text-slate-700 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
          Loading purchase payments...
        </div>
      </div>
    );
  }

  if (!rights.canView) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl dark:border-red-900/60 dark:bg-slate-900">
          <div className="text-5xl">🔒</div>

          <h1 className="mt-5 text-2xl font-black text-slate-900 dark:text-white">
            Access Denied
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
            You do not have permission to view Purchase Payments. Please contact
            your administrator if you need access.
          </p>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className={`${primaryButton} mt-6`}
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  /* ---------------------------------------------------------
     PAGE UI
  --------------------------------------------------------- */

  return (
    <div className="purchase-payments-page erp-listing-bg min-h-screen space-y-6 p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6 lg:p-8">
      <style jsx global>{`
        .purchase-payments-page {
          background:
            radial-gradient(
              circle at 0% 0%,
              rgba(219, 234, 254, 0.6),
              transparent 28rem
            ),
            #f0f8fd;
        }

        html[data-theme="dark"] .purchase-payments-page {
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

        .purchase-payments-page * {
          box-sizing: border-box;
        }

        .purchase-payments-page button {
          transition:
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 160ms ease;
        }

        .purchase-payments-page button:not(:disabled):active {
          transform: translateY(1px);
        }

        .purchase-payments-page input,
        .purchase-payments-page select,
        .purchase-payments-page textarea {
          color: #1e293b;
          background-color: #fff;
        }

        html[data-theme="dark"] .purchase-payments-page input,
        html[data-theme="dark"] .purchase-payments-page select,
        html[data-theme="dark"] .purchase-payments-page textarea {
          color: #f1f5f9;
          background-color: #1e293b;
          border-color: #475569;
          color-scheme: dark;
        }

        html[data-theme="dark"] .purchase-payments-page input::placeholder,
        html[data-theme="dark"] .purchase-payments-page textarea::placeholder {
          color: #94a3b8;
        }

        .purchase-payments-page input:focus,
        .purchase-payments-page select:focus,
        .purchase-payments-page textarea:focus {
          outline: none;
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
        }

        .purchase-payments-page table {
          border-collapse: separate;
          border-spacing: 0;
        }

        .purchase-payments-page th {
          white-space: nowrap;
        }

        .purchase-payments-page tbody tr {
          transition: background-color 150ms ease;
        }

        .purchase-payments-page tbody tr:hover {
          background-color: #f8fafc;
        }

        html[data-theme="dark"] .purchase-payments-page tbody tr:hover {
          background-color: #1e293b;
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

          html,
          body {
            background: #ffffff !important;
            color: #111827 !important;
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
            max-width: none !important;
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            color: #111827 !important;
            box-shadow: none !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .print\\:hidden {
            display: none !important;
          }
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
              Purchase Payments
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 sm:text-base">
              Manage supplier payments, track outstanding balances, and open
              printable receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fetchData({ silent: true })}
              disabled={refreshing || saving}
              className={`${secondaryButton} py-3`}
            >
              <span
                className={`text-base leading-none ${
                  refreshing ? "inline-block animate-spin" : ""
                }`}
              >
                ↻
              </span>
              Refresh
            </button>

            {rights.canCreate && (
              <button
                type="button"
                onClick={openAddForm}
                className={`${primaryButton} py-3`}
              >
                <span className="text-xl leading-none">+</span>
                Add Payment
              </button>
            )}
          </div>
        </div>
      )}

      {/* FEEDBACK */}
      {message && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <span>✓ {message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            className="text-lg"
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-100 font-bold dark:bg-red-900/70">
            !
          </span>
          <div className="flex-1 pt-1">{error}</div>
          <button
            type="button"
            onClick={() => setError("")}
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
                Total Payments
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-600 dark:bg-blue-950/60 dark:text-blue-300">
                #
              </span>
            </div>
            <p className="mt-4 text-3xl font-black tracking-tight text-slate-900 dark:text-white">
              {payments.length.toLocaleString("en-PK")}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              Supplier payment transactions
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                Total Paid
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-xl text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                ✓
              </span>
            </div>
            <p className="mt-4 break-words text-2xl font-black tracking-tight text-emerald-700 dark:text-emerald-300">
              {formatAmount(totalPayments)}
            </p>
            <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
              Combined recorded payments
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-amber-900/70 dark:from-amber-950/50 dark:to-slate-900">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                Outstanding
              </p>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-xl text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                !
              </span>
            </div>
            <p className="mt-4 break-words text-2xl font-black tracking-tight text-amber-800 dark:text-amber-300">
              {formatAmount(totalOutstanding)}
            </p>
            <p className="mt-1 text-xs text-amber-700/70 dark:text-amber-400">
              Remaining purchase balance
            </p>
          </div>
        </div>
      )}

      {/* ADD / EDIT FORM */}
      {showForm && (
        <form
          onSubmit={savePayment}
          className="space-y-7 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-7"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                {editingPaymentId ? "✎" : "+"}
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {editingPaymentId
                    ? "Edit Purchase Payment"
                    : "Record a Payment"}
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {editingPaymentId
                    ? "Update the payment information below."
                    : "Enter the payment details to record a supplier transaction."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editingPaymentId && (
                <span className="rounded-full bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800">
                  Editing {form.paymentNumber || editingPaymentId}
                </span>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={cancelForm}
                className={secondaryButton}
              >
                Cancel
              </button>
            </div>
          </div>

          {/* 01 PAYMENT INFORMATION */}
          <section>
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-sm font-extrabold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                01
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Payment Information
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Payment number, date, method, purchase, amount, and reference.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              <Field label="Payment Number">
                <input
                  value={form.paymentNumber}
                  onChange={(event) =>
                    updateForm("paymentNumber", event.target.value)
                  }
                  placeholder="e.g. PPAY-001"
                  className={inputClass}
                />
              </Field>

              <Field label="Payment Date *">
                <input
                  type="date"
                  value={form.paymentDate}
                  onChange={(event) =>
                    updateForm("paymentDate", event.target.value)
                  }
                  className={inputClass}
                  required
                />
              </Field>

              <Field label="Payment Method">
                <select
                  value={form.paymentMethod}
                  onChange={(event) =>
                    updateForm("paymentMethod", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="CASH">Cash</option>
                  <option value="BANK">Bank</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CARD">Card</option>
                  <option value="OTHER">Other</option>
                </select>
              </Field>

              <Field label="Purchase *">
                <select
                  value={form.purchaseId}
                  onChange={(event) =>
                    updateForm("purchaseId", event.target.value)
                  }
                  className={inputClass}
                  required
                >
                  <option value="">Select a purchase</option>

                  {purchases
                    .filter(
                      (purchase) =>
                        getPurchaseBalance(purchase) > 0 ||
                        Number(purchase.purchase_id) ===
                          Number(form.purchaseId),
                    )
                    .map((purchase) => (
                      <option
                        key={purchase.purchase_id}
                        value={purchase.purchase_id}
                      >
                        {purchase.purchase_number ||
                          `Purchase ${purchase.purchase_id}`}{" "}
                        — {purchase.supplier_name || "Supplier"} — Balance:{" "}
                        {formatAmount(purchase.balance_amount)}
                      </option>
                    ))}
                </select>
              </Field>

              <Field
                label="Payment Amount *"
                hint={
                  selectedPurchase
                    ? undefined
                    : "Enter the amount paid to the supplier."
                }
              >
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-bold text-slate-400">
                    PKR
                  </span>

                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={form.amount}
                    onChange={(event) =>
                      updateForm("amount", event.target.value)
                    }
                    placeholder="0"
                    className={`${inputClass} pl-12`}
                    required
                  />
                </div>

                {selectedPurchase && (
                  <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Current outstanding:{" "}
                    <span className="font-bold text-amber-700 dark:text-amber-300">
                      {formatAmount(selectedPurchase.balance_amount)}
                    </span>
                  </p>
                )}
              </Field>

              <Field label="Reference Number">
                <input
                  value={form.referenceNumber}
                  onChange={(event) =>
                    updateForm("referenceNumber", event.target.value)
                  }
                  placeholder="Cheque, bank reference, etc."
                  className={inputClass}
                />
              </Field>
            </div>
          </section>

          {/* 02 NOTES AND SUMMARY */}
          <section className="border-t border-slate-100 pt-6 dark:border-slate-800">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-sm font-extrabold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                02
              </span>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Notes and Summary
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add optional notes and review the selected purchase.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_340px]">
              <div>
                <label className={labelClass}>Notes</label>
                <textarea
                  value={form.notes}
                  onChange={(event) => updateForm("notes", event.target.value)}
                  rows={5}
                  placeholder="Add payment notes or any additional details..."
                  className={inputClass}
                />
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-800/70">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 dark:text-white">
                    Payment Summary
                  </h4>
                  <span className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700">
                    PKR
                  </span>
                </div>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Supplier</span>
                    <span className="text-right font-semibold text-slate-900 dark:text-white">
                      {selectedPurchase?.supplier_name || "—"}
                    </span>
                  </div>

                  {selectedPurchase?.supplier_code && (
                    <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                      <span>Supplier Code</span>
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {selectedPurchase.supplier_code}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Purchase Total</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {formatAmount(selectedPurchase?.total_amount)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 text-slate-600 dark:text-slate-300">
                    <span>Remaining Balance</span>
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                      {formatAmount(selectedPurchase?.balance_amount)}
                    </span>
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-4 dark:border-slate-600">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Payment Amount
                      </span>
                      <span className="text-xl font-black tracking-tight text-blue-700 dark:text-blue-300">
                        {formatAmount(form.amount)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* FOOTER */}
          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Fields marked with * are required. Please verify the purchase and
              amount before saving.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={cancelForm}
                className={secondaryButton}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className={`${primaryButton} min-w-[190px]`}
              >
                {saving ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    {editingPaymentId ? "Updating..." : "Saving..."}
                  </>
                ) : (
                  <>
                    <span>✓</span>
                    {editingPaymentId ? "Update Payment" : "Save Payment"}
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* PAYMENT HISTORY */}
      {!showForm && (
        <section className="rounded-3xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 rounded-t-3xl border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Payment History
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Review supplier payments, update records, and open printable
                receipts.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {payments.length} records
            </span>
          </div>

          <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search payment, purchase, supplier, reference..."
              className={`${inputClass} md:max-w-md`}
              aria-label="Search payment history"
            />
          </div>

          <div className="w-full overflow-x-auto [scrollbar-width:thin]">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                    Payment
                  </th>
                  <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                    Purchase
                  </th>
                  <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                    Supplier
                  </th>
                  <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                    Date
                  </th>
                  <th className="px-5 py-4 text-right font-bold text-slate-500 dark:text-slate-300">
                    Amount
                  </th>
                  <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                    Method
                  </th>
                  <th className="px-5 py-4 text-left font-bold text-slate-500 dark:text-slate-300">
                    Reference
                  </th>
                  <th className="px-5 py-4 text-center font-bold text-slate-500 dark:text-slate-300">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredPayments.map((payment) => (
                  <tr
                    key={payment.payment_id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <td className="whitespace-nowrap px-5 py-4">
                      <button
                        type="button"
                        onClick={() => openPayment(payment)}
                        className="font-extrabold text-blue-700 hover:text-blue-900 hover:underline dark:text-blue-300 dark:hover:text-blue-200"
                      >
                        {getPaymentIdentifier(payment)}
                      </button>
                      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                        ID: {payment.payment_id ?? "—"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="inline-flex whitespace-nowrap rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {payment.purchase_number || "—"}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <p className="max-w-[190px] truncate font-semibold text-slate-800 dark:text-slate-100">
                        {payment.supplier_name || "—"}
                      </p>
                      {payment.supplier_code && (
                        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                          {payment.supplier_code}
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                      {formatDate(payment.payment_date)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-emerald-700 dark:text-emerald-300">
                      {formatAmount(payment.amount)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <PaymentMethodBadge method={payment.payment_method} />
                    </td>

                    <td className="max-w-[150px] truncate px-5 py-4 text-slate-500 dark:text-slate-400">
                      {payment.reference_number || "—"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openPayment(payment)}
                          className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 dark:hover:bg-blue-900/60"
                        >
                          View
                        </button>

                        {rights.canUpdate && (
                          <button
                            type="button"
                            onClick={() => editPayment(payment)}
                            className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
                          >
                            Edit
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}

                {!filteredPayments.length && (
                  <tr>
                    <td colSpan={8} className="px-6 py-16 text-center">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                        ▤
                      </div>
                      <p className="mt-4 font-bold text-slate-800 dark:text-slate-100">
                        {search
                          ? "No matching payments"
                          : "No purchase payments yet"}
                      </p>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        {search
                          ? "Try another payment number, supplier, purchase, or reference."
                          : "Record your first supplier payment to start building your payment history."}
                      </p>

                      {search ? (
                        <button
                          type="button"
                          onClick={() => setSearch("")}
                          className={`${secondaryButton} mt-4`}
                        >
                          Clear Search
                        </button>
                      ) : (
                        rights.canCreate && (
                          <button
                            type="button"
                            onClick={openAddForm}
                            className={`${primaryButton} mt-4`}
                          >
                            + Add First Payment
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-b-3xl border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400 sm:flex-row sm:items-center sm:px-6">
            <span>
              Showing {filteredPayments.length} of {payments.length} payment
              {payments.length === 1 ? "" : "s"}
            </span>
            <span>Amounts displayed in PKR format.</span>
          </div>
        </section>
      )}

      {/* RECEIPT MODAL */}
      {showReceipt && selectedPayment && (
        <Modal onClose={closeReceipt}>
          <ModalHeader
            title="Payment Receipt"
            subtitle={getPaymentIdentifier(selectedPayment)}
            onClose={closeReceipt}
          />

          <div
            id="payment-receipt"
            className="max-h-[72vh] overflow-y-auto bg-white p-5 text-slate-900 sm:p-8"
          >
            <div className="flex flex-col justify-between gap-5 border-b-2 border-slate-900 pb-6 sm:flex-row sm:items-start">
              <div>
                <div className="inline-flex items-center gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-xl font-black text-white">
                    E
                  </span>
                  <h1 className="text-3xl font-black tracking-tight text-slate-900">
                    ERP SYSTEM
                  </h1>
                </div>
                <p className="mt-2 text-sm text-slate-500">
                  Purchase Payment Receipt
                </p>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                  Payment Number
                </p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">
                  {selectedPayment.payment_number || "—"}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Date: {formatDate(selectedPayment.payment_date)}
                </p>
                <div className="mt-2 sm:flex sm:justify-end">
                  <PaymentMethodBadge method={selectedPayment.payment_method} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 py-6 sm:grid-cols-2">
              <ReceiptField
                label="Purchase Number"
                value={selectedPayment.purchase_number}
              />
              <ReceiptField
                label="Supplier"
                value={selectedPayment.supplier_name}
              />
              <ReceiptField
                label="Supplier Code"
                value={selectedPayment.supplier_code}
              />
              <ReceiptField
                label="Payment Method"
                value={getPaymentMethodLabel(selectedPayment.payment_method)}
              />
            </div>

            <div className="w-full overflow-x-auto rounded-xl border border-slate-200 [scrollbar-width:thin]">
              <table className="w-full text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Description
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Amount
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-4 py-4 text-slate-600">Purchase Total</td>
                    <td className="px-4 py-4 text-right font-semibold">
                      {formatAmount(
                        selectedPayment.purchase_total ??
                          selectedPayment.total_amount ??
                          0,
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-4 text-slate-600">Paid Amount</td>
                    <td className="px-4 py-4 text-right font-semibold">
                      {formatAmount(
                        selectedPayment.paid_amount ??
                          selectedPayment.purchase_paid_amount ??
                          0,
                      )}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50">
                    <td className="px-4 py-4 font-bold text-emerald-800">
                      Payment Made
                    </td>
                    <td className="px-4 py-4 text-right font-black text-emerald-700">
                      {formatAmount(selectedPayment.amount || 0)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-4 text-slate-600">
                      Remaining Balance
                    </td>
                    <td className="px-4 py-4 text-right font-semibold text-amber-700">
                      {formatAmount(
                        selectedPayment.balance_amount ??
                          selectedPayment.purchase_balance_amount ??
                          0,
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-6">
              <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                Reference Number
              </p>
              <p className="mt-2 break-words text-sm font-semibold text-slate-800">
                {selectedPayment.reference_number || "—"}
              </p>
            </div>

            <div className="mt-6 border-t border-slate-200 pt-5">
              <p className="font-bold text-slate-900">Notes</p>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                {selectedPayment.notes || "—"}
              </p>
            </div>

            <div className="mt-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-400">
              Generated by ERP System
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:px-6 print:hidden">
            {rights.canUpdate && (
              <button
                type="button"
                onClick={() => editPayment(selectedPayment)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300 dark:hover:bg-amber-900/60"
              >
                Edit Payment
              </button>
            )}

            <button
              type="button"
              onClick={printReceipt}
              className={secondaryButton}
            >
              Print
            </button>

            <button
              type="button"
              onClick={downloadPDF}
              className={primaryButton}
            >
              Download PDF
            </button>

            <button
              type="button"
              onClick={closeReceipt}
              className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
            >
              Close
            </button>
          </div>
        </Modal>
      )}

      {/* LOADING OVERLAY */}
      {popupLoading && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
            <span className="text-sm font-bold text-slate-700 dark:text-slate-200">
              Loading payment...
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/* =========================================================
   DATE FORMATTER
========================================================= */

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
