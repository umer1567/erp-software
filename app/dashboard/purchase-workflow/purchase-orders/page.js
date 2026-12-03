
"use client";

import { useEffect, useState } from "react";
import {
  ShoppingCart,
  CalendarDays,
  Truck,
  Package,
  Plus,
  Trash2,
  FileText,
  Save,
  ClipboardList,
  Calculator,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

export default function PurchaseOrderPage() {
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [supplierId, setSupplierId] = useState("");
  const [orderDate, setOrderDate] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([
    { product_id: "", description: "", quantity: 1, rate: 0 }
  ]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  useEffect(() => {
    async function loadData() {
      try {
        const response = await fetch(
          "/api/purchase-workflow/purchase-orders"
        );
        const data = await response.json();

        if (data.success) {
          setSuppliers(data.suppliers || []);
          setProducts(data.products || []);
        } else {
          setMessage(data.message || "Data load nahi hua");
          setMessageType("error");
        }
      } catch {
        setMessage("Server se connection nahi ho saka");
        setMessageType("error");
      }
    }

    loadData();
  }, []);

  function updateItem(index, field, value) {
    setItems((old) =>
      old.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addItem() {
    setItems([
      ...items,
      { product_id: "", description: "", quantity: 1, rate: 0 }
    ]);
  }

  function removeItem(index) {
    setItems(items.filter((_, i) => i !== index));
  }

  const subtotal = items.reduce(
    (sum, item) =>
      sum + Number(item.quantity || 0) * Number(item.rate || 0),
    0
  );

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-100";

  const labelClass =
    "mb-2 block text-sm font-semibold text-slate-700";

  async function savePurchaseOrder() {
    if (!supplierId) {
      setMessage("Supplier select karein");
      setMessageType("error");
      return;
    }

    if (items.some((item) =>
      !item.product_id || Number(item.quantity) <= 0
    )) {
      setMessage("Har item ka product aur quantity select karein");
      setMessageType("error");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        "/api/purchase-workflow/purchase-orders",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplier_id: supplierId,
            order_date: orderDate,
            expected_date: expectedDate,
            notes,
            items
          })
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Purchase Order save nahi hua");
      }

      setMessage("Purchase Order successfully save ho gaya!");
      setMessageType("success");
      setSupplierId("");
      setOrderDate("");
      setExpectedDate("");
      setNotes("");
      setItems([
        { product_id: "", description: "", quantity: 1, rate: 0 }
      ]);
    } catch (error) {
      setMessage(error.message);
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-7">

      {/* PAGE HEADER */}
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-200">
            <ShoppingCart size={27} />
          </div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">
              Purchase Order
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create and manage your purchase orders
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700">
          <ClipboardList size={18} />
          New Purchase Order
        </div>
      </div>

      {/* MAIN FORM */}
      <div className="space-y-6">

        {/* ORDER INFORMATION */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

          <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
              <FileText size={21} />
            </div>
            <div>
              <h2 className="font-bold text-slate-800">
                Order Information
              </h2>
              <p className="text-xs text-slate-500">
                Enter supplier and order details
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2 lg:grid-cols-3">

            <div>
              <label className={labelClass}>
                Supplier <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Truck className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className={`${inputClass} pl-10`}
                >
                  <option value="">Select Supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.supplier_id} value={supplier.supplier_id}>
                      {supplier.supplier_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Order Date</label>
              <div className="relative">
                <CalendarDays className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <input
                  type="date"
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>

            <div>
              <label className={labelClass}>Expected Delivery Date</label>
              <div className="relative">
                <CalendarDays className="absolute left-3 top-3.5 text-slate-400" size={18} />
                <input
                  type="date"
                  value={expectedDate}
                  onChange={(e) => setExpectedDate(e.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>

          </div>
        </section>

        {/* ORDER ITEMS */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                <Package size={21} />
              </div>
              <div>
                <h2 className="font-bold text-slate-800">Order Items</h2>
                <p className="text-xs text-slate-500">
                  Add products and their quantities
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={addItem}
              className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700"
            >
              <Plus size={17} />
              Add Item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left">
              <thead>
                <tr className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-4">#</th>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-5 py-4">Quantity</th>
                  <th className="px-5 py-4">Rate</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4 text-center">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {items.map((item, index) => (
                  <tr key={index} className="transition hover:bg-slate-50/70">

                    <td className="px-5 py-4 text-sm font-semibold text-slate-500">
                      {String(index + 1).padStart(2, "0")}
                    </td>

                    <td className="px-5 py-4">
                      <select
                        value={item.product_id}
                        onChange={(e) => {
                          const product = products.find(
                            (p) => String(p.product_id) === e.target.value
                          );
                          updateItem(index, "product_id", e.target.value);
                          updateItem(index, "description", product?.product_name || "");
                          updateItem(index, "rate", product?.cost_price || 0);
                        }}
                        className={inputClass}
                      >
                        <option value="">Select Product</option>
                        {products.map((product) => (
                          <option key={product.product_id} value={product.product_id}>
                            {product.product_name} ({product.sku})
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-5 py-4">
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, "quantity", e.target.value)}
                        className={inputClass}
                        placeholder="Quantity"
                      />
                    </td>

                    <td className="px-5 py-4">
                      <input
                        type="number"
                        min="0"
                        value={item.rate}
                        onChange={(e) => updateItem(index, "rate", e.target.value)}
                        className={inputClass}
                        placeholder="Rate"
                      />
                    </td>

                    <td className="px-5 py-4">
                      <span className="font-bold text-slate-800">
                        {(Number(item.quantity) * Number(item.rate)).toFixed(2)}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        disabled={items.length === 1}
                        className="rounded-lg p-2.5 text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                        title="Remove item"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 p-6">
            <div className="w-full max-w-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-600">
                  Total Items
                </span>
                <span className="font-bold text-slate-800">
                  {items.length}
                </span>
              </div>
              <div className="my-3 border-t border-slate-200" />
              <div className="flex items-center justify-between">
                <span className="text-base font-bold text-slate-700">
                  Subtotal
                </span>
                <span className="text-xl font-extrabold text-blue-700">
                  {subtotal.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* NOTES */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
              <FileText size={21} />
            </div>
            <div>
              <h2 className="font-bold text-slate-800">Additional Notes</h2>
              <p className="text-xs text-slate-500">
                Add any special instructions
              </p>
            </div>
          </div>

          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={`${inputClass} resize-y`}
            rows={4}
            placeholder="Enter purchase order notes..."
          />
        </section>

        {/* MESSAGE */}
        {message && (
          <div className={`flex items-center gap-3 rounded-xl border p-4 text-sm font-medium ${
            messageType === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}>
            {messageType === "success"
              ? <CheckCircle2 size={20} />
              : <AlertCircle size={20} />
            }
            {message}
          </div>
        )}

        {/* FOOTER ACTIONS */}
        <div className="flex flex-col-reverse items-stretch justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">

          <p className="text-xs text-slate-500">
            <Calculator size={15} className="mr-1 inline" />
            Please review all order details before saving.
          </p>

          <button
            type="button"
            onClick={savePurchaseOrder}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-7 py-3.5 font-bold text-white shadow-lg shadow-blue-100 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save size={19} />
            {loading ? "Saving..." : "Save Purchase Order"}
          </button>

        </div>

      </div>
    </div>
  );
}
