'use client';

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

const prettyDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

export default function CustomerClosingReportPage() {
  const [date, setDate] = useState(todayISO());
  const [salesRep, setSalesRep] = useState('');
  const [route, setRoute] = useState('');
  const [location, setLocation] = useState('');
  const [zeroAllow, setZeroAllow] = useState(false);

  const [rows, setRows] = useState([]);
  const [facets, setFacets] = useState({
    salesReps: [],
    routes: [],
    locations: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    fetch('/api/customer-closing-report?facets=1')
      .then((r) => r.json())
      .then((d) =>
        setFacets({
          salesReps: d.salesReps || [],
          routes: d.routes || [],
          locations: d.locations || [],
        })
      )
      .catch(() => {});
  }, []);

  const handleSubmit = async () => {
    if (!date) {
      setError('Date zaroori hai.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const qs = new URLSearchParams({
        date,
        salesRep,
        route,
        location,
        zeroAllow: String(zeroAllow),
      });

      const res = await fetch(`/api/customer-closing-report?${qs.toString()}`);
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

  const total = useMemo(
    () => rows.reduce((s, r) => s + Number(r.closing_balance || 0), 0),
    [rows]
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
                Customer Closing Report
              </div>
              <div className="mx-auto my-2 h-[3px] w-[60px] bg-amber-500" />
              <span className="rounded-full border border-blue-200 px-4 py-1 text-xs font-semibold tracking-widest text-blue-700">
                CUSTOMER REPORT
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
              <Line k="As On Date:" v={prettyDate(date)} />
              <Line k="Sales Rep:" v={label(facets.salesReps, salesRep)} />
              <Line k="Routes:" v={label(facets.routes, route)} />
              <Line k="Location:" v={label(facets.locations, location)} />
              <Line k="Zero Allow:" v={zeroAllow ? 'Yes' : 'No'} />
            </Box>

            <Box title="Summary:">
              <Line k="Total Customers:" v={rows.length} />
              <Line k="Total Closing Balance:" v={fmt(total)} />
            </Box>
          </div>

          <div className="my-6 text-xs font-bold tracking-widest text-blue-700">
            CUSTOMER CLOSING DETAIL
          </div>

          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b-2 border-blue-200 bg-blue-50">
                {['CUSTOMER TYPE', 'SALES REP', 'CUSTOMER NAME', 'CITY'].map((h) => (
                  <th key={h} className="p-2 text-left">{h}</th>
                ))}
                <th className="p-2 text-right">CLOSING BALANCE</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-slate-200">
                  <td className="p-2">{r.customer_type}</td>
                  <td className="p-2">{r.sales_rep}</td>
                  <td className="p-2">{r.customer_name}</td>
                  <td className="p-2">{r.city}</td>
                  <td className="p-2 text-right">{fmt(r.closing_balance)}</td>
                </tr>
              ))}

              <tr className="border-t-2 border-blue-200 bg-blue-50 font-bold">
                <td className="p-2" colSpan={4}>Report Total:</td>
                <td className="p-2 text-right">{fmt(total)}</td>
              </tr>
            </tbody>
          </table>

          <div className="mt-6 text-center text-xs text-slate-400">
            Golden Lake ERP — Customer Closing Report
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
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Customer Closing Report
        </h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">

          <Field label="Date *">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={dateCls}
            />
          </Field>

          <Field label="Sales Rep">
            <Select value={salesRep} onChange={setSalesRep} list={facets.salesReps} />
          </Field>

          <Field label="Routes">
            <Select value={route} onChange={setRoute} list={facets.routes} />
          </Field>

          <Field label="Location">
            <Select value={location} onChange={setLocation} list={facets.locations} />
          </Field>

          <label className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={zeroAllow}
              onChange={(e) => setZeroAllow(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            Zero Allow
          </label>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || !date}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            {loading ? 'LOADING...' : 'SEARCH'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!searched) {
                setError('Pehle SEARCH karein, phir print karein.');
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
            PRINT
          </button>
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-600">{error}</p>
        )}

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
              Set the options above, then click Search to load the report.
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
              <table className="w-full min-w-[750px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    {['Customer Type', 'Sales Rep', 'Customer Name', 'City'].map((h) => (
                      <th key={h} className="px-3 py-2.5 font-semibold">
                        {h}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-semibold">
                      Closing Balance
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-slate-500">
                        No data found
                      </td>
                    </tr>
                  )}

                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-[#e3e7ee] text-slate-900">
                      <td className="px-3 py-2">{r.customer_type}</td>
                      <td className="px-3 py-2">{r.sales_rep}</td>
                      <td className="px-3 py-2">{r.customer_name}</td>
                      <td className="px-3 py-2">{r.city}</td>
                      <td className="px-3 py-2 text-right">{fmt(r.closing_balance)}</td>
                    </tr>
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5" colSpan={4}>
                        Report Total:
                      </td>
                      <td className="px-3 py-2.5 text-right">{fmt(total)}</td>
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