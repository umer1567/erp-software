
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function CreditMemoDetails() {
  const params = useParams();
  const router = useRouter();

  const [memo, setMemo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMemo() {
      try {
        const response = await fetch(
          `/api/sales-returns?id=${params.id}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Credit Memo load nahi hua.");
        }

        setMemo(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    if (params.id) loadMemo();
  }, [params.id]);

  const money = (value) =>
    Number(value || 0).toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  if (loading) {
    return <div className="p-8">Loading Credit Memo...</div>;
  }

  if (error) {
    return (
      <div className="p-8">
        <p className="text-red-600">{error}</p>
        <button
          onClick={() => router.push("/dashboard/sales-returns")}
          className="mt-4 rounded bg-blue-600 px-4 py-2 text-white"
        >
          Back to Sales Returns
        </button>
      </div>
    );
  }

  if (!memo) return null;

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-6xl rounded-xl bg-white p-6 shadow">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">
              Credit Memo Details
            </h1>
            <p className="mt-1 text-gray-500">
              {memo.return_number}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="rounded bg-green-600 px-4 py-2 text-white"
            >
              Print
            </button>

            <button
              onClick={() => router.push("/dashboard/sales-returns")}
              className="rounded bg-gray-700 px-4 py-2 text-white"
            >
              Back
            </button>
          </div>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 rounded-lg bg-gray-50 p-4 md:grid-cols-3">
          <div>
            <p className="text-sm text-gray-500">Credit Memo Number</p>
            <p className="font-semibold">{memo.return_number}</p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Date</p>
            <p className="font-semibold">
              {memo.return_date
                ? new Date(memo.return_date).toLocaleDateString()
                : "-"}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Status</p>
            <p className="font-semibold uppercase">{memo.status}</p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Invoice Number</p>
            <p className="font-semibold">{memo.invoice_number || "-"}</p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Customer</p>
            <p className="font-semibold">{memo.customer_name || "-"}</p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Credit Account</p>
            <p className="font-semibold">
              {memo.credit_account_name || "-"}
            </p>
          </div>

          <div>
            <p className="text-sm text-gray-500">Journal Number</p>
            <p className="font-semibold">{memo.journal_number || "-"}</p>
          </div>
        </div>

        <h2 className="mb-3 text-lg font-bold">Returned Items</h2>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-gray-800 text-white">
                <th className="border p-3">#</th>
                <th className="border p-3">Product</th>
                <th className="border p-3">Quantity</th>
                <th className="border p-3">Unit Price</th>
                <th className="border p-3">Debit Account</th>
                <th className="border p-3">Amount</th>
              </tr>
            </thead>

            <tbody>
              {memo.items?.map((item, index) => (
                <tr key={item.return_item_id}>
                  <td className="border p-3">{index + 1}</td>
                  <td className="border p-3">
                    {item.product_name || "-"}
                  </td>
                  <td className="border p-3">{item.quantity}</td>
                  <td className="border p-3">{money(item.unit_price)}</td>
                  <td className="border p-3">
                    {item.debit_account_name || "-"}
                  </td>
                  <td className="border p-3">{money(item.amount)}</td>
                </tr>
              ))}

              {!memo.items?.length && (
                <tr>
                  <td colSpan="6" className="border p-4 text-center">
                    No items found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-6 flex justify-end">
          <div className="w-full rounded-lg bg-gray-50 p-4 md:w-80">
            <p className="text-gray-500">Total Credit Memo Amount</p>
            <p className="text-2xl font-bold text-green-700">
              {money(memo.total_amount)}
            </p>
          </div>
        </div>

        {memo.notes && (
          <div className="mt-6">
            <h2 className="font-bold">Notes</h2>
            <p className="mt-2 text-gray-600">{memo.notes}</p>
          </div>
        )}
      </div>

      <style jsx global>{`
        @media print {
          body {
            background: white !important;
          }
          button {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
