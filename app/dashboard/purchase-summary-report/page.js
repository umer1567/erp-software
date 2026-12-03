
'use client';

import { useEffect, useState } from 'react';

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
  return new Date(`${String(date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function Box({ title, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#d6e0f5]">
      <div className="bg-[#e8eefb] px-4 py-3 font-bold text-blue-900">
        {title}
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

function Line({ k, v }) {
  return (
    <div className="flex text-[13px] leading-[30px]">
      <span className="w-[190px] shrink-0 text-slate-500">{k}</span>
      <span className="font-bold">{v}</span>
    </div>
  );
}

export default function PurchaseSummaryReportPage() {
  const [fromDate, setFromDate] = useState(getMonthStart());
  const [toDate, setToDate] = useState(getToday());
  const [supplier, setSupplier] = useState('');
  const [item, setItem] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');

  const [filters, setFilters] = useState({
    suppliers: [],
    items: [],
    categories: [],
    brands: [],
  });

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    loadFilters();
    loadReport();
  }, []);

  async function loadFilters() {
    try {
      const response = await fetch('/api/reports/purchase-summary?list=filters');
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Filters load nahi huay');
      }

      setFilters({
        suppliers: data.suppliers || [],
        items: data.items || [],
        categories: data.categories || [],
        brands: data.brands || [],
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function loadReport() {
    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams();

      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      if (supplier) params.set('supplier', supplier);
      if (item) params.set('item', item);
      if (category) params.set('category', category);
      if (brand) params.set('brand', brand);

      const response = await fetch(
        `/api/reports/purchase-summary?${params.toString()}`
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
    setFromDate(getMonthStart());
    setToDate(getToday());
    setSupplier('');
    setItem('');
    setCategory('');
    setBrand('');
  }

  const totalQty = rows.reduce(
    (sum, row) => sum + Number(row.qty || 0), 0
  );

  const totalGross = rows.reduce(
    (sum, row) => sum + Number(row.gross_amount || 0), 0
  );

  const supplierLabel =
    filters.suppliers.find((v) => String(v.id) === String(supplier))?.name ||
    'All Vendors';

  const itemLabel =
    filters.items.find((v) => String(v.id) === String(item))?.name ||
    'All Items';

  const categoryLabel = category || 'All Categories';
  const brandLabel = brand || 'All Brands';

  // PRINT PREVIEW
  if (showPreview) {
    return (
      <div className="min-h-screen bg-[#eef2f7] p-6">
        <style>{`
          @media print {
            .no-print { display: none !important; }
            body { background: #fff; }
            .sheet { box-shadow: none !important; }
          }
        `}</style>

        <div className="no-print mb-5 flex justify-center gap-3">
          <button
            onClick={() => window.print()}
            className="h-10 rounded-lg border border-[#1e5bd8] bg-white px-6 font-semibold text-[#1e5bd8]"
          >
            Print
          </button>

          <button
            onClick={() => setShowPreview(false)}
            className="h-10 rounded-lg bg-[#1e5bd8] px-6 font-semibold text-white"
          >
            Close
          </button>
        </div>

        <div className="sheet mx-auto max-w-[1320px] border-t-[5px] border-[#2f5fd0] bg-white px-8 py-7 shadow-md">
          <div className="flex justify-between">
            <div className="text-lg font-bold text-blue-900">
              Golden Lake ERP
            </div>

            <div className="text-center">
              <div className="text-3xl font-bold text-blue-900">
                Purchase Summary Report
              </div>
              <div className="mx-auto my-2 h-[3px] w-[60px] bg-amber-500" />
              <span className="rounded-full border border-blue-200 px-4 py-1 text-xs font-semibold tracking-widest text-blue-700">
                PURCHASE REPORT
              </span>
            </div>

            <div className="text-right text-sm leading-7 text-slate-600">
              <div>Printed by: admin</div>
              <div>Print Date: {new Date().toLocaleDateString('en-GB')}</div>
            </div>
          </div>

          <hr className="my-6 border-slate-200" />

          <div className="grid grid-cols-2 gap-5">
            <Box title="Report Period & Filters:">
              <Line k="From Date:" v={prettyDate(fromDate)} />
              <Line k="To Date:" v={prettyDate(toDate)} />
              <Line k="Vendor:" v={supplierLabel} />
              <Line k="Item:" v={itemLabel} />
              <Line k="Item Category:" v={categoryLabel} />
              <Line k="Item Brand:" v={brandLabel} />
            </Box>

            <Box title="Summary:">
              <Line k="Total Items:" v={rows.length} />
              <Line k="Total Quantity:" v={formatAmount(totalQty)} />
              <Line k="Total Gross Amount:" v={formatAmount(totalGross)} />
            </Box>
          </div>

          <div className="my-6 text-xs font-bold tracking-widest text-blue-700">
            PURCHASE SUMMARY REPORT
          </div>

          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b-2 border-blue-200 bg-blue-50">
                <th className="p-2 text-left">S.No</th>
                <th className="p-2 text-left">Item</th>
                <th className="p-2 text-left">Item Description</th>
                <th className="p-2 text-right">Qty</th>
                <th className="p-2 text-right">Rate</th>
                <th className="p-2 text-right">Gross Amount</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((row, index) => (
                <tr key={`${row.item_key}-${index}`} className="border-b border-slate-200">
                  <td className="p-2">{index + 1}</td>
                  <td className="p-2">{row.item}</td>
                  <td className="p-2">{row.item_description}</td>
                  <td className="p-2 text-right">{formatAmount(row.qty)}</td>
                  <td className="p-2 text-right">{formatAmount(row.rate)}</td>
                  <td className="p-2 text-right">{formatAmount(row.gross_amount)}</td>
                </tr>
              ))}

              <tr className="border-t-2 border-blue-200 bg-blue-50 font-bold">
                <td className="p-2" colSpan={3}>Report Total:</td>
                <td className="p-2 text-right">{formatAmount(totalQty)}</td>
                <td className="p-2"></td>
                <td className="p-2 text-right">{formatAmount(totalGross)}</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-6 text-center text-xs text-slate-400">
            Golden Lake ERP - Purchase Summary Report
          </div>
        </div>
      </div>
    );
  }

  // MAIN REPORT SCREEN
  return (
    <div className="min-h-screen bg-[#eaf3fb] p-4 md:p-6">

      <div className="mx-auto max-w-[1500px] rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">

        {/* REPORT TITLE */}
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-slate-900">
            Purchase Summary Report
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Item wise purchase summary
          </p>
        </div>

        {/* FILTER SECTION */}
        <div className="mb-4 rounded-xl border border-slate-200 bg-[#f7f9fc] p-4">

          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-8">

            {/* FROM DATE */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800">
                From Date
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200"
              />
            </div>

            {/* TO DATE */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800">
                To Date
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200"
              />
            </div>

            {/* VENDOR */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800">
                Vendor
              </label>
              <select
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="">All Vendors</option>
                {filters.suppliers.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            {/* ITEM */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800">
                Item
              </label>
              <select
                value={item}
                onChange={(e) => setItem(e.target.value)}
                className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="">All Items</option>
                {filters.items.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            {/* CATEGORY */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800">
                Item Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="">All Categories</option>
                {filters.categories.map((v, i) => (
                  <option key={i} value={v.name}>{v.name}</option>
                ))}
              </select>
            </div>

            {/* BRAND */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-800">
                Item Brand
              </label>
              <select
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="h-[42px] w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="">All Brands</option>
                {filters.brands.map((v, i) => (
                  <option key={i} value={v.name}>{v.name}</option>
                ))}
              </select>
            </div>

            {/* FIND BUTTON */}
            <button
              onClick={loadReport}
              disabled={loading}
              className="h-[42px] rounded-lg bg-blue-700 px-3 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:opacity-50"
            >
              {loading ? 'Loading...' : '⌕ SEARCH'}
            </button>

            {/* RESET BUTTON */}
            <button
              onClick={resetFilters}
              className="h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 transition hover:bg-slate-100"
            >
              Reset
            </button>

          </div>

          {/* PRINT PREVIEW */}
          <div className="mt-3 flex justify-end">
            <button
              onClick={() => setShowPreview(true)}
              className="h-[40px] rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-800 transition hover:bg-slate-100"
            >
              ♧ Print Preview
            </button>
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* TOTAL COUNT */}
        <div className="mb-3 flex justify-end">
          <span className="text-sm font-medium text-slate-600">
            Total Row Count: {rows.length}
          </span>
        </div>

        {/* REPORT TABLE */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">

              <thead className="bg-[#f1f3f8] text-slate-700">
                <tr className="border-b border-slate-200">
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">S.No</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Item</th>
                  <th className="whitespace-nowrap px-4 py-3 font-semibold">Item Description</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Qty</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right font-semibold">Rate</th>
            <th className="whitespace-nowrap bg-[#f1f3f8] px-4 py-3 text-right font-semibold text-slate-700">
              Gross Amount
</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">

                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-10 text-center text-slate-500">
                      Loading report...
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-4 py-10 text-center text-slate-500">
                      No records found
                    </td>
                  </tr>
                ) : (
                  rows.map((row, index) => (
                    <tr
                      key={`${row.item_key}-${index}`}
                      className="transition hover:bg-blue-50/50"
                    >
                      <td className="px-4 py-3 text-slate-700">{index + 1}</td>

                      <td className="px-4 py-3 font-medium text-slate-800">
                        {row.item}
                      </td>

                      <td className="px-4 py-3 text-slate-700">
                        {row.item_description}
                      </td>

                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatAmount(row.qty)}
                      </td>

                      <td className="px-4 py-3 text-right text-slate-700">
                        {formatAmount(row.rate)}
                      </td>

                      <td className="px-4 py-3 text-right font-medium text-slate-800">
                        {formatAmount(row.gross_amount)}
                      </td>
                    </tr>
                  ))
                )}

              </tbody>

              <tfoot className="border-t border-slate-200 bg-[#f7f9fc] font-bold text-slate-800">
                <tr>
                  <td colSpan="3" className="px-4 py-3">
                    Grand Total
                  </td>

                  <td className="px-4 py-3 text-right">
                    {formatAmount(totalQty)}
                  </td>

                  <td className="px-4 py-3"></td>

                  <td className="px-4 py-3 text-right">
                    {formatAmount(totalGross)}
                  </td>
                </tr>
              </tfoot>

            </table>
          </div>
        </div>

        {/* FOOTER */}
     <div className="mt-4 rounded-lg border border-[#1e5bd8] bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
  © 2026 <span className="font-bold text-yellow-300">Golden Lake ERP.</span> All Rights Reserved.
</div>

      </div>
    </div>
  );
}
