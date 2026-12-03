
"use client";

import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  CalendarDays,
  Warehouse,
  FileText,
  Package,
  Truck,
  Save,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
} from "lucide-react";

export default function ItemReceiptsPage() {
  const [orders, setOrders] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [purchaseOrderId, setPurchaseOrderId] = useState("");
  const [receiptDate, setReceiptDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [warehouseId, setWarehouseId] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([]);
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
        "/api/purchase-workflow/item-receipts"
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Data load nahi hua");
      }

      setOrders(data.purchaseOrders || []);
      setReceipts(data.receipts || []);
    } catch (error) {
      setMessage(error.message);
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  async function handleOrderChange(value) {
    setPurchaseOrderId(value);
    setMessage("");

    const selectedOrder = orders.find(
      (order) => String(order.purchase_order_id) === value
    );

    if (!selectedOrder) {
      setItems([]);
      return;
    }

    try {
      const response = await fetch(
        `/api/purchase-workflow/item-receipts?purchase_order_id=${value}`
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Items load nahi hue");
      }

      setItems(
        (data.items || []).map((item) => ({
          ...item,
          received_quantity: "",
        }))
      );
    } catch (error) {
      setMessage(error.message);
      setMessageType("error");
    }
  }

  function updateQuantity(index, value) {
    setItems((previous) =>
      previous.map((item, i) =>
        i === index
          ? { ...item, received_quantity: value }
          : item
      )
    );
  }

  async function saveReceipt(event) {
    event.preventDefault();
    setMessage("");

    if (!purchaseOrderId) {
      setMessage("Purchase Order select karein");
      setMessageType("error");
      return;
    }

    const receiptItems = items
      .filter((item) => Number(item.received_quantity) > 0)
      .map((item) => ({
        purchase_order_item_id: item.purchase_order_item_id,
        product_id: item.product_id,
        received_quantity: Number(item.received_quantity),
      }));

    if (receiptItems.length === 0) {
      setMessage("Received quantity enter karein");
      setMessageType("error");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        "/api/purchase-workflow/item-receipts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            purchase_order_id: purchaseOrderId,
            receipt_date: receiptDate,
            warehouse_id: warehouseId || null,
            notes,
            items: receiptItems,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Receipt save nahi hua");
      }

      setMessage("Item Receipt successfully save ho gaya!");
      setMessageType("success");
      setPurchaseOrderId("");
      setWarehouseId("");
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

  const totalReceived = items.reduce(
    (total, item) =>
      total + Number(item.received_quantity || 0),
    0
  );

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
            Item Receipt
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Purchase Order ke received items record karein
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
                Total Receipts
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {receipts.length}
              </h2>
            </div>
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <ClipboardCheck size={25} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Order Items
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
                Receive Now
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {totalReceived}
              </h2>
            </div>
            <div className="rounded-xl bg-green-50 p-3 text-green-600">
              <CheckCircle2 size={25} />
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

      {/* Receipt Form */}
      <form
        onSubmit={saveReceipt}
        className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="rounded-lg bg-blue-100 p-2 text-blue-600">
            <ClipboardCheck size={21} />
          </div>
          <div>
            <h2 className="font-bold text-slate-800">
              Create Item Receipt
            </h2>
            <p className="text-xs text-slate-500">
              Enter receipt information and received quantities
            </p>
          </div>
        </div>

        <div className="p-5 md:p-6">
          {/* Receipt Information */}
          <div className="mb-6">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-slate-800">
              <FileText size={18} className="text-blue-600" />
              Receipt Information
            </h3>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Purchase Order <span className="text-red-500">*</span>
                </label>
                <select
                  value={purchaseOrderId}
                  onChange={(e) => handleOrderChange(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Select Purchase Order</option>
                  {orders.map((order) => (
                    <option
                      key={order.purchase_order_id}
                      value={order.purchase_order_id}
                    >
                      {order.po_number} - {order.supplier_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Receipt Date
                </label>
                <div className="relative">
                  <CalendarDays
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="date"
                    value={receiptDate}
                    onChange={(e) => setReceiptDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-3 pl-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Warehouse ID
                </label>
                <div className="relative">
                  <Warehouse
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="number"
                    value={warehouseId}
                    onChange={(e) => setWarehouseId(e.target.value)}
                    placeholder="Warehouse ID"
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
                    placeholder="Enter receipt notes"
                    className="w-full rounded-lg border border-slate-200 px-3 py-3 pl-10 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Order Items */}
          <div className="border-t border-slate-100 pt-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="flex items-center gap-2 font-semibold text-slate-800">
                  <Package size={18} className="text-blue-600" />
                  Order Items
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Enter the quantity received for each product
                </p>
              </div>
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                {items.length} Items
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full min-w-[800px] text-left">
                <thead className="bg-slate-50">
                  <tr className="text-xs uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-4 font-semibold">Product</th>
                    <th className="px-4 py-4 text-right font-semibold">Order Qty</th>
                    <th className="px-4 py-4 text-right font-semibold">Received Qty</th>
                    <th className="px-4 py-4 text-right font-semibold">Pending Qty</th>
                    <th className="px-4 py-4 text-center font-semibold">Receive Now</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-4 py-12 text-center">
                        <Package
                          size={32}
                          className="mx-auto mb-3 text-slate-300"
                        />
                        <p className="font-medium text-slate-600">
                          No order items
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          Pehle Purchase Order select karein
                        </p>
                      </td>
                    </tr>
                  ) : (
                    items.map((item, index) => (
                      <tr
                        key={item.purchase_order_item_id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-4 py-4 font-medium text-slate-800">
                          {item.product_name}
                        </td>
                        <td className="px-4 py-4 text-right text-sm text-slate-600">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-4 text-right text-sm text-slate-600">
                          {item.already_received}
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-orange-600">
                          {item.pending_quantity}
                        </td>
                        <td className="px-4 py-4 text-center">
                          <input
                            type="number"
                            min="0"
                            max={item.pending_quantity}
                            step="0.01"
                            value={item.received_quantity}
                            onChange={(e) =>
                              updateQuantity(index, e.target.value)
                            }
                            className="w-28 rounded-lg border border-slate-200 px-3 py-2 text-center text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                          />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Save Button */}
          <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Save size={18} />
              {saving ? "Saving..." : "Save Receipt"}
            </button>
          </div>
        </div>
      </form>

      {/* Receipt History */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-200 bg-slate-50 px-5 py-4">
          <div className="rounded-lg bg-purple-100 p-2 text-purple-600">
            <ClipboardList size={21} />
          </div>
          <div>
            <h2 className="font-bold text-slate-800">
              Receipt History
            </h2>
            <p className="text-xs text-slate-500">
              Previously created item receipts
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">
            <thead className="bg-slate-50">
              <tr className="text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-4 font-semibold">Receipt Number</th>
                <th className="px-5 py-4 font-semibold">PO Number</th>
                <th className="px-5 py-4 font-semibold">Receipt Date</th>
                <th className="px-5 py-4 text-center font-semibold">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="4" className="px-5 py-10 text-center text-slate-500">
                    Loading receipts...
                  </td>
                </tr>
              ) : receipts.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-5 py-12 text-center">
                    <ClipboardList
                      size={32}
                      className="mx-auto mb-3 text-slate-300"
                    />
                    <p className="font-medium text-slate-600">
                      No receipts found
                    </p>
                  </td>
                </tr>
              ) : (
                receipts.map((receipt) => (
                  <tr
                    key={receipt.receipt_id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 font-semibold text-blue-700">
                      {receipt.receipt_number}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-700">
                      {receipt.po_number}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">
                      {String(receipt.receipt_date).slice(0, 10)}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
                        {receipt.status}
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
