"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

const API_URL = "/api/reports/customer-receivable-summary";
const COMPANY = "Golden Lake ERP";
const PRINTED_BY = "admin";

function getDefaultDates() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");

  return {
    from: `${year}-${month}-01`,
    to: `${year}-${month}-${day}`,
  };
}

function formatAmount(value) {
  return Number(value || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value) {
  if (!value) return "";

  const [year, month, day] = value.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ReceivableSummaryReportPage() {
  const defaultDates = useMemo(() => getDefaultDates(), []);

  const [fromDate, setFromDate] = useState(defaultDates.from);
  const [toDate, setToDate] = useState(defaultDates.to);
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [totals, setTotals] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(false);
  const [searched, setSearched] = useState(false);

  async function loadReport() {
    if (!fromDate || !toDate) {
      setError("Please select From Date and To Date.");
      return;
    }

    if (fromDate > toDate) {
      setError("From Date cannot be greater than To Date.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}?fromDate=${fromDate}&toDate=${toDate}&customerId=${customerId}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load report.");
      }

      setRows(data.rows || []);
      setCustomers(data.customers || []);
      setTotals(data.totals || {});
      setSearched(true);
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setRows([]);
      setTotals({});
      setSearched(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
  let isMounted = true;

  const fetchReport = async () => {
    await loadReport(() => isMounted);
  };

  fetchReport();

  return () => {
    isMounted = false;
  };
}, []);

  const report = (
    <div className="crs-sheet">
      <div className="crs-blue-strip" />

      <div className="crs-in">
        <div className="crs-top">
          <div className="crs-co">{COMPANY}</div>

          <div className="crs-title">
            <h1>Receivable Summary Report</h1>
            <div className="crs-orange-line" />
            <span className="crs-pill">RECEIVABLE SUMMARY REPORT</span>
          </div>

          <div className="crs-meta">
            <div>Printed by: {PRINTED_BY}</div>
            <div>Print Date: {new Date().toLocaleDateString("en-GB")}</div>
          </div>
        </div>

        <div className="crs-boxes">
          <div className="crs-box">
            <div className="crs-box-head">Report Period</div>
            <div className="crs-box-body">
              <div className="crs-kv">
                <span>From Date:</span>
                <b>{formatDate(fromDate)}</b>
              </div>
              <div className="crs-kv">
                <span>To Date:</span>
                <b>{formatDate(toDate)}</b>
              </div>
              <div className="crs-kv">
                <span>Customer:</span>
                <b>
                  {customerId
                    ? customers.find(
                        (customer) =>
                          String(customer.customer_id) === String(customerId)
                      )?.customer_name || "Selected Customer"
                    : "All Customers"}
                </b>
              </div>
            </div>
          </div>

          <div className="crs-box">
            <div className="crs-box-head">Summary</div>
            <div className="crs-box-body">
              <div className="crs-kv">
                <span>Total Customers:</span>
                <b>{rows.length}</b>
              </div>
              <div className="crs-kv">
                <span>Total Invoice:</span>
                <b>{formatAmount(totals.invoice)}</b>
              </div>
              <div className="crs-kv">
                <span>Total Receipts:</span>
                <b>{formatAmount(totals.receipts)}</b>
              </div>
              <div className="crs-kv">
                <span>Closing Balance:</span>
                <b>{formatAmount(totals.closing_balance)}</b>
              </div>
            </div>
          </div>
        </div>

        <div className="crs-section">CUSTOMER RECEIVABLE DETAIL</div>

        <div className="crs-table-wrap">
          <table className="crs-table">
            <thead>
              <tr>
                <th>SR #</th>
                <th>CUSTOMER NAME</th>
                <th>OPENING BALANCE</th>
                <th>INVOICE</th>
                <th>RECEIPTS</th>
                <th>CREDIT NOTES</th>
                <th>JOURNAL ENTRY</th>
                <th>OTHERS</th>
                <th>CLOSING BALANCE</th>
              </tr>
            </thead>

            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="crs-empty">
                    No customer records found.
                  </td>
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.customer_id}>
                    <td>{index + 1}</td>
                    <td className="crs-customer">
                      <a
                        href={`/dashboard/customer-ledger?customerId=${row.customer_id}&fromDate=${fromDate}&toDate=${toDate}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {row.customer_name}
                      </a>
                    </td>
                    <td>{formatAmount(row.opening_balance)}</td>
                    <td>{formatAmount(row.invoice)}</td>
                    <td>{formatAmount(-Number(row.receipts || 0))}</td>
                    <td>{formatAmount(-Number(row.credit_notes || 0))}</td>
                    <td>{formatAmount(row.journal_entry)}</td>
                    <td>{formatAmount(row.others)}</td>
                    <td>{formatAmount(row.closing_balance)}</td>
                  </tr>
                ))
              )}
            </tbody>

            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <th colSpan={2}>Grand Total:</th>
                  <th>{formatAmount(totals.opening_balance)}</th>
                  <th>{formatAmount(totals.invoice)}</th>
                  <th>{formatAmount(-Number(totals.receipts || 0))}</th>
                  <th>{formatAmount(-Number(totals.credit_notes || 0))}</th>
                  <th>{formatAmount(totals.journal_entry)}</th>
                  <th>{formatAmount(totals.others)}</th>
                  <th>{formatAmount(totals.closing_balance)}</th>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="crs-copyright">
          © 2026 <strong>Golden Lake ERP</strong>. All Rights Reserved.
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-6 text-slate-900">
      <style jsx global>{`
        .crs-portal {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: #eef1f6;
          overflow: auto;
          padding: 20px 0;
          font-family: Arial, Helvetica, sans-serif;
          color: #1e293b;
        }

        .crs-portal * {
          box-sizing: border-box;
        }

        .crs-bar {
          width: 1100px;
          max-width: calc(100% - 32px);
          margin: 0 auto 14px;
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }

        .crs-btn {
          border-radius: 7px;
          padding: 9px 22px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          border: 1px solid #1e5bd8;
        }

        .crs-btn-print {
          background: white;
          color: #1e5bd8;
        }

        .crs-btn-close {
          background: #1e5bd8;
          color: white;
        }

        .crs-sheet {
          width: 1100px;
          max-width: calc(100% - 32px);
          margin: 0 auto;
          background: white;
          border-radius: 10px;
          overflow: hidden;
          box-shadow: 0 2px 18px rgba(15, 23, 42, 0.12);
        }

        .crs-blue-strip {
          height: 8px;
          background: linear-gradient(90deg, #1e3a8a, #2563eb);
        }

        .crs-in {
          padding: 22px 28px 26px;
        }

        .crs-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          padding-bottom: 16px;
          border-bottom: 1px solid #e3e9f5;
          gap: 12px;
        }

        .crs-co {
          font-family: Georgia, serif;
          font-size: 16px;
          font-weight: 700;
          color: #1e3a8a;
          min-width: 200px;
        }

        .crs-title {
          text-align: center;
        }

        .crs-title h1 {
          margin: 0;
          font-family: Georgia, serif;
          font-size: 25px;
          font-weight: 700;
          color: #1e3a8a;
        }

        .crs-orange-line {
          width: 44px;
          height: 3px;
          background: #f59e0b;
          margin: 6px auto 10px;
          border-radius: 2px;
        }

        .crs-pill {
          display: inline-block;
          border: 1px solid #bcd0f3;
          background: #f1f6ff;
          color: #1e5bd8;
          border-radius: 999px;
          padding: 3px 14px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.18em;
        }

        .crs-meta {
          text-align: right;
          font-size: 12px;
          color: #475569;
          line-height: 1.7;
          min-width: 200px;
        }

        .crs-boxes {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
          margin: 18px 0;
        }

        .crs-box {
          border: 1px solid #d6e2f7;
          border-radius: 10px;
          overflow: hidden;
          background: #f6f9ff;
        }

        .crs-box-head {
          background: #e8f0fd;
          color: #1e3a8a;
          font-weight: 700;
          font-size: 13px;
          padding: 9px 14px;
        }

        .crs-box-body {
          padding: 10px 14px;
        }

        .crs-kv {
          display: flex;
          gap: 12px;
          font-size: 12px;
          padding: 3px 0;
        }

        .crs-kv span {
          width: 120px;
          color: #64748b;
          flex: none;
        }

        .crs-kv b {
          font-weight: 600;
          color: #1e293b;
        }

        .crs-section {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.2em;
          color: #3b6fd8;
          margin: 12px 0 8px;
        }

        .crs-section:after {
          content: "";
          flex: 1;
          height: 1px;
          background: #d6e2f7;
        }

        .crs-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .crs-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10px;
        }

        .crs-table th {
          background: #e8f0fd;
          color: #1e3a8a;
          text-align: center;
          padding: 9px 6px;
          border-bottom: 2px solid #bcd0f3;
          white-space: nowrap;
        }

        .crs-table td {
          padding: 8px 6px;
          border-bottom: 1px solid #e7edf8;
          color: #1e293b;
          text-align: right;
          white-space: nowrap;
        }

        .crs-table td:first-child {
          text-align: center;
        }

        .crs-table td:nth-child(2) {
          text-align: left;
        }

        .crs-table .crs-customer a {
          color: #1d4ed8;
          font-weight: 600;
          text-decoration: underline;
        }

        .crs-table tfoot th {
          background: #e3ecfb;
          font-weight: 700;
          color: #1e3a8a;
          border-top: 2px solid #bcd0f3;
          text-align: right;
        }

        .crs-table tfoot th:first-child {
          text-align: left;
        }

        .crs-empty {
          text-align: center !important;
          padding: 25px !important;
          color: #64748b;
        }

        .crs-copyright {
          margin-top: 16px;
          width: 100%;
          background: #1e5bd8;
          color: white;
          padding: 13px;
          text-align: center;
          border-radius: 8px;
          font-size: 13px;
        }

        .crs-copyright strong {
          color: #facc15;
        }

        .crs-filter-card {
          background: #f8f9fc;
          border: 1px solid #e3e7ee;
          border-radius: 12px;
          padding: 16px;
        }

        .crs-filter-card label {
          display: block;
          font-size: 13px;
          font-weight: 600;
          color: #334155;
          margin-bottom: 7px;
        }

        .crs-filter-card input,
        .crs-filter-card select {
          width: 100%;
          height: 40px;
          border: 1px solid #cbd5e1;
          border-radius: 7px;
          padding: 8px 11px;
          color: #1e293b;
          background: white;
          outline: none;
        }

        .crs-filter-card input:focus,
        .crs-filter-card select:focus {
          border-color: #1e5bd8;
          box-shadow: 0 0 0 2px rgba(30, 91, 216, 0.1);
        }

        .crs-search-btn {
          height: 40px;
          padding: 0 24px;
          border-radius: 7px;
          background: #1e5bd8;
          color: white;
          font-size: 13px;
          font-weight: 700;
          border: 1px solid #1e5bd8;
          cursor: pointer;
          white-space: nowrap;
        }

        .crs-search-btn:hover {
          background: #1748b5;
        }

        .crs-print-btn {
          height: 40px;
          padding: 0 22px;
          border-radius: 7px;
          background: white;
          color: #1e5bd8;
          font-size: 13px;
          font-weight: 700;
          border: 1px solid #1e5bd8;
          cursor: pointer;
          white-space: nowrap;
        }

        .crs-empty-screen {
          border: 1px dashed #cbd5e1;
          background: white;
          border-radius: 10px;
          padding: 35px 15px;
          text-align: center;
          color: #64748b;
          font-size: 14px;
        }

        @media print {
          @page {
            size: A4 landscape;
            margin: 10mm;
          }

          body {
            background: white !important;
          }

          body > *:not(.crs-portal) {
            display: none !important;
          }

          .crs-portal {
            position: static !important;
            overflow: visible !important;
            background: white !important;
            padding: 0 !important;
            color: black !important;
          }

          .no-print {
            display: none !important;
          }

          .crs-sheet {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            background: white !important;
          }

          .crs-blue-strip {
            display: none !important;
          }

          .crs-in {
            padding: 0 !important;
          }

          .crs-top {
            display: flex !important;
            justify-content: space-between !important;
            align-items: center !important;
            border-bottom: 1px solid black !important;
            padding-bottom: 12px !important;
          }

          .crs-co,
          .crs-title h1,
          .crs-meta {
            color: black !important;
          }

          .crs-title h1 {
            font-family: Arial, sans-serif !important;
            font-size: 20px !important;
          }

          .crs-boxes {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 16px !important;
            margin: 12px 0 !important;
          }

          .crs-box {
            border: 1px solid black !important;
            border-radius: 0 !important;
            background: white !important;
          }

          .crs-box-head {
            display: block !important;
            background: white !important;
            color: black !important;
            border-bottom: 1px solid black !important;
          }

          .crs-box-body {
            padding: 8px 14px !important;
          }

          .crs-kv,
          .crs-kv span,
          .crs-kv b {
            color: black !important;
          }

          .crs-table-wrap {
            overflow: visible !important;
          }

          .crs-table {
            width: 100% !important;
            border-collapse: collapse !important;
            border: 1px solid black !important;
            font-size: 8px !important;
          }

          .crs-table thead th,
          .crs-table th,
          .crs-table td,
          .crs-table tfoot th {
            background: white !important;
            color: black !important;
            border: 1px solid black !important;
            padding: 6px 4px !important;
          }

          .crs-table th {
            text-align: center !important;
            white-space: normal !important;
          }

          .crs-table td {
            text-align: right !important;
          }

          .crs-table td:first-child {
            text-align: center !important;
          }

          .crs-table td:nth-child(2) {
            text-align: left !important;
            white-space: normal !important;
          }

          .crs-table a {
            color: black !important;
            text-decoration: none !important;
          }

          .crs-table tr {
            page-break-inside: avoid !important;
          }

          .crs-table thead {
            display: table-header-group;
          }

          .crs-table tfoot {
            display: table-row-group;
          }

          .crs-copyright {
            background: white !important;
            color: black !important;
            border-top: 1px solid black !important;
            border-radius: 0 !important;
          }

          .crs-copyright strong {
            color: black !important;
          }

          .crs-portal,
          .crs-portal * {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
        }

        @media (max-width: 700px) {
          .crs-top {
            gap: 12px;
            flex-wrap: wrap;
          }

          .crs-title {
            order: 3;
            width: 100%;
          }

          .crs-meta {
            min-width: auto;
          }

          .crs-boxes {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="p-6 text-slate-900">
        <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
          <h1 className="mb-4 text-2xl font-semibold text-slate-900">
            Receivable Summary Report
          </h1>

          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
            <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">From Date</label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800"
              />
            </div>

            <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">To Date</label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800"
              />
            </div>

            <div className="flex min-w-[210px] flex-1 flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-700">Customer</label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800"
              >
                <option value="">All Customers</option>
                {customers.map((customer) => (
                  <option key={customer.customer_id} value={customer.customer_id}>
                    {customer.customer_name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={loadReport}
              disabled={loading}
              className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              {loading ? "LOADING..." : "SEARCH"}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!searched) {
                  setError("Pehle SEARCH karein, phir print karein.");
                  return;
                }
                setError("");
                setPreview(true);
              }}
              disabled={!searched || loading}
              className="flex h-10 items-center gap-2 rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
              </svg>
              PRINT
            </button>
          </div>

          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

          {loading ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center text-sm text-slate-500">
              Loading report...
            </div>
          ) : !searched ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
              <p className="text-base font-semibold text-slate-800">Choose your filters to begin</p>
              <p className="mt-1 text-sm text-slate-500">Set the options above, then click Search to load the report.</p>
            </div>
          ) : (
            <div className="mt-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="text-sm text-slate-600">
                  Report Period: {formatDate(fromDate)} - {formatDate(toDate)}
                </span>
                <span className="ml-auto text-sm text-slate-600">
                  Total Customers: {rows.length}
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
                <table className="w-full min-w-[1050px] text-sm text-slate-900">
                  <thead className="bg-[#f3f5fa] text-left text-slate-600">
                    <tr>
                      {["SR #", "CUSTOMER NAME", "OPENING BALANCE", "INVOICE", "RECEIPTS", "CREDIT NOTES", "JOURNAL ENTRY", "OTHERS", "CLOSING BALANCE"].map((heading) => (
                        <th key={heading} className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-3 py-8 text-center text-slate-500">
                          No customer records found.
                        </td>
                      </tr>
                    ) : (
                      rows.map((row, index) => (
                        <tr key={row.customer_id} className="border-t border-[#e3e7ee]">
                          <td className="px-3 py-2 text-center">{index + 1}</td>
                          <td className="px-3 py-2">
                            <a
                              href={`/dashboard/customer-ledger?customerId=${row.customer_id}&fromDate=${fromDate}&toDate=${toDate}`}
                              target="_blank"
                              rel="noreferrer"
                              className="font-semibold text-blue-600 hover:underline"
                            >
                              {row.customer_name}
                            </a>
                          </td>
                          <td className="px-3 py-2 text-right">{formatAmount(row.opening_balance)}</td>
                          <td className="px-3 py-2 text-right">{formatAmount(row.invoice)}</td>
                          <td className="px-3 py-2 text-right">{formatAmount(-Number(row.receipts || 0))}</td>
                          <td className="px-3 py-2 text-right">{formatAmount(-Number(row.credit_notes || 0))}</td>
                          <td className="px-3 py-2 text-right">{formatAmount(row.journal_entry)}</td>
                          <td className="px-3 py-2 text-right">{formatAmount(row.others)}</td>
                          <td className="px-3 py-2 text-right">{formatAmount(row.closing_balance)}</td>
                        </tr>
                      ))
                    )}

                    {rows.length > 0 && (
                      <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                        <td colSpan={2} className="px-3 py-2.5">Grand Total:</td>
                        <td className="px-3 py-2.5 text-right">{formatAmount(totals.opening_balance)}</td>
                        <td className="px-3 py-2.5 text-right">{formatAmount(totals.invoice)}</td>
                        <td className="px-3 py-2.5 text-right">{formatAmount(-Number(totals.receipts || 0))}</td>
                        <td className="px-3 py-2.5 text-right">{formatAmount(-Number(totals.credit_notes || 0))}</td>
                        <td className="px-3 py-2.5 text-right">{formatAmount(totals.journal_entry)}</td>
                        <td className="px-3 py-2.5 text-right">{formatAmount(totals.others)}</td>
                        <td className="px-3 py-2.5 text-right">{formatAmount(totals.closing_balance)}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="mt-3 text-sm text-blue-600">
                <button type="button" onClick={() => setPreview(true)} className="hover:underline">
                  Print Preview
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
          © 2026 <span className="font-semibold text-yellow-300">Golden Lake ERP</span>. All Rights Reserved.
        </div>
      </div>
      {preview &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="crs-portal">
            <div className="crs-bar no-print">
              <button
                type="button"
                className="crs-btn crs-btn-print"
                onClick={() => window.print()}
              >
                Print
              </button>

              <button
                type="button"
                className="crs-btn crs-btn-close"
                onClick={() => setPreview(false)}
              >
                Close
              </button>
            </div>

            {report}
          </div>,
          document.body
        )}
    </div>
  );
}

