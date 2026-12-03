
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function SalaryJVPage() {
  const router = useRouter();
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadVouchers();
  }, []);

  async function loadVouchers() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/hr/attendance/generate-jv");
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Salary JV load nahi hua.");
      }

      setVouchers(result.vouchers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function formatDate(value) {
    if (!value) return "-";
    return String(value).slice(0, 10);
  }

  function formatAmount(value) {
    return Number(value || 0).toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <div className="text-xs text-slate-500">
            Dashboard &gt; HR & Payroll &gt; Salary JV
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Salary JV
          </h1>
        </div>

        <button
          onClick={() =>
            router.push("/dashboard/hr/leads/employee-attendance")
          }
          className="rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800"
        >
          + Create
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 border-l-4 border-l-blue-700 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between border-b border-slate-300 pb-4">
          <h2 className="text-lg font-bold text-blue-800">
            Salary JV Details
          </h2>
          <span className="font-bold text-blue-800">
            Golden Lake ERP
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center">Salary JV loading...</div>
        ) : error ? (
          <div className="py-10 text-center text-red-600">
            {error}
            <button
              onClick={loadVouchers}
              className="ml-3 rounded-lg bg-blue-700 px-4 py-2 text-white"
            >
              Retry
            </button>
          </div>
        ) : vouchers.length === 0 ? (
          <div className="py-16 text-center">
            <h3 className="text-xl font-bold text-slate-800">
              No Salary JV Found
            </h3>
            <p className="mt-2 text-sm text-slate-500">
              Create Salary JV from Employee Attendance.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-blue-700 text-white">
                  <th className="border px-4 py-3 text-left">#</th>
                  <th className="border px-4 py-3 text-left">Voucher No</th>
                  <th className="border px-4 py-3 text-left">Date</th>
                  <th className="border px-4 py-3 text-left">From Date</th>
                  <th className="border px-4 py-3 text-left">To Date</th>
                  <th className="border px-4 py-3 text-center">Employees</th>
                  <th className="border px-4 py-3 text-right">Total Amount</th>
                  <th className="border px-4 py-3 text-center">Action</th>
                </tr>
              </thead>

              <tbody>
                {vouchers.map((v, index) => (
                  <tr
                    key={v.jv_no}
                    className="border-b hover:bg-blue-50"
                  >
                    <td className="px-4 py-3">{index + 1}</td>
                    <td className="px-4 py-3 font-semibold text-blue-700">
                      {v.jv_no}
                    </td>
                    <td className="px-4 py-3">{formatDate(v.jv_date)}</td>
                    <td className="px-4 py-3">{formatDate(v.from_date)}</td>
                    <td className="px-4 py-3">{formatDate(v.to_date)}</td>
                    <td className="px-4 py-3 text-center">{v.employees}</td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatAmount(v.total)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() =>
                          router.push(
                            `/dashboard/hr/salary-jv/${encodeURIComponent(v.jv_no)}`
                          )
                        }
                        className="rounded-md bg-blue-700 px-4 py-2 text-white hover:bg-blue-800"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 rounded-md bg-blue-800 py-3 text-center text-sm text-white">
          © 2026 Golden Lake ERP. All Rights Reserved.
        </div>
      </div>
    </div>
  );
}
