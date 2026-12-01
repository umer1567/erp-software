"use client";

import { useEffect, useMemo, useState } from 'react';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const todayISO = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60000).toISOString().slice(0, 10);
};

const firstOfMonthISO = () => {
  const d = new Date();
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const offset = first.getTimezoneOffset();
  return new Date(first.getTime() - offset * 60000).toISOString().slice(0, 10);
};

const prettyDate = (iso) =>
  new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export default function TransactionWiseSaleReportPage() {
  const [fromDate, setFromDate] = useState(firstOfMonthISO());
  const [toDate, setToDate] = useState(todayISO());
  const [customer, setCustomer] = useState('');

  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    fetch('/api/reports/transaction-wise-sale?list=customers')
      .then((r) => r.json())
      .then((d) =>
        setCustomers(
          (d.customers || []).map((c) => ({
            id: c.customer_id,
            name: c.customer_name,
          }))
        )
      )
      .catch(() => {});
  }, []);

  const handleSubmit = async () => {
    if (!fromDate || !toDate) {
      setError('From Date aur To Date zaroori hain.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const qs = new URLSearchParams({
        from: fromDate,
        to: toDate,
        customer,
      });

      const res = await fetch(`/api/reports/transaction-wise-sale?${qs.toString()}`);
      const d = await res.json();

      if (!res.ok) throw new Error(d.error || 'Failed to load report');

      setRows(d.rows || []);
      setSearched(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFromDate(firstOfMonthISO());
    setToDate(todayISO());
    setCustomer('');
    setRows([]);
    setSearched(false);
    setError('');
  };

  const groups = useMemo(() => {
    const map = new Map();
    rows.forEach((r) => {
      if (!map.has(r.customer)) map.set(r.customer, []);
      map.get(r.customer).push(r);
    });
    return Array.from(map.entries()).map(([name, items]) => ({
      name,
      items,
      exc: items.reduce((s, i) => s + Number(i.exc_tax_amount || 0), 0),
      tax: items.reduce((s, i) => s + Number(i.tax_amount || 0), 0),
      disc: items.reduce((s, i) => s + Number(i.discount_amount || 0), 0),
      inc: items.reduce((s, i) => s + Number(i.inc_tax_amount || 0), 0),
    }));
  }, [rows]);

  const total = useMemo(
    () => ({
      exc: groups.reduce((s, g) => s + g.exc, 0),
      tax: groups.reduce((s, g) => s + g.tax, 0),
      disc: groups.reduce((s, g) => s + g.disc, 0),
      inc: groups.reduce((s, g) => s + g.inc, 0),
    }),
    [groups]
  );

  const label = (list, val) =>
    list.find((x) => String(x.id) === String(val))?.name || 'All';

  // ---------------- PRINT PREVIEW ----------------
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
            <div className="font-serif text-lg font-bold text-blue-900">
              Golden Lake ERP
            </div>

            <div className="text-center">
              <div className="font-serif text-3xl font-bold text-blue-900">
                Transaction Wise Sale Report
              </div>
              <div className="mx-auto my-2 h-[3px] w-[60px] bg-amber-500" />
              <span className="rounded-full border border-blue-200 px-4 py-1 text-xs font-semibold tracking-widest text-blue-700">
                SALE REPORT
              </span>
            </div>

            <div className="text-right text-sm leading-7 text-slate-600">
              <div>Printed by: admin</div>
              <div>Print Date: {new Date().toLocaleDateString('en-GB')}</div>
            </div>
          </div>

          <hr className="my-6 border-slate-200" />

          <div className="grid grid-cols-2 gap-5">
            <Box title="Report Period:">
              <Line k="From Date:" v={prettyDate(fromDate)} />
              <Line k="To Date:" v={prettyDate(toDate)} />
              <Line k="Customer:" v={label(customers, customer)} />
            </Box>

            <Box title="Summary:">
              <Line k="Total Customers:" v={groups.length} />
              <Line k="Total Transactions:" v={rows.length} />
              <Line k="Total Exc Tax Amount:" v={fmt(total.exc)} />
              <Line k="Total Inc Tax Amount:" v={fmt(total.inc)} />
            </Box>
          </div>

          <div className="my-6 text-xs font-bold tracking-widest text-blue-700">
            TRANSACTION WISE SALE DETAIL
          </div>

          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b-2 border-blue-200 bg-blue-50">
                {['CUSTOMER', 'TRANSACTION NUMBER', 'TRANDATE', 'DOCUMENT STATUS'].map((h) => (
                  <th key={h} className="p-2 text-left">{h}</th>
                ))}
                {['EXC TAX AMOUNT', 'TAX AMOUNT', 'DISCOUNT AMOUNT', 'INC TAX AMOUNT'].map((h) => (
                  <th key={h} className="p-2 text-right">{h}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {groups.map((g) => (
                <GroupRows key={g.name} g={g} />
              ))}

              <tr className="border-t-2 border-blue-200 bg-blue-50 font-bold">
                <td className="p-2" colSpan={4}>Report Total:</td>
                <td className="p-2 text-right">{fmt(total.exc)}</td>
                <td className="p-2 text-right">{total.tax ? fmt(total.tax) : ''}</td>
                <td className="p-2 text-right">{total.disc ? fmt(total.disc) : ''}</td>
                <td className="p-2 text-right">{fmt(total.inc)}</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-6 text-center text-xs text-slate-400">
            Golden Lake ERP — Transaction Wise Sale Report
          </div>
        </div>
      </div>
    );
  }

  // ---------------- MAIN SCREEN ----------------
  const dateCls =
    'h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-400';

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold text-slate-900">
            Transaction Wise Sale Report
          </h1>
          <button
            type="button"
            onClick={handleReset}
            className="h-9 rounded-lg border border-[#d5dae3] bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            ? Reset
          </button>
        </div>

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

          <Field label="Customer">
            <Select value={customer} onChange={setCustomer} list={customers} />
          </Field>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || !fromDate || !toDate}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            {loading ? 'LOADING...' : 'FIND'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!searched) {
                setError('Pehle FIND karein, phir report karein.');
                return;
              }
              setError('');
              setShowPreview(true);
            }}
            disabled={!rows.length}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
            </svg>
            REPORT
          </button>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {!searched ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#e8eefc] text-[#4f6bdc]">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </div>
            <p className="text-base font-semibold text-slate-800">
              Choose your filters to begin
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Set the options above, then click Find to load the report.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex items-center justify-end">
              <span className="text-sm text-slate-600">
                Total Row Count {rows.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[950px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    {['Customer', 'Transaction Number', 'Trandate', 'Document Status'].map((h) => (
                      <th key={h} className="px-3 py-2.5 font-semibold">
                        {h}
                      </th>
                    ))}
                    {['Exc Tax Amount', 'Tax Amount', 'Discount Amount', 'Inc Tax Amount'].map((h) => (
                      <th key={h} className="px-3 py-2.5 text-right font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                        No data found
                      </td>
                    </tr>
                  )}

                  {groups.map((g) => (
                    <GroupRows key={g.name} g={g} main />
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5" colSpan={4}>
                        Report Total:
                      </td>
                      <td className="px-3 py-2.5 text-right">{fmt(total.exc)}</td>
                      <td className="px-3 py-2.5 text-right">{total.tax ? fmt(total.tax) : ''}</td>
                      <td className="px-3 py-2.5 text-right">{total.disc ? fmt(total.disc) : ''}</td>
                      <td className="px-3 py-2.5 text-right">{fmt(total.inc)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 text-sm text-blue-600">
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="hover:underline"
              >
                Print
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026 <span className="font-semibold text-yellow-300">Golden Lake ERP</span>. All Rights Reserved.
      </div>
    </div>
  );
}

// ---------------- HELPERS ----------------

function GroupRows({ g, main }) {
  const pad = main ? 'px-3 py-2' : 'p-2';
  const border = main ? 'border-t border-[#e3e7ee]' : 'border-b border-slate-200';
  return (
    <>
      {g.items.map((r, i) => (
        <tr key={`${r.transaction_number}-${i}`} className={border}>
          <td className={pad}>{i === 0 ? g.name : ''}</td>
          <td className={pad}>{r.transaction_number}</td>
          <td className={pad}>{prettyDate(r.trandate)}</td>
          <td className={pad}>{r.document_status || ''}</td>
          <td className={`${pad} text-right`}>{fmt(r.exc_tax_amount)}</td>
          <td className={`${pad} text-right`}>{Number(r.tax_amount) ? fmt(r.tax_amount) : ''}</td>
          <td className={`${pad} text-right`}>
            {Number(r.discount_amount) ? fmt(r.discount_amount) : ''}
          </td>
          <td className={`${pad} text-right`}>{fmt(r.inc_tax_amount)}</td>
        </tr>
      ))}
      <tr className={`${border} font-bold`}>
        <td className={pad}>Customer Total:</td>
        <td colSpan={3}></td>
        <td className={`${pad} text-right`}>{fmt(g.exc)}</td>
        <td className={`${pad} text-right`}>{g.tax ? fmt(g.tax) : ''}</td>
        <td className={`${pad} text-right`}>{g.disc ? fmt(g.disc) : ''}</td>
        <td className={`${pad} text-right`}>{fmt(g.inc)}</td>
      </tr>
    </>
  );
}

function Field({ label, children }) {
  return (
    <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
      <label className="text-xs font-semibold text-slate-700">{label}</label>
      {children}
    </div>
  );
}

function Select({ value, onChange, list }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 outline-none hover:border-[#b9c2d3] focus:border-blue-400"
    >
      <option value="">Select...</option>
      {list.map((x) => (
        <option key={x.id} value={x.id}>
          {x.name}
        </option>
      ))}
    </select>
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
