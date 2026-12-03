
'use client';

import { useEffect, useState } from 'react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const todayISO = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const prettyDate = (iso) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '';

export default function CustomerLedgerReportPage() {
  const [fromDate, setFromDate] = useState(todayISO());
  const [toDate, setToDate] = useState(todayISO());
  const [customerId, setCustomerId] = useState('');

  const [customers, setCustomers] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    fetch('/api/customers')
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d)
          ? d
          : d.customers || d.rows || [];

        setCustomers(list);
      })
      .catch(() => setError('Customers load nahi ho sake.'));
  }, []);

  const selectedCustomer =
    customers.find(
      (c) => String(c.customer_id) === String(customerId)
    );

  const handleSubmit = async () => {
    if (!fromDate || !toDate || !customerId) {
      setError('From Date, To Date aur Customer select karein.');
      return;
    }

    if (fromDate > toDate) {
      setError('From Date, To Date se greater nahi ho sakti.');
      return;
    }

    setLoading(true);
    setError('');
    setSearched(false);

    try {
      const qs = new URLSearchParams({
        fromDate,
        toDate,
        customerId,
      });

      const res = await fetch(
        `/api/reports/customer-ledger?${qs.toString()}`
      );

      const d = await res.json();

      if (!res.ok || !d.success) {
        throw new Error(d.message || 'Report load nahi hui.');
      }

      setReport(d);
      setSearched(true);
    } catch (e) {
      setError(e.message);
      setReport(null);
    } finally {
      setLoading(false);
    }
  };

  const rows = report?.ledger || [];

  const totalDebit = Number(report?.total_debit || 0);
  const totalCredit = Number(report?.total_credit || 0);
  const openingBalance = Number(report?.opening_balance || 0);
  const closingBalance = Number(report?.closing_balance || 0);

  const dateCls =
    'h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-400';

  // PRINT PREVIEW
  if (showPreview && report) {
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
            <div className="font-serif text-lg font-bold text-blue-900">
              Golden Lake ERP
            </div>

            <div className="text-center">
              <div className="font-serif text-3xl font-bold text-blue-900">
                Customer Ledger Report
              </div>

              <div className="mx-auto my-2 h-[3px] w-[60px] bg-amber-500" />

              <span className="rounded-full border border-blue-200 px-4 py-1 text-xs font-semibold tracking-widest text-blue-700">
                CUSTOMER REPORT
              </span>
            </div>

            <div className="text-right text-sm leading-7 text-slate-600">
              <div>Printed by: admin</div>
              <div>
                Print Date: {new Date().toLocaleDateString('en-GB')}
              </div>
            </div>
          </div>

          <hr className="my-6 border-slate-200" />

          <div className="grid grid-cols-2 gap-5">
            <Box title="Report Period:">
              <Line k="From Date:" v={prettyDate(fromDate)} />
              <Line k="To Date:" v={prettyDate(toDate)} />
              <Line
                k="Customer:"
                v={report.customer?.customer_name || ''}
              />
              <Line
                k="Customer Code:"
                v={report.customer?.customer_code || ''}
              />
            </Box>

            <Box title="Summary:">
              <Line k="Opening Balance:" v={fmt(openingBalance)} />
              <Line k="Total Debit:" v={fmt(totalDebit)} />
              <Line k="Total Credit:" v={fmt(totalCredit)} />
              <Line k="Closing Balance:" v={fmt(closingBalance)} />
            </Box>
          </div>

          <div className="my-6 text-xs font-bold tracking-widest text-blue-700">
            CUSTOMER LEDGER DETAIL
          </div>

          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b-2 border-blue-200 bg-blue-50">
                {[
                  'DATE',
                  'TRANSACTION NO.',
                  'TYPE',
                  'REFERENCE',
                  'DESCRIPTION',
                ].map((h) => (
                  <th key={h} className="p-2 text-left">
                    {h}
                  </th>
                ))}
                <th className="p-2 text-right">DEBIT</th>
                <th className="p-2 text-right">CREDIT</th>
                <th className="p-2 text-right">BALANCE</th>
              </tr>
            </thead>

            <tbody>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold">
                <td className="p-2" colSpan={7}>
                  Opening Balance
                </td>
                <td className="p-2 text-right">
                  {fmt(openingBalance)}
                </td>
              </tr>

              {rows.map((r, i) => (
                <tr key={`${r.transaction_type}-${r.transaction_id}`} className="border-b border-slate-200">
                  <td className="p-2">
                    {prettyDate(String(r.transaction_date).slice(0, 10))}
                  </td>
                  <td className="p-2">{r.transaction_number}</td>
                  <td className="p-2">{r.transaction_type}</td>
                  <td className="p-2">{r.reference_no}</td>
                  <td className="p-2">{r.memo}</td>
                  <td className="p-2 text-right">{fmt(r.debit)}</td>
                  <td className="p-2 text-right">{fmt(r.credit)}</td>
                  <td className="p-2 text-right">{fmt(r.running_total)}</td>
                </tr>
              ))}

              <tr className="border-t-2 border-blue-200 bg-blue-50 font-bold">
                <td className="p-2" colSpan={5}>
                  Report Total:
                </td>
                <td className="p-2 text-right">{fmt(totalDebit)}</td>
                <td className="p-2 text-right">{fmt(totalCredit)}</td>
                <td className="p-2 text-right">{fmt(closingBalance)}</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-6 text-center text-xs text-slate-400">
            Golden Lake ERP — Customer Ledger Report
          </div>
        </div>
      </div>
    );
  }

  // MAIN SCREEN
  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Customer Ledger Report
        </h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          <Field label="From Date *">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className={dateCls}
            />
          </Field>

          <Field label="To Date *">
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className={dateCls}
            />
          </Field>

          <Field label="Customer *">
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className={dateCls}
            >
              <option value="">Select Customer...</option>

              {customers.map((c) => (
                <option key={c.customer_id} value={c.customer_id}>
                  {c.customer_code
                    ? `${c.customer_code} - ${c.customer_name}`
                    : c.customer_name}
                </option>
              ))}
            </select>
          </Field>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
          >
            {loading ? 'LOADING...' : 'SEARCH'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!searched || !report) {
                setError('Pehle SEARCH karein, phir print karein.');
                return;
              }

              setError('');
              setShowPreview(true);
            }}
            disabled={!searched}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            PRINT
          </button>
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-600">{error}</p>
        )}

        {!searched ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <p className="text-base font-semibold text-slate-800">
              Choose your filters to begin
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Select customer and date range, then click Search.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex items-center justify-end">
              <span className="text-sm text-slate-600">
                Total Row Count {rows.length}
              </span>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Summary title="Opening Balance" value={openingBalance} />
              <Summary title="Total Debit" value={totalDebit} />
              <Summary title="Total Credit" value={totalCredit} />
              <Summary title="Closing Balance" value={closingBalance} />
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[1100px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    {[
                      'Date',
                      'Transaction No.',
                      'Type',
                      'Reference',
                      'Description',
                    ].map((h) => (
                      <th key={h} className="px-3 py-2.5 font-semibold">
                        {h}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-semibold">
                      Debit
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold">
                      Credit
                    </th>
                    <th className="px-3 py-2.5 text-right font-semibold">
                      Running Balance
                    </th>
                  </tr>
                </thead>

                <tbody>
                  <tr className="border-t border-[#e3e7ee] bg-slate-50 font-semibold">
                    <td className="px-3 py-2" colSpan={7}>
                      Opening Balance
                    </td>
                    <td className="px-3 py-2 text-right">
                      {fmt(openingBalance)}
                    </td>
                  </tr>

                  {rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        No transactions found
                      </td>
                    </tr>
                  )}

                  {rows.map((r) => (
                    <tr
                      key={`${r.transaction_type}-${r.transaction_id}`}
                      className="border-t border-[#e3e7ee] text-slate-900"
                    >
                      <td className="px-3 py-2">
                        {prettyDate(String(r.transaction_date).slice(0, 10))}
                      </td>
                      <td className="px-3 py-2">{r.transaction_number}</td>
                      <td className="px-3 py-2">{r.transaction_type}</td>
                      <td className="px-3 py-2">{r.reference_no}</td>
                      <td className="px-3 py-2">{r.memo}</td>
                      <td className="px-3 py-2 text-right">
                        {fmt(r.debit)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {fmt(r.credit)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {fmt(r.running_total)}
                      </td>
                    </tr>
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5" colSpan={5}>
                        Report Total:
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {fmt(totalDebit)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {fmt(totalCredit)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {fmt(closingBalance)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026{' '}
        <span className="font-semibold text-yellow-300">
          Golden Lake ERP
        </span>
        . All Rights Reserved.
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="flex min-w-[180px] flex-1 flex-col gap-1.5">
      <label className="text-xs font-semibold text-slate-700">
        {label}
      </label>
      {children}
    </div>
  );
}

function Summary({ title, value }) {
  return (
    <div className="rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-3">
      <div className="text-xs font-semibold text-slate-500">{title}</div>
      <div className="mt-1 text-lg font-bold text-blue-900">
        {fmt(value)}
      </div>
    </div>
  );
}

function Box({ title, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#d6e0f5]">
      <div className="bg-[#e8eefb] px-4 py-3 font-serif font-bold text-blue-900">
        {title}
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

function Line({ k, v }) {
  return (
    <div className="flex text-[13px] leading-[30px]">
      <span className="w-[170px] shrink-0 text-slate-500">{k}</span>
      <span className="font-bold">{v}</span>
    </div>
  );
}
