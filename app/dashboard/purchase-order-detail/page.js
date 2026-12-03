
'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const COMPANY = 'Golden Lake ERP';
const PRINTED_BY = 'admin';

function getToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getMonthStart() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function formatAmount(value) {
  return Number(value || 0).toLocaleString('en-PK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function prettyDate(date) {
  if (!date) return '-';

  const d = new Date(`${String(date).slice(0, 10)}T00:00:00`);

  if (Number.isNaN(d.getTime())) return '-';

  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/* ---------------- Print Preview CSS ---------------- */

const PRINT_CSS = `
@page{size:A4 landscape;margin:10mm}

.dsr-portal{
  position:fixed;
  inset:0;
  z-index:1000;
  background:#eef1f6;
  overflow:auto;
  padding:20px 0;
  color:#1e293b;
  font-family:Arial,Helvetica,sans-serif
}

.dsr-portal *{box-sizing:border-box}

.pv-bar{
  display:flex;
  justify-content:center;
  gap:12px;
  margin-bottom:16px
}

.pv-btn{
  height:40px;
  padding:0 22px;
  border-radius:8px;
  font-size:14px;
  font-weight:600;
  cursor:pointer;
  border:1px solid #1e5bd8
}

.pv-btn.p{
  background:#1e5bd8;
  color:#fff
}

.pv-btn.s{
  background:#fff;
  color:#1e5bd8
}

.pv-sheet{
  width:1100px;
  max-width:calc(100% - 32px);
  margin:0 auto;
  background:#fff;
  box-shadow:0 2px 18px rgba(15,23,42,.12)
}

.pv-bar2{
  height:5px;
  background:linear-gradient(90deg,#1e5bd8,#9ab9f3)
}

.pv-in{padding:22px 28px 26px}

.pv-top{
  display:flex;
  justify-content:space-between;
  align-items:flex-start;
  padding-bottom:16px;
  border-bottom:1px solid #e3e9f5
}

.pv-co{
  font-family:Georgia,'Times New Roman',serif;
  font-size:16px;
  font-weight:700;
  color:#1e3a8a;
  min-width:200px
}

.pv-ttl{text-align:center}

.pv-ttl h1{
  margin:0;
  font-family:Georgia,'Times New Roman',serif;
  font-size:26px;
  font-weight:700;
  color:#1e3a8a
}

.pv-line{
  display:block;
  width:44px;
  height:3px;
  background:#f59e0b;
  margin:6px auto 10px;
  border-radius:2px
}

.pv-pill{
  display:inline-block;
  border:1px solid #bcd0f3;
  background:#f1f6ff;
  color:#1e5bd8;
  border-radius:999px;
  padding:3px 14px;
  font-size:10px;
  font-weight:700;
  letter-spacing:.18em
}

.pv-meta{
  text-align:right;
  font-size:12px;
  color:#475569;
  line-height:1.7;
  min-width:200px
}

.pv-boxes{
  display:grid;
  grid-template-columns:1fr 1fr;
  gap:16px;
  margin:18px 0
}

.pv-box{
  border:1px solid #d6e2f7;
  border-radius:10px;
  overflow:hidden;
  background:#f6f9ff
}

.pv-bh{
  background:#e8f0fd;
  color:#1e3a8a;
  font-family:Georgia,'Times New Roman',serif;
  font-weight:700;
  font-size:13px;
  padding:9px 14px
}

.pv-bb{padding:10px 14px}

.pv-kv{
  display:flex;
  gap:12px;
  font-size:12px;
  padding:3px 0
}

.pv-kv span{
  width:110px;
  color:#64748b;
  flex:none
}

.pv-kv b{
  font-weight:600;
  color:#1e293b
}

.pv-sec{
  display:flex;
  align-items:center;
  gap:10px;
  font-size:10px;
  font-weight:700;
  letter-spacing:.2em;
  color:#3b6fd8;
  margin:6px 0 8px
}

.pv-sec:after{
  content:'';
  flex:1;
  height:1px;
  background:#d6e2f7
}

.pv-t{
  width:100%;
  border-collapse:collapse;
  font-size:11.5px
}

.pv-t th{
  background:#e8f0fd;
  color:#1e3a8a;
  text-align:left;
  font-size:10px;
  font-weight:700;
  padding:8px 6px;
  border-bottom:2px solid #bcd0f3
}

.pv-t td{
  padding:7px 6px;
  border-bottom:1px solid #e7edf8;
  color:#1e293b
}

.pv-t .r{text-align:right}

.pv-t .lk{
  color:#1e5bd8;
  font-weight:600
}

.pv-t tr.gt td{
  background:#e3ecfb;
  font-weight:700;
  color:#1e3a8a;
  border-top:2px solid #bcd0f3;
  font-size:12px
}

.pv-b{
  display:inline-block;
  border-radius:999px;
  padding:2px 7px;
  font-size:10px;
  font-weight:700
}

.pv-b.g{
  background:#dff5e6;
  color:#1f7a3d;
  border:1px solid #bfe8cc
}

.pv-b.b{
  background:#e0ecff;
  color:#1e4fb8;
  border:1px solid #bcd3fa
}

.pv-b.a{
  background:#fff1d6;
  color:#9a5a05;
  border:1px solid #f6dca2
}

.pv-foot{
  margin-top:14px;
  font-size:10px;
  color:#94a3b8;
  text-align:center
}

@media print{
  body>*:not(.dsr-portal){
    display:none!important
  }

  .dsr-portal{
    position:static!important;
    overflow:visible!important;
    background:#fff!important;
    padding:0!important
  }

  .no-print{display:none!important}

  .pv-sheet{
    width:100%!important;
    max-width:none!important;
    margin:0!important;
    box-shadow:none!important
  }

  .dsr-portal,
  .dsr-portal *{
    -webkit-print-color-adjust:exact;
    print-color-adjust:exact
  }

  .pv-t tr{page-break-inside:avoid}

  .pv-t thead{display:table-header-group}
}
`;

/* ---------------- Main Report Table ---------------- */

function ReportTable({ rows, loading }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1250px] text-left text-sm">
        <thead className="bg-blue-700 text-white">
          <tr>
            <th className="px-4 py-3">Transaction Number</th>
            <th className="px-4 py-3">Trandate</th>
            <th className="px-4 py-3">Entity Name</th>
            <th className="px-4 py-3">Memo</th>
            <th className="px-4 py-3">Item Name</th>
            <th className="px-4 py-3">Description</th>
            <th className="px-4 py-3">Uom Name</th>
            <th className="px-4 py-3 text-right">Quantity</th>
            <th className="px-4 py-3 text-right">Item Unit Price</th>
            <th className="px-4 py-3 text-right">Gross Amount</th>
            <th className="px-4 py-3">Document Status</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <tr>
              <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                Loading report...
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={11} className="px-4 py-10 text-center text-slate-500">
                No records found
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr
                key={`${row.transaction_number}-${index}`}
                className="hover:bg-slate-50"
              >
                <td className="px-4 py-3">{row.transaction_number || '-'}</td>
                <td className="px-4 py-3">{prettyDate(row.trandate)}</td>
                <td className="px-4 py-3">{row.entity_name || '-'}</td>
                <td className="px-4 py-3">{row.memo || '-'}</td>
                <td className="px-4 py-3">{row.item_name || '-'}</td>
                <td className="px-4 py-3">{row.description || '-'}</td>
                <td className="px-4 py-3">{row.uom_name || '-'}</td>
                <td className="px-4 py-3 text-right">{formatAmount(row.quantity)}</td>
                <td className="px-4 py-3 text-right">{formatAmount(row.unit_price)}</td>
                <td className="px-4 py-3 text-right">{formatAmount(row.gross_amount)}</td>
                <td className="px-4 py-3">{row.document_status || '-'}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- Purchase Order Detail Page ---------------- */

export default function PurchaseOrderDetailPage() {
  const [fromDate, setFromDate] = useState(getMonthStart());
  const [toDate, setToDate] = useState(getToday());
  const [supplier, setSupplier] = useState('');

  const [suppliers, setSuppliers] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    loadSuppliers();
    loadReport();
  }, []);

  async function loadSuppliers() {
    try {
      const response = await fetch('/api/reports/purchase-order-detail?list=suppliers');
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Suppliers load nahi huay');
      }

      setSuppliers(data.suppliers || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadReport(filters = {}) {
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams();

      const from = filters.from ?? fromDate;
      const to = filters.to ?? toDate;
      const selectedSupplier = filters.supplier ?? supplier;

      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (selectedSupplier) params.set('supplier', selectedSupplier);

      const response = await fetch(
        `/api/reports/purchase-order-detail?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Report load nahi hui');
      }

      setRows(data.rows || []);
    } catch (err) {
      setRows([]);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function resetFilters() {
    const from = getMonthStart();
    const to = getToday();

    setFromDate(from);
    setToDate(to);
    setSupplier('');

    loadReport({ from, to, supplier: '' });
  }

  const totalQty = rows.reduce(
    (sum, row) => sum + Number(row.quantity || 0),
    0
  );

  const totalGross = rows.reduce(
    (sum, row) => sum + Number(row.gross_amount || 0),
    0
  );

  const supplierLabel =
    suppliers.find((v) => String(v.id) === String(supplier))?.name || 'All Vendors';

  const totalOrders = new Set(
    rows.map((row) => row.transaction_number).filter(Boolean)
  ).size;

  /* ---------------- Daily Sales Style Print Preview ---------------- */

  if (showPreview) {
    const statusBadge = (status) =>
      status === 'Fully Paid'
        ? 'g'
        : status === 'Partially Paid'
        ? 'b'
        : 'a';

    return createPortal(
      <div className="dsr-portal">
        <style>{PRINT_CSS}</style>

        <div className="pv-bar no-print">
          <button
            type="button"
            className="pv-btn s"
            onClick={() => window.print()}
          >
            Print
          </button>

          <button
            type="button"
            className="pv-btn p"
            onClick={() => setShowPreview(false)}
          >
            Close
          </button>
        </div>

        <div className="pv-sheet">
          <div className="pv-bar2" />

          <div className="pv-in">
            <div className="pv-top">
              <div className="pv-co">{COMPANY}</div>

              <div className="pv-ttl">
                <h1>Purchase Order Detail</h1>
                <i className="pv-line" />
                <span className="pv-pill">PURCHASE REPORT</span>
              </div>

              <div className="pv-meta">
                <div>Printed by: {PRINTED_BY}</div>
                <div>
                  Print Date:{' '}
                  {new Date().toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </div>
              </div>
            </div>

            <div className="pv-boxes">
              <div className="pv-box">
                <div className="pv-bh">Report Period:</div>

                <div className="pv-bb">
                  <div className="pv-kv">
                    <span>Date Range:</span>
                    <b>
                      {prettyDate(fromDate)} - {prettyDate(toDate)}
                    </b>
                  </div>

                  <div className="pv-kv">
                    <span>Vendor:</span>
                    <b>{supplierLabel}</b>
                  </div>
                </div>
              </div>

              <div className="pv-box">
                <div className="pv-bh">Summary:</div>

                <div className="pv-bb">
                  <div className="pv-kv">
                    <span>Total Rows:</span>
                    <b>{rows.length}</b>
                  </div>

                  <div className="pv-kv">
                    <span>Total Orders:</span>
                    <b>{totalOrders}</b>
                  </div>

                  <div className="pv-kv">
                    <span>Total Quantity:</span>
                    <b>{formatAmount(totalQty)}</b>
                  </div>

                  <div className="pv-kv">
                    <span>Total Amount:</span>
                    <b>{formatAmount(totalGross)}</b>
                  </div>
                </div>
              </div>
            </div>

            <div className="pv-sec">PURCHASE ORDER DETAIL</div>

            <table className="pv-t">
              <thead>
                <tr>
                  <th>TRANSACTION NO</th>
                  <th>DATE</th>
                  <th>VENDOR</th>
                  <th>MEMO</th>
                  <th>ITEM</th>
                  <th>DESCRIPTION</th>
                  <th>UOM</th>
                  <th className="r">QTY</th>
                  <th className="r">UNIT PRICE</th>
                  <th className="r">GROSS AMOUNT</th>
                  <th>STATUS</th>
                </tr>
              </thead>

              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      style={{ textAlign: 'center', padding: '20px' }}
                    >
                      No records found
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr key={`${row.transaction_number}-${index}`}>
                      <td className="lk">{row.transaction_number || '-'}</td>
                      <td>{prettyDate(row.trandate)}</td>
                      <td>{row.entity_name || '-'}</td>
                      <td>{row.memo || '-'}</td>
                      <td>{row.item_name || '-'}</td>
                      <td>{row.description || '-'}</td>
                      <td>{row.uom_name || '-'}</td>
                      <td className="r">{formatAmount(row.quantity)}</td>
                      <td className="r">{formatAmount(row.unit_price)}</td>
                      <td className="r">{formatAmount(row.gross_amount)}</td>
                      <td>
                        <span className={`pv-b ${statusBadge(row.document_status)}`}>
                          {row.document_status || '-'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}

                <tr className="gt">
                  <td colSpan={7}>Report Total:</td>
                  <td className="r">{formatAmount(totalQty)}</td>
                  <td></td>
                  <td className="r">{formatAmount(totalGross)}</td>
                  <td></td>
                </tr>
              </tbody>
            </table>

            <div className="pv-foot">
              {COMPANY} — Purchase Order Detail Report
            </div>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  /* ---------------- Main Screen ---------------- */

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-slate-800">
            Purchase Order Detail
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Purchase order item details
          </p>
        </div>

        <div className="mb-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-700">
            Report Filters
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">
                From Date
              </label>

              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">
                To Date
              </label>

              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-600">
                Vendor
              </label>

              <select
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All Vendors</option>

                {suppliers.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => loadReport()}
              disabled={loading}
              className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? 'Loading...' : 'Find'}
            </button>

            <button
              onClick={resetFilters}
              disabled={loading}
              className="rounded-lg border border-slate-300 bg-white px-6 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Reset
            </button>

            <button
              onClick={() => setShowPreview(true)}
              className="h-10 rounded-lg bg-[#1e5bd8] px-6 font-semibold text-white hover:bg-[#174bb5]"
            >
              Print Preview
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <h2 className="text-lg font-semibold text-slate-800">
              Purchase Order Detail
            </h2>

            <span className="text-sm text-slate-500">
              Total Records: {rows.length}
            </span>
          </div>

          {error && (
            <div className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <ReportTable rows={rows} loading={loading} />

          <div className="flex flex-wrap justify-end gap-8 bg-slate-100 px-5 py-4 text-sm font-bold text-slate-800">
            <span>Total Quantity: {formatAmount(totalQty)}</span>
            <span>Total Gross Amount: {formatAmount(totalGross)}</span>
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-blue-700 px-4 py-3 text-center text-sm text-white">
          © 2026 Golden Lake ERP. All Rights Reserved.
        </div>
      </div>
    </div>
  );
}
