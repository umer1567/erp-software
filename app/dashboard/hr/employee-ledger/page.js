"use client";

import { useEffect, useState } from "react";

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/* ===================== PRINT PREVIEW (Daily Sales Report style) ===================== */
function LedgerPrintPreview({ employeeName, rows = [], onClose }) {
  const printDate = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const totalDebit = rows.reduce((a, r) => a + Number(r.debit || 0), 0);
  const totalCredit = rows.reduce((a, r) => a + Number(r.credit || 0), 0);
  const balance = totalDebit - totalCredit;

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body * { visibility: hidden; }
          #print-area, #print-area * { visibility: visible; }
          #print-area { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>

      {/* Buttons */}
      <div className="flex justify-center gap-3 py-5 print:hidden">
        <button
          onClick={() => window.print()}
          className="rounded-md border border-blue-600 bg-white px-6 py-2 font-semibold text-blue-600 hover:bg-blue-50"
        >
          Print
        </button>
        <button
          onClick={onClose}
          className="rounded-md bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700"
        >
          Close
        </button>
      </div>

      {/* Paper */}
      <div
        id="print-area"
        className="mx-auto mb-8 max-w-[1000px] border-t-4 border-blue-600 bg-white p-8 shadow print:shadow-none"
        style={{ fontFamily: "Arial, sans-serif" }}
      >
        {/* Header */}
        <div className="relative border-b border-gray-200 pb-4">
          <div
            className="absolute left-0 top-1 text-lg font-bold text-[#1e3a8a]"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Golden Lake ERP
          </div>

          <div className="text-center">
            <h1
              className="text-3xl font-bold text-[#1e3a8a]"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Employee Ledger
            </h1>
            <div className="mx-auto mt-2 h-[3px] w-14 bg-amber-500" />
            <span className="mt-3 inline-block rounded-full border border-blue-300 bg-blue-50 px-4 py-1 text-[11px] font-semibold tracking-[0.25em] text-blue-800">
              HR REPORT
            </span>
          </div>

          <div className="absolute right-0 top-1 text-right text-xs text-gray-600">
            <div>Printed by: admin</div>
            <div>Print Date: {printDate}</div>
          </div>
        </div>

        {/* Report Period + Summary */}
        <div className="mt-5 grid grid-cols-2 gap-5">
          <div className="overflow-hidden rounded-lg border border-blue-100">
            <div
              className="bg-blue-50 px-4 py-3 font-bold text-[#1e3a8a]"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Report Period:
            </div>
            <div className="space-y-2 p-4 text-sm">
              <div className="flex">
                <span className="w-36 text-gray-500">Employee:</span>
                <b>{employeeName || "-"}</b>
              </div>
              <div className="flex">
                <span className="w-36 text-gray-500">Report:</span>
                <b>Advance, Loan &amp; Salary Recovery</b>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-blue-100">
            <div
              className="bg-blue-50 px-4 py-3 font-bold text-[#1e3a8a]"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Summary:
            </div>
            <div className="space-y-2 p-4 text-sm">
              <div className="flex">
                <span className="w-36 text-gray-500">Total Rows:</span>
                <b>{rows.length}</b>
              </div>
              <div className="flex">
                <span className="w-36 text-gray-500">Total Debit:</span>
                <b>{fmt(totalDebit)}</b>
              </div>
              <div className="flex">
                <span className="w-36 text-gray-500">Total Credit:</span>
                <b>{fmt(totalCredit)}</b>
              </div>
              <div className="flex">
                <span className="w-36 text-gray-500">Balance (Baqi):</span>
                <b>{fmt(balance)}</b>
              </div>
            </div>
          </div>
        </div>

        {/* Detail */}
        <div className="mt-6 flex items-center gap-3">
          <span className="text-[11px] font-semibold tracking-[0.3em] text-blue-700">
            LEDGER DETAIL
          </span>
          <div className="h-px flex-1 bg-blue-100" />
        </div>

        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-gray-200 bg-blue-50 text-left text-[11px] uppercase text-[#1e3a8a]">
              <th className="px-3 py-2">Date</th>
              <th className="px-3 py-2">Voucher No</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2 text-right">Debit</th>
              <th className="px-3 py-2 text-right">Credit</th>
              <th className="px-3 py-2 text-right">Balance</th>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-gray-400">
                  No ledger entries found.
                </td>
              </tr>
            )}

            {rows.map((r, i) => (
              <tr key={i} className="border-b border-gray-100">
                <td className="px-3 py-2">{r.date}</td>
                <td className="px-3 py-2 font-medium text-blue-700">{r.voucher}</td>
                <td className="px-3 py-2">{r.type}</td>
                <td className="px-3 py-2 text-right">{fmt(r.debit)}</td>
                <td className="px-3 py-2 text-right">{fmt(r.credit)}</td>
                <td className="px-3 py-2 text-right font-bold">{fmt(r.balance)}</td>
              </tr>
            ))}

            <tr className="border-y-2 border-blue-200 bg-blue-50 font-bold text-[#1e3a8a]">
              <td className="px-3 py-2" colSpan={3}>Report Total:</td>
              <td className="px-3 py-2 text-right">{fmt(totalDebit)}</td>
              <td className="px-3 py-2 text-right">{fmt(totalCredit)}</td>
              <td className="px-3 py-2 text-right">{fmt(balance)}</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-6 text-center text-[11px] text-gray-400">
          Golden Lake ERP — Employee Ledger
        </div>
      </div>
    </div>
  );
}

/* ===================== MAIN PAGE ===================== */
export default function EmployeeLedgerPage() {
  const [employees, setEmployees] = useState([]);
  const [employee, setEmployee] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPreview, setShowPreview] = useState(false);

  const loadLedger = async (name) => {
    setEmployee(name);
    setRows([]);
    setError("");

    if (!name) return;

    setLoading(true);

    try {
      const res = await fetch(
        `/api/hr/employee-ledger?employee=${encodeURIComponent(name)}`
      );

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Ledger load nahi hua");
      }

      setRows(data.rows || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch("/api/hr/attendance")
      .then((r) => r.json())
      .then((d) => setEmployees(d.employees || []))
      .catch(() => {});

    const name = new URLSearchParams(
      window.location.search
    ).get("employee");

    if (name) loadLedger(name);
  }, []);

  const totalDebit = rows.reduce(
    (sum, r) => sum + Number(r.debit || 0), 0
  );

  const totalCredit = rows.reduce(
    (sum, r) => sum + Number(r.credit || 0), 0
  );

  const balance = totalDebit - totalCredit;

  if (showPreview) {
    return (
      <LedgerPrintPreview
        employeeName={employee}
        rows={rows}
        onClose={() => setShowPreview(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 p-5">
      <div className="mx-auto max-w-7xl">

        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">
              Dashboard / HR & Payroll / Employee Ledger
            </p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Employee Ledger
            </h1>
          </div>

          <div className="flex gap-2 print:hidden">
            <button
              onClick={() => setShowPreview(true)}
              className="rounded-lg bg-blue-700 px-5 py-2 text-white"
            >
              Print
            </button>

            <button
              onClick={() => window.close()}
              className="rounded-lg border bg-white px-5 py-2"
            >
              Close
            </button>
          </div>
        </div>

        <div className="rounded-xl border-t-4 border-blue-700 bg-white p-6 shadow">

          <div className="mb-5 flex justify-between border-b pb-4">
            <div>
              <h2 className="text-xl font-bold text-blue-800">
                Employee Ledger Details
              </h2>
              <p className="text-sm text-gray-500">
                Advance, Loan & Salary Recovery
              </p>
            </div>

            <div className="text-lg font-bold text-blue-800">
              Golden Lake ERP
            </div>
          </div>

          <div className="mb-6 w-full max-w-sm print:hidden">
            <label className="mb-2 block text-sm font-semibold">
              Select Employee
            </label>

            <select
              value={employee}
              onChange={(e) => loadLedger(e.target.value)}
              className="h-11 w-full rounded-lg border px-3"
            >
              <option value="">Select Employee</option>

              {employees.map((e) => (
                <option key={e.id} value={e.name}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>

          {employee && (
            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-xs text-gray-500">Employee</p>
                <p className="font-bold">{employee}</p>
              </div>

              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-xs text-gray-500">Total Debit</p>
                <p className="font-bold text-blue-700">
                  {fmt(totalDebit)}
                </p>
              </div>

              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-xs text-gray-500">Total Credit</p>
                <p className="font-bold text-green-700">
                  {fmt(totalCredit)}
                </p>
              </div>

              <div className="rounded-lg border bg-slate-50 p-4">
                <p className="text-xs text-gray-500">Balance (Baqi)</p>
                <p className="font-bold text-red-700">
                  {fmt(balance)}
                </p>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-blue-700 text-white">
                  <th className="p-3 text-left">Date</th>
                  <th className="p-3 text-left">Voucher No</th>
                  <th className="p-3 text-left">Type</th>
                  <th className="p-3 text-right">Debit</th>
                  <th className="p-3 text-right">Credit</th>
                  <th className="p-3 text-right">Balance</th>
                </tr>
              </thead>

              <tbody>
                {!employee && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center">
                      Please select employee.
                    </td>
                  </tr>
                )}

                {loading && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center">
                      Loading Ledger...
                    </td>
                  </tr>
                )}

                {error && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-red-600">
                      {error}
                    </td>
                  </tr>
                )}

                {employee && !loading && !error && rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-gray-500">
                      No Ledger Entries Found.
                    </td>
                  </tr>
                )}

                {!loading && rows.map((r, i) => (
                  <tr key={i} className="border-t hover:bg-blue-50">
                    <td className="p-3">{r.date}</td>
                    <td className="p-3 font-medium">{r.voucher}</td>
                    <td className="p-3">{r.type}</td>
                    <td className="p-3 text-right">
                      {fmt(r.debit)}
                    </td>
                    <td className="p-3 text-right">
                      {fmt(r.credit)}
                    </td>
                    <td className="p-3 text-right font-bold">
                      {fmt(r.balance)}
                    </td>
                  </tr>
                ))}

                {rows.length > 0 && !loading && (
                  <tr className="border-t-2 bg-blue-50 font-bold">
                    <td colSpan={3} className="p-3">
                      TOTAL
                    </td>
                    <td className="p-3 text-right">
                      {fmt(totalDebit)}
                    </td>
                    <td className="p-3 text-right">
                      {fmt(totalCredit)}
                    </td>
                    <td className="p-3 text-right">
                      {fmt(balance)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-5 border-t pt-3 text-center text-xs text-gray-500">
            © 2026 Golden Lake ERP. All Rights Reserved.
          </div>

        </div>
      </div>

      <style jsx global>{`
        @media print {
          body {
            background: white !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          table {
            font-size: 10px;
          }
          tr {
            page-break-inside: avoid;
          }
        }
      `}</style>
    </div>
  );
}