"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Wallet,
  ArrowLeft,
  Eye,
  Printer,
  Pencil,
} from "lucide-react";
import PaymentVoucherPreview from "./PaymentVoucherPreview";
import VoucherSavedPopup from "./VoucherSavedPopup";

function getToday() {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

  return localDate.toISOString().slice(0, 10);
}

// Server date (UTC, e.g. 2026-12-11T19:00:00.000Z) -> local yyyy-mm-dd
function toInputDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return getToday();

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);

  return localDate.toISOString().slice(0, 10);
}

function getEmptyForm() {
  return {
    cashAccountId: "",
    counterpartAccountId: "",
    date: getToday(),
    customerId: "",
    amount: "",
    referenceNumber: "",
    description: "",
    paidTo: "",
    supplierId: "",
  };
}

function formatAmount(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("en-GB");
}

export default function AccountVoucherPage({ type }) {
  const isPayment = type === "PAYMENT";

  const title = isPayment ? "Make Payment" : "Make Receipt";
  const subtitle = isPayment
    ? "Record payments from your Cash or Bank accounts."
    : "Record money received into your Cash or Bank accounts.";

  const endpoint = isPayment ? "/api/make-payment" : "/api/make-receipt";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [canCreate, setCanCreate] = useState(false);
  const [canUpdate, setCanUpdate] = useState(false);

  const [cashAccounts, setCashAccounts] = useState([]);
  const [counterpartAccounts, setCounterpartAccounts] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [showForm, setShowForm] = useState(false);

  const [form, setForm] = useState(getEmptyForm);
  const [viewVoucher, setViewVoucher] = useState(null);
  const [savedVoucher, setSavedVoucher] = useState(null);

  // null = creating a new voucher, object = editing that voucher
  const [editingVoucher, setEditingVoucher] = useState(null);
  const isEditing = editingVoucher !== null;

  // --------------------------------------------------
  // LOAD DATA
  // --------------------------------------------------

  const loadData = useCallback(async () => {
    try {
      const result = await fetch(endpoint, {
        method: "GET",
        cache: "no-store",
        credentials: "same-origin",
      });

      const data = await result.json();

      if (!result.ok || !data.success) {
        throw new Error(data.message || "Unable to load vouchers.");
      }

      setCashAccounts(data.cashAccounts || []);
      setCounterpartAccounts(data.counterpartAccounts || []);
      setVouchers(data.vouchers || []);
      setCustomers(data.customers || []);
      setSuppliers(data.suppliers || []);
      setCanCreate(data.permissions?.canCreate === true);
      setCanUpdate(data.permissions?.canUpdate === true);

      setError("");

      return true;
    } catch (err) {
      setError(err.message || "Unable to load page data.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      try {
        const result = await fetch(endpoint, {
          method: "GET",
          cache: "no-store",
          credentials: "same-origin",
        });

        const data = await result.json();

        if (!result.ok || !data.success) {
          throw new Error(data.message || "Unable to load vouchers.");
        }

        if (!cancelled) {
          setCashAccounts(data.cashAccounts || []);
          setCounterpartAccounts(data.counterpartAccounts || []);
          setVouchers(data.vouchers || []);
          setCustomers(data.customers || []);
          setSuppliers(data.suppliers || []);
          setCanCreate(data.permissions?.canCreate === true);
          setCanUpdate(data.permissions?.canUpdate === true);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load page data.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  // --------------------------------------------------
  // FORM HANDLING
  // --------------------------------------------------

  function updateField(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  function selectPaidTo(event) {
    const paidTo = event.target.value;
    const [kind, id] = paidTo.split(":");
    const byCode = (code) =>
      counterpartAccounts.find((a) => a.account_code === code)?.account_id;

    let accountId = kind === "A" ? id : "";
    if (kind === "C") {
      const customer = customers.find((c) => String(c.customer_id) === id);
      accountId = customer?.receivable_account_id || byCode("1200");
    }
    if (kind === "S") accountId = byCode("2100");

    setForm((previous) => ({
      ...previous,
      paidTo,
      customerId: kind === "C" ? id : "",
      supplierId: kind === "S" ? id : "",
      counterpartAccountId: String(accountId || ""),
    }));
  }

  function openCreateForm() {
    setError("");
    setMessage("");
    setEditingVoucher(null);
    setForm(getEmptyForm());
    setShowForm(true);
  }

  function openEditForm(voucher) {
    setError("");
    setMessage("");
    setEditingVoucher(voucher);

    // Payment: debit = Paid To, credit = Cash/Bank.
    // Receipt: debit = Cash/Bank, credit = Received From.
    const counterpartId = String(
      (isPayment ? voucher.debit_account_id : voucher.credit_account_id) || "",
    );
    const cashId = String(
      (isPayment ? voucher.credit_account_id : voucher.debit_account_id) || "",
    );

    let paidTo = counterpartId ? `A:${counterpartId}` : "";
    let customerId = "";
    let supplierId = "";

    if (voucher.party_type === "CUSTOMER" && voucher.party_id) {
      paidTo = `C:${voucher.party_id}`;
      customerId = String(voucher.party_id);
    } else if (voucher.party_type === "SUPPLIER" && voucher.party_id) {
      paidTo = `S:${voucher.party_id}`;
      supplierId = String(voucher.party_id);
    }

    setForm({
      cashAccountId: cashId,
      counterpartAccountId: counterpartId,
      date: toInputDate(voucher.journal_date),
      customerId,
      supplierId,
      paidTo,
      amount: String(Number(voucher.amount || 0)),
      referenceNumber: voucher.reference_number || "",
      description: voucher.edit_description ?? voucher.description ?? "",
    });

    setShowForm(true);
  }

  function backToHistory() {
    setShowForm(false);
    setEditingVoucher(null);
    setError("");
  }

  // --------------------------------------------------
  // CREATE / UPDATE
  // --------------------------------------------------

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (isEditing && !canUpdate) {
      setError("You do not have permission to edit this voucher.");
      return;
    }

    if (!isEditing && !canCreate) {
      setError("You do not have permission to create this voucher.");
      return;
    }

    if (!form.cashAccountId || !form.counterpartAccountId) {
      setError("Please select both accounts.");
      return;
    }

    const amount = Number(form.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter a valid amount greater than zero.");
      return;
    }

    if (!form.description.trim()) {
      setError("Description is required.");
      return;
    }

    if (String(form.cashAccountId) === String(form.counterpartAccountId)) {
      setError("Please select two different accounts.");
      return;
    }

    setSaving(true);

    try {
      const payload = { ...form, amount };

      if (isEditing) {
        payload.journalId = editingVoucher.journal_id;
      }

      const result = await fetch(endpoint, {
        method: isEditing ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify(payload),
      });

      const data = await result.json();

      if (!result.ok || !data.success) {
        throw new Error(
          data.message ||
            `Unable to ${isEditing ? "update" : "create"} ${title}.`,
        );
      }

      const voucherNumber = data.voucher?.journal_number;

      if (!isEditing) {
  const [kind, id] = form.paidTo.split(":");
  const customer =
    kind === "C" && customers.find((c) => String(c.customer_id) === id);
  const supplier =
    kind === "S" && suppliers.find((s) => String(s.supplier_id) === id);
  const partyName = customer?.customer_name || supplier?.supplier_name || "";
  const otherAccount = selectedCounterpartAccount?.account_name;
  const cashAccount = selectedCashAccount?.account_name;

  setSavedVoucher({
    journal_number: voucherNumber,
    journal_date: form.date,
    amount,
    status: "POSTED",
    description: form.description,
    reference_number: form.referenceNumber,
    customer_name: partyName,
    party_label: partyName || otherAccount,
    debit_account: isPayment ? otherAccount : cashAccount,
    credit_account: isPayment ? cashAccount : otherAccount,
  });
}

      setMessage(
        `${title} voucher ${voucherNumber || ""} ${
          isEditing ? "updated" : "created"
        } successfully.`,
      );

      setForm(getEmptyForm());
      setEditingVoucher(null);
      setShowForm(false);

      await loadData();
    } catch (err) {
      setError(
        err.message || `Unable to ${isEditing ? "update" : "create"} ${title}.`,
      );
    } finally {
      setSaving(false);
    }
  }

  // --------------------------------------------------
  // FILTER HISTORY
  // --------------------------------------------------

  const filteredVouchers = vouchers.filter((voucher) => {
    const query = search.toLowerCase();

    return (
      String(voucher.journal_number || "")
        .toLowerCase()
        .includes(query) ||
      String(voucher.description || "")
        .toLowerCase()
        .includes(query) ||
      String(voucher.debit_account || "")
        .toLowerCase()
        .includes(query) ||
      String(voucher.credit_account || "")
        .toLowerCase()
        .includes(query)
    );
  });

  // --------------------------------------------------
  // SELECTED ACCOUNTS
  // --------------------------------------------------

  const selectedCashAccount = cashAccounts.find(
    (account) => String(account.account_id) === String(form.cashAccountId),
  );

  const selectedCounterpartAccount = counterpartAccounts.find(
    (account) =>
      String(account.account_id) === String(form.counterpartAccountId),
  );

  const kindLabel = isPayment ? "Payment" : "Receipt";
  const canOpenForm = isEditing ? canUpdate : canCreate;
  const showActions = true;

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-4 sm:p-6 lg:p-8">
      {/* HEADER */}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div
            className={`rounded-xl p-3 ${
              isPayment
                ? "bg-rose-100 text-rose-700"
                : "bg-emerald-100 text-emerald-700"
            }`}
          >
            {isPayment ? (
              <ArrowUpRight size={25} />
            ) : (
              <ArrowDownLeft size={25} />
            )}
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {showForm
                ? isEditing
                  ? `Edit ${kindLabel} ${editingVoucher.journal_number}`
                  : `Create ${kindLabel}`
                : title}
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              {showForm
                ? isEditing
                  ? `Change the details of this ${kindLabel.toLowerCase()} voucher. The voucher number stays the same.`
                  : `Enter the details for your new ${kindLabel.toLowerCase()} voucher.`
                : subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showForm ? (
            <button
              type="button"
              onClick={backToHistory}
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-50"
            >
              <ArrowLeft size={16} />
              Back to History
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError("");
                  loadData();
                }}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />
                Refresh
              </button>

              {canCreate && (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition ${
                    isPayment
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  <Plus size={17} />
                  Create
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* ALERTS */}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {message && !showForm && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={18} />
          {message}
        </div>
      )}

      {/* VIEW-ONLY MESSAGE */}

      {!canCreate && !loading && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          You have view access only. Contact your administrator to enable Create
          permission.
        </div>
      )}

      {/* ==================================================
          CREATE / EDIT FORM
      ================================================== */}

      {showForm && canOpenForm && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
            <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
              {isEditing ? <Pencil size={19} /> : <Plus size={19} />}
            </div>

            <div>
              <h2 className="font-semibold text-slate-900">
                {isEditing
                  ? `Edit ${kindLabel} Voucher ${editingVoucher.journal_number}`
                  : `New ${kindLabel} Voucher`}
              </h2>

              <p className="text-xs text-slate-500">
                {isEditing
                  ? "Saving will update the entry and the account balances."
                  : "Complete the details below to post your voucher."}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {/* CASH / BANK ACCOUNT */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {isPayment
                    ? "Payment From (Cash / Bank)"
                    : "Deposit To (Cash / Bank)"}
                  <span className="text-rose-500"> *</span>
                </label>

                <select
                  name="cashAccountId"
                  value={form.cashAccountId}
                  onChange={updateField}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Select Cash / Bank Account</option>

                  {cashAccounts.map((account) => (
                    <option key={account.account_id} value={account.account_id}>
                      {account.account_code} - {account.account_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* COUNTERPART ACCOUNT */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {isPayment ? "Paid To" : "Received From / Income Account"}
                  <span className="text-rose-500"> *</span>
                </label>

                <select
                  name="paidTo"
                  value={form.paidTo}
                  onChange={selectPaidTo}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Select</option>

                  <optgroup label="Customers">
                    {customers.map((c) => (
                      <option key={c.customer_id} value={`C:${c.customer_id}`}>
                        {c.customer_code} - {c.customer_name}
                      </option>
                    ))}
                  </optgroup>

                  <optgroup label="Suppliers / Vendors">
                    {suppliers.map((s) => (
                      <option key={s.supplier_id} value={`S:${s.supplier_id}`}>
                        {s.supplier_code} - {s.supplier_name}
                      </option>
                    ))}
                  </optgroup>

                  <optgroup label="Accounts">
                    {counterpartAccounts.map((account) => (
                      <option
                        key={account.account_id}
                        value={`A:${account.account_id}`}
                      >
                        {account.account_code} - {account.account_name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* DATE */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Voucher Date <span className="text-rose-500">*</span>
                </label>

                <div className="relative">
                  <CalendarDays
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="date"
                    name="date"
                    value={form.date}
                    onChange={updateField}
                    required
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {/* AMOUNT */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Amount <span className="text-rose-500">*</span>
                </label>

                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                    PKR
                  </span>

                  <input
                    type="number"
                    name="amount"
                    value={form.amount}
                    onChange={updateField}
                    min="1"
                    step="1"
                    required
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-14 pr-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {/* REFERENCE NUMBER */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Reference Number
                </label>

                <input
                  type="text"
                  name="referenceNumber"
                  value={form.referenceNumber}
                  onChange={updateField}
                  maxLength={100}
                  placeholder="Cheque / transaction / reference number"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* DESCRIPTION */}

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Description <span className="text-rose-500">*</span>
                </label>

                <input
                  type="text"
                  name="description"
                  value={form.description}
                  onChange={updateField}
                  maxLength={1000}
                  required
                  placeholder={`Enter ${title.toLowerCase()} description`}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* ACCOUNTING PREVIEW */}

            {form.cashAccountId && form.counterpartAccountId && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-blue-900">
                  <FileText size={17} />
                  Accounting Preview
                </div>

                <div className="grid gap-3 text-sm md:grid-cols-2">
                  <div className="rounded-lg bg-white p-3">
                    <p className="text-xs text-slate-500">Debit</p>

                    <p className="mt-1 font-semibold text-slate-800">
                      {isPayment
                        ? selectedCounterpartAccount?.account_name
                        : selectedCashAccount?.account_name}
                    </p>

                    <p className="mt-1 font-bold text-emerald-700">
                      PKR {formatAmount(form.amount)}
                    </p>
                  </div>

                  <div className="rounded-lg bg-white p-3">
                    <p className="text-xs text-slate-500">Credit</p>

                    <p className="mt-1 font-semibold text-slate-800">
                      {isPayment
                        ? selectedCashAccount?.account_name
                        : selectedCounterpartAccount?.account_name}
                    </p>

                    <p className="mt-1 font-bold text-blue-700">
                      PKR {formatAmount(form.amount)}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* FORM BUTTONS */}

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={backToHistory}
                disabled={saving}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || loading}
                className={`inline-flex items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isPayment
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {saving ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={17} />
                    {isEditing ? "Update" : "Create"} {kindLabel}
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* ==================================================
          HISTORY
      ================================================== */}

      {!showForm && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-slate-900">
                {kindLabel} History
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Recently posted vouchers
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search vouchers..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* LOADING */}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <Loader2 size={19} className="animate-spin" />
              Loading vouchers...
            </div>
          ) : filteredVouchers.length === 0 ? (
            /* EMPTY HISTORY */

            <div className="flex flex-col items-center justify-center px-5 py-16 text-center">
              <div className="rounded-full bg-slate-100 p-4 text-slate-400">
                <Wallet size={28} />
              </div>

              <p className="mt-3 font-semibold text-slate-700">
                No vouchers found
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Your {title.toLowerCase()} history will appear here.
              </p>

              {canCreate && (
                <button
                  type="button"
                  onClick={openCreateForm}
                  className={`mt-4 inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white ${
                    isPayment
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  <Plus size={17} />
                  Create First Voucher
                </button>
              )}
            </div>
          ) : (
            /* HISTORY TABLE */
            /* HISTORY TABLE */
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Actions</th>
                    <th className="px-5 py-3 font-semibold">Voucher No.</th>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 font-semibold">Debit Account</th>
                    <th className="px-5 py-3 font-semibold">Credit Account</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Amount (PKR)
                    </th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredVouchers.map((voucher) => (
                    <tr
                      key={voucher.journal_id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="whitespace-nowrap px-5 py-4">
                        <button
                          type="button"
                          onClick={() => setViewVoucher(voucher)}
                          title="View"
                          className="rounded-md p-1.5 text-blue-700 hover:bg-blue-50"
                        >
                          <Eye size={17} />
                        </button>
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => openEditForm(voucher)}
                            title="Edit"
                            className="rounded-md p-1.5 text-amber-600 hover:bg-amber-50"
                          >
                            <Pencil size={17} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setViewVoucher(voucher)}
                          title="Print"
                          className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Printer size={17} />
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-blue-700">
                        {voucher.journal_number}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                        {formatDate(voucher.journal_date)}
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        {voucher.debit_account || "-"}
                      </td>
                      <td className="px-5 py-4 text-slate-700">
                        {voucher.credit_account || "-"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-900">
                        {formatAmount(voucher.amount)}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                          {voucher.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* HISTORY FOOTER */}

          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Showing {filteredVouchers.length} of {vouchers.length} vouchers
          </div>
        </section>
      )}

      {savedVoucher && (
  <VoucherSavedPopup
    voucher={savedVoucher}
    isPayment={isPayment}
    onPrint={() => setViewVoucher(savedVoucher)}
    onClose={() => setSavedVoucher(null)}
    onCreateAnother={() => {
      setSavedVoucher(null);
      openCreateForm();
    }}
  />
)}

      {viewVoucher && (
        <PaymentVoucherPreview
          voucher={viewVoucher}
          isReceipt={!isPayment}
          onClose={() => setViewVoucher(null)}
        />
      )}
    </div>
  );
}
