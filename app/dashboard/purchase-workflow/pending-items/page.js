
"use client";

import { useEffect, useState } from "react";
import {
  ClipboardList,
  Search,
  RefreshCw,
  Package,
  AlertCircle,
  CheckCircle2,
  Truck,
} from "lucide-react";

export default function PendingItemsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  async function loadPendingItems() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/purchase-workflow/pending-items");
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Data load nahi hua");
      }

      setItems(data.pendingItems || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPendingItems();
  }, []);

  const filteredItems = items.filter((item) =>
    [
      item.po_number,
      item.supplier_name,
      item.product_name,
    ].some((value) =>
      String(value || "").toLowerCase().includes(search.toLowerCase())
    )
  );

  const totalPending = items.reduce(
    (total, item) => total + Number(item.pending_quantity || 0),
    0
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-7">
      {/* Header */}
      <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-blue-600">
            <Truck size={17} />
            Purchases / Purchase Workflow
          </div>

          <h1 className="text-2xl font-bold text-slate-800 md:text-3xl">
            Pending Items
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Purchase orders ke remaining items yahan dekhein
          </p>
        </div>

        <button
          type="button"
          onClick={loadPendingItems}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Pending Order Lines
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {items.length}
              </h2>
            </div>
            <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
              <ClipboardList size={25} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Total Pending Quantity
              </p>
              <h2 className="mt-2 text-3xl font-bold text-slate-800">
                {totalPending}
              </h2>
            </div>
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Package size={25} />
            </div>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 md:flex-row md:items-center">
          <div>
            <h2 className="font-bold text-slate-800">Pending Items List</h2>
            <p className="mt-1 text-sm text-slate-500">
              Purchase orders ki remaining quantities
            </p>
          </div>

          <div className="relative w-full md:max-w-xs">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search PO, supplier, product..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {error && (
          <div className="m-5 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left">
            <thead className="bg-slate-50">
              <tr className="text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-4 font-semibold">PO Number</th>
                <th className="px-5 py-4 font-semibold">Supplier</th>
                <th className="px-5 py-4 font-semibold">Product</th>
                <th className="px-5 py-4 text-right font-semibold">Order Qty</th>
                <th className="px-5 py-4 text-right font-semibold">Received Qty</th>
                <th className="px-5 py-4 text-right font-semibold">Pending Qty</th>
                <th className="px-5 py-4 text-center font-semibold">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-5 py-12 text-center text-slate-500">
                    Loading pending items...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="7" className="px-5 py-10 text-center text-slate-400">
                    Data display nahi ho saka.
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-5 py-12 text-center">
                    <CheckCircle2 className="mx-auto mb-3 text-green-500" size={32} />
                    <p className="font-semibold text-slate-700">
                      {search ? "No matching items found" : "No pending items found"}
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      {search
                        ? "Search ko change karke dobara try karein."
                        : "All purchase order items received hain."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => (
                  <tr
                    key={item.purchase_order_item_id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="px-5 py-4 font-semibold text-blue-700">
                      {item.po_number}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-700">
                      {item.supplier_name}
                    </td>
                    <td className="px-5 py-4 text-sm font-medium text-slate-800">
                      {item.product_name}
                    </td>
                    <td className="px-5 py-4 text-right text-sm text-slate-600">
                      {item.quantity}
                    </td>
                    <td className="px-5 py-4 text-right text-sm text-slate-600">
                      {item.received_quantity}
                    </td>
                    <td className="px-5 py-4 text-right font-bold text-orange-600">
                      {item.pending_quantity}
                    </td>
                    <td className="px-5 py-4 text-center">
                      <span className="inline-flex rounded-full bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-700">
                        Pending
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && !error && filteredItems.length > 0 && (
          <div className="border-t border-slate-200 px-5 py-3 text-sm text-slate-500">
            Showing {filteredItems.length} of {items.length} pending items
          </div>
        )}
      </div>
    </div>
  );
}
