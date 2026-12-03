
"use client";

import { useEffect, useState } from "react";
import {
  FileText,
  CalendarDays,
  Receipt,
  Package,
  Truck,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Calculator,
  CreditCard,
} from "lucide-react";

export default function PurchaseInvoicesPage() {
  const [receipts, setReceipts] = useState([]);
  const [receiptId, setReceiptId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const response = await fetch(
        "/api/purchase-workflow/purchase-invoices"
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Data load nahi hua");
      }

      setReceipts(data.receipts || []);
      setInvoices(data.invoices || []);
    } catch (error) {
      setMessage(error.message);
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  async function handleReceiptChange(value) {
    setReceiptId(value);
    setItems([]);
    setMessage("");

    if (!value) return;

    try {
      const response = await fetch(
        `/api/purchase-workflow/purchase-invoices?receipt_id=${value}`
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Receipt items load nahi hue");
      }

      setItems(
        (data.items || []).map((item) => ({
          ...item,
          rate: item.rate ?? 0,
        }))
      );
    } catch (error) {
      setMessage(error.message);
      setMessageType("error");
    }
  }

  function updateRate(index, value) {
    setItems((previous) =>
      previous.map((item, i) =>
        i === index ? { ...item, rate: value } : item
      )
    );
  }

  const subtotal = items.reduce(
    (sum, item) =>
      sum + Number(item.quantity) * Number(item.rate || 0),
    0
  );

  async function saveInvoice(event) {
    event.preventDefault();
    setMessage("");

    if (!receiptId || items.length === 0) {
      setMessage("Receipt select karein");
      setMessageType("error");
      return;
    }

    if (items.some((item) => Number(item.rate) < 0)) {
      setMessage("Rate negative nahi ho sakta");
      setMessageType("error");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        "/api/purchase-workflow/purchase-invoices",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            receipt_id: receiptId,
            invoice_number: invoiceNumber,
            supplier_invoice_number: supplierInvoiceNumber,
            invoice_date: invoiceDate,
            due_date: dueDate,
            notes,
            items: items.map((item) => ({
              receipt_line_id: item.receipt_line_id,
              product_id: item.product_id,
              quantity: item.quantity,
              rate: Number(item.rate),
            })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Invoice save nahi hua");
      }

      setMessage("Purchase Invoice successfully save ho gaya!");
      setMessageType("success");
      setReceiptId("");
      setInvoiceNumber("");
      setSupplierInvoiceNumber("");
      setDueDate("");
      setNotes("");
      setItems([]);
      await loadData();
    } catch (error) {
      setMessage(error.message);
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-7">

      {/* Page Header */}
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-600">
            <Truck size={17} />
            Purchases / Purchase Workflow
          </div>

          <h1 className="text-2xl font-bold text-slate-800 md:text-3xl">
            Purchase Invoice
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Item Receipt ke against supplier invoice banayein
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw
            size={16}
            className={loading ? "animate-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Total Invoices
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {invoices.length}
              </h2>
            </div>
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Receipt size={25} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Receipt Items
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {items.length}
              </h2>
            </div>
            <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
              <Package size={25} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Current Subtotal
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {subtotal.toFixed(2)}
              </h2>
            </div>
            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <Calculator size={25} />
            </div>
          </div>
        </div>
      </div>

      {/* Message */}
      {message && (
        <div
          className={`mb-5 flex items-center gap-2 rounded-lg border p-4 text-sm ${
            messageType === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {messageType === "success" ? (
            <CheckCircle2 size={19} />
          ) : (
            <AlertCircle size={19} />
          )}
          {message}
        </div>
      )}

      {/* Invoice Form */}
      <form
        onSubmit={saveInvoice}
        className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="rounded-lg bg-blue-100 p-2 text-blue-600">
            <FileText size={21} />
          </div>
          <div>
            <h2 className="font-bold text-slate-800">
              Create Purchase Invoice
            </h2>
            <p className="text-xs text-slate-500">
              Enter supplier invoice details
            </p>
          </div>
        </div>

        <div className="p-5 md:p-6">

          {/* Invoice Information */}
          <div className="mb-6">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-800">
              <ClipboardList size={18} className="text-blue-600" />
              Invoice Information
            </h3>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Item Receipt <span className="text-red-500">*</span>
                </label>
                <select
                  value={receiptId}
                  onChange={(e) => handleReceiptChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Select Receipt</option>
                  {receipts.map((receipt) => (
                    <option
                      key={receipt.receipt_id}
                      value={receipt.receipt_id}
                    >
                      {receipt.receipt_number} - {receipt.po_number}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Invoice Number
                </label>
                <div className="relative">
                  <Receipt
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder="Invoice Number"
                    className="w-full rounded-lg border border-slate-200 px-3 py-3 pl-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Supplier Invoice Number
                </label>
                <input
                  value={supplierInvoiceNumber}
                  onChange={(e) =>
                    setSupplierInvoiceNumber(e.target.value)
                  }
                  placeholder="Supplier Invoice Number"
                  className="w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Invoice Date
                </label>
                <div className="relative">
                  <CalendarDays
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-3 pl-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Due Date
                </label>
                <div className="relative">
                  <CalendarDays
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-3 pl-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Notes
                </label>
                <div className="relative">
                  <FileText
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter invoice notes"
                    className="w-full rounded-lg border border-slate-200 px-3 py-3 pl-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Receipt Items */}
          <div className="border-t border-slate-100 pt-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 font-semibold text-slate-800">
                  <Package size={18} className="text-blue-600" />
                  Receipt Items
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Enter rate for each received product
                </p>
              </div>

              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                {items.length} Items
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[750px] text-left">
                <thead className="bg-slate-50">
                  <tr className="text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-4 font-semibold">Product</th>
                    <th className="px-4 py-4 text-right font-semibold">Quantity</th>
                    <th className="px-4 py-4 text-center font-semibold">Rate</th>
                    <th className="px-4 py-4 text-right font-semibold">Amount</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="px-4 py-12 text-center">
                        <Package
                          size={32}
                          className="mx-auto mb-3 text-slate-300"
                        />
                        <p className="font-medium text-slate-600">
                          No receipt items
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          Pehle Item Receipt select karein
                        </p>
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => (
                      <tr
                        key={item.receipt_line_id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-4 py-4 font-medium text-slate-800">
                          {item.product_name}
                        </td>

                        <td className="px-4 py-4 text-right text-sm text-slate-600">
                          {item.quantity}
                        </td>

                        <td className="px-4 py-4 text-center">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.rate}
                            onChange={(e) =>
                              updateRate(index, e.target.value)
                            }
                            className="w-28 rounded-lg border border-slate-200 px-3 py-2 text-center text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />
                        </td>

                        <td className="px-4 py-4 text-right font-semibold text-slate-700">
                          {(
                            Number(item.quantity) *
                            Number(item.rate || 0)
                          ).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Invoice Total */}
          <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
            <div className="w-full rounded-xl bg-slate-50 p-5 md:max-w-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">
                  Subtotal
                </span>
                <span className="text-2xl font-bold text-slate-800">
                  {subtotal.toFixed(2)}
                </span>
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save size={18} />
              {saving ? "Creating..." : "Create Invoice"}
            </button>
          </div>
        </div>
      </form>

      {/* Invoice History */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="rounded-lg bg-purple-100 p-2 text-purple-600">
            <CreditCard size={21} />
          </div>
          <div>
            <h2 className="font-bold text-slate-800">
              Invoice History
            </h2>
            <p className="text-xs text-slate-500">
              Previously created purchase invoices
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left">
            <thead className="bg-slate-50">
              <tr className="text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-4 font-semibold">Invoice Number</th>
                <th className="px-5 py-4 font-semibold">Supplier</th>
                <th className="px-5 py-4 font-semibold">Invoice Date</th>
                <th className="px-5 py-4 text-right font-semibold">Total Amount</th>
                <th className="px-5 py-4 text-center font-semibold">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-5 py-10 text-center text-slate-500">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan="5" className="px-5 py-12 text-center">
                    <FileText
                      size={32}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-medium text-slate-600">
                      No invoices found
                    </p>
                  </td>
                </tr>
              ) : (
                invoices.map((invoice) => (
                  <tr
                    key={invoice.purchase_invoice_id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 font-semibold text-blue-700">
                      {invoice.invoice_number}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-700">
                      {invoice.supplier_name}
                    </td>

                    <td className="px-5 py-4 text-sm text-slate-600">
                      {String(invoice.invoice_date).slice(0, 10)}
                    </td>

                    <td className="px-5 py-4 text-right font-semibold text-slate-800">
                      {invoice.total_amount}
                    </td>

                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        {invoice.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
