'use client';
// app/dashboard/item-closing/page.js

import { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';

const API_URL = '/api/reports/item-closing';
const COMPANY = 'Golden Lake ERP';
const PRINTED_BY = 'admin';

const localIso = (d) => d.toLocaleDateString('en-CA');
const num = (v) => Number(v) || 0;

const money = (v) =>
  num(v).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const longDate = (d) =>
  d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

async function fetchReport(asOn, sel) {
  const p = new URLSearchParams({ asOn });

  sel.items.forEach((v) => p.append('item', v));
  sel.cats.forEach((v) => p.append('category', v));
  sel.locs.forEach((v) => p.append('location', v));

  const res = await fetch(`${API_URL}?${p.toString()}`, {
    cache: 'no-store',
  });

  const json = await res.json();

  if (!res.ok) throw new Error(json.error || 'Request failed');

  return {
    rows: json.rows || [],
    facets: json.facets || {},
    totals: json.totals || {},
  };
}

/* ---------------- Print preview ---------------- */
const PRINT_CSS = `
@page{size:A4 landscape;margin:10mm}
.ic-portal{position:fixed;inset:0;z-index:1000;background:#eef1f6;overflow:auto;padding:20px 0;color:#1e293b;font-family:Arial,Helvetica,sans-serif}
.ic-portal *{box-sizing:border-box}
.pv-bar{display:flex;justify-content:center;gap:12px;margin-bottom:16px}
.pv-btn{height:40px;padding:0 22px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;border:1px solid #1e5bd8}
.pv-btn.p{background:#1e5bd8;color:#fff}
.pv-btn.s{background:#fff;color:#1e5bd8}
.pv-sheet{width:1100px;max-width:calc(100% - 32px);margin:0 auto;background:#fff;box-shadow:0 2px 18px rgba(15,23,42,.12)}
.pv-bar2{height:5px;background:linear-gradient(90deg,#1e5bd8,#9ab9f3)}
.pv-in{padding:22px 28px 26px}
.pv-top{display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:16px;border-bottom:1px solid #e3e9f5}
.pv-co{font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#1e3a8a;min-width:200px}
.pv-ttl{text-align:center}
.pv-ttl h1{margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;font-weight:700;color:#1e3a8a}
.pv-line{display:block;width:44px;height:3px;background:#f59e0b;margin:6px auto 10px;border-radius:2px}
.pv-pill{display:inline-block;border:1px solid #bcd0f3;background:#f1f6ff;color:#1e5bd8;border-radius:999px;padding:3px 14px;font-size:10px;font-weight:700;letter-spacing:.18em}
.pv-meta{text-align:right;font-size:12px;color:#475569;line-height:1.7;min-width:200px}
.pv-boxes{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:18px 0}
.pv-box{border:1px solid #d6e2f7;border-radius:10px;overflow:hidden;background:#f6f9ff}
.pv-bh{background:#e8f0fd;color:#1e3a8a;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:13px;padding:9px 14px}
.pv-bb{padding:10px 14px}
.pv-kv{display:flex;gap:12px;font-size:12px;padding:3px 0}
.pv-kv span{width:110px;color:#64748b;flex:none}
.pv-kv b{font-weight:600;color:#1e293b}
.pv-sec{display:flex;align-items:center;gap:10px;font-size:10px;font-weight:700;letter-spacing:.2em;color:#3b6fd8;margin:6px 0 8px}
.pv-sec:after{content:'';flex:1;height:1px;background:#d6e2f7}
.pv-t{width:100%;border-collapse:collapse;font-size:11.5px}
.pv-t th{background:#e8f0fd;color:#1e3a8a;text-align:left;font-size:10.5px;font-weight:700;padding:8px;border-bottom:2px solid #bcd0f3}
.pv-t td{padding:7px 8px;border-bottom:1px solid #e7edf8;color:#1e293b}
.pv-t .r{text-align:right}
.pv-t .gt td{background:#e3ecfb;font-weight:700;color:#1e3a8a;border-top:2px solid #bcd0f3;font-size:12px}
.pv-foot{margin-top:14px;font-size:10px;color:#94a3b8;text-align:center}
@media print{
body>*:not(.ic-portal){display:none!important}
.ic-portal{position:static!important;overflow:visible!important;background:#fff!important;padding:0!important}
.no-print{display:none!important}
.pv-sheet{width:100%!important;max-width:none!important;margin:0!important;box-shadow:none!important}
.ic-portal,.ic-portal *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.pv-t tr{page-break-inside:avoid}
.pv-t thead{display:table-header-group}
}
`;

function PrintSheet({ rows, totals, asOn, applied, facets, onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const names = (ids, list) =>
    ids.length
      ? ids
          .map((id) => (list.find((o) => String(o.id) === String(id)) || {}).label || id)
          .join(', ')
      : 'All';

  const printDate = longDate(new Date());

  return createPortal(
    <div className="ic-portal">
      <style>{PRINT_CSS}</style>

      <div className="pv-bar no-print">
        <button type="button" className="pv-btn s" onClick={() => window.print()}>
          Print
        </button>
        <button type="button" className="pv-btn p" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="pv-sheet">
        <div className="pv-bar2" />
        <div className="pv-in">
          <div className="pv-top">
            <div className="pv-co">{COMPANY}</div>
            <div className="pv-ttl">
              <h1>Item Closing Report</h1>
              <i className="pv-line" />
              <span className="pv-pill">INVENTORY REPORT</span>
            </div>
            <div className="pv-meta">
              <div>Printed by: {PRINTED_BY}</div>
              <div>Print Date: {printDate}</div>
            </div>
          </div>

          <div className="pv-boxes">
            <div className="pv-box">
              <div className="pv-bh">Report Period:</div>
              <div className="pv-bb">
                <div className="pv-kv">
                  <span>As On Date:</span>
                  <b>{longDate(new Date(`${asOn}T00:00:00`))}</b>
                </div>
                <div className="pv-kv">
                  <span>Item:</span>
                  <b>{names(applied.items, facets.items)}</b>
                </div>
                <div className="pv-kv">
                  <span>Category:</span>
                  <b>{names(applied.cats, facets.categories)}</b>
                </div>
                <div className="pv-kv">
                  <span>Location:</span>
                  <b>{names(applied.locs, facets.locations)}</b>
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
                  <span>Closing Stock:</span>
                  <b>{money(totals.closing_stock)}</b>
                </div>
                <div className="pv-kv">
                  <span>Total Amount:</span>
                  <b>{money(totals.total_amount)}</b>
                </div>
              </div>
            </div>
          </div>

          <div className="pv-sec">ITEM CLOSING DETAIL</div>

          <table className="pv-t">
            <thead>
              <tr>
                <th>SEQ NO</th>
                <th>LOCATION</th>
                <th>NAME</th>
                <th>ITEM DESCRIPTION</th>
                <th>UOM</th>
                <th className="r">CLOSING STOCK</th>
                <th className="r">ITEM AVG RATE</th>
                <th className="r">TOTAL AMOUNT</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.product_id}-${r.location}-${i}`}>
                  <td>{i + 1}</td>
                  <td>{r.location}</td>
                  <td>{r.item}</td>
                  <td>{r.item_description}</td>
                  <td>{r.uom}</td>
                  <td className="r">{money(r.closing_stock)}</td>
                  <td className="r">{money(r.item_avg_rate)}</td>
                  <td className="r">{money(r.total_amount)}</td>
                </tr>
              ))}
              <tr className="gt">
                <td colSpan={5}>Report Total:</td>
                <td className="r">{money(totals.closing_stock)}</td>
                <td></td>
                <td className="r">{money(totals.total_amount)}</td>
              </tr>
            </tbody>
          </table>

          <div className="pv-foot">{COMPANY} — Item Closing Report</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Filters ---------------- */
function MultiSelect({ label, options, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const box = useRef(null);

  useEffect(() => {
    const close = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const shown = options.filter((o) =>
    String(o.label).toLowerCase().includes(q.trim().toLowerCase())
  );

  const toggle = (id) =>
    onChange(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id]
    );

  return (
    <div className="flex min-w-[165px] flex-1 flex-col gap-1.5" ref={box}>
      <label className="text-xs font-semibold text-slate-700">{label}</label>
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="flex h-10 w-full items-center justify-between rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 hover:border-[#b9c2d3]"
        >
          <span className={selected.length ? '' : 'text-slate-400'}>
            {selected.length ? `${selected.length} selected` : 'Select...'}
          </span>
          <span className="text-xs text-slate-400">▾</span>
        </button>

        {open && (
          <div className="absolute z-20 mt-1 w-full rounded-lg border border-[#d5dae3] bg-white shadow-lg">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={`Search ${label.toLowerCase()}...`}
              className="w-full rounded-t-lg border-b border-[#e3e7ee] px-3 py-2 text-sm text-slate-800 outline-none"
            />
            <div className="max-h-56 overflow-y-auto py-1">
              {shown.length === 0 && (
                <p className="px-3 py-2 text-sm text-slate-500">No items found</p>
              )}
              {shown.map((o) => (
                <div
                  key={o.id}
                  onClick={() => toggle(o.id)}
                  className={`cursor-pointer px-3 py-2 text-sm ${
                    selected.includes(o.id)
                      ? 'bg-blue-50 font-medium text-blue-700'
                      : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {o.label}
                </div>
              ))}
            </div>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="w-full border-t border-[#e3e7ee] px-3 py-2 text-left text-sm text-blue-600"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Page ---------------- */
export default function ItemClosingPage() {
  const today = localIso(new Date());

  const [asOn, setAsOn] = useState(today);
  const [sel, setSel] = useState({ items: [], cats: [], locs: [] });
  const [applied, setApplied] = useState({ items: [], cats: [], locs: [] });
  const [facets, setFacets] = useState({ items: [], categories: [], locations: [] });
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({ closing_stock: 0, total_amount: 0 });
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    fetchReport(today, { items: [], cats: [], locs: [] })
      .then((r) =>
        setFacets({
          items: r.facets.items || [],
          categories: r.facets.categories || [],
          locations: r.facets.locations || [],
        })
      )
      .catch(() => {});
  }, [today]);

  const run = async (selection = sel) => {
    if (!asOn) {
      setError('As On Date zaroori hai.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const r = await fetchReport(asOn, selection);
      setRows(r.rows);
      setTotals(r.totals);
      setApplied(selection);
      setSearched(true);
    } catch (e) {
      setError(`Report load nahi ho saki: ${e.message}`);
    } finally {
      setLoading(false);
    }
  };

  const openPrint = () => {
    if (!searched) {
      setError('Pehle SEARCH karein, phir print karein.');
      return;
    }
    setError('');
    setPreview(true);
  };

  const labelOf = (list, id) =>
    (list.find((o) => String(o.id) === String(id)) || {}).label || id;

  const tags = [
    ...applied.items.map((id) => ({ k: 'Item', v: labelOf(facets.items, id), kind: 'items', id })),
    ...applied.cats.map((id) => ({ k: 'Category', v: labelOf(facets.categories, id), kind: 'cats', id })),
    ...applied.locs.map((id) => ({ k: 'Location', v: labelOf(facets.locations, id), kind: 'locs', id })),
  ];

  const removeTag = (t) => {
    const next = { ...applied, [t.kind]: applied[t.kind].filter((x) => x !== t.id) };
    setSel(next);
    run(next);
  };

  const downloadCsv = () => {
    const head = [
      'Seq No',
      'Location',
      'Name',
      'Item Description',
      'UOM',
      'Closing Stock',
      'Item Avg Rate',
      'Total Amount',
    ];

    const lines = rows.map((r, i) =>
      [
        i + 1,
        r.location,
        r.item,
        r.item_description,
        r.uom,
        r.closing_stock,
        r.item_avg_rate,
        r.total_amount,
      ]
        .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
        .join(',')
    );

    const blob = new Blob([[head.join(','), ...lines].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });

    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `item-closing-${asOn}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const dateCls =
    'h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800';

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">Item Closing Report</h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          <div className="flex min-w-[165px] flex-1 flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              As On Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={asOn}
              onChange={(e) => setAsOn(e.target.value)}
              className={dateCls}
            />
          </div>

          <MultiSelect
            label="Item Category"
            options={facets.categories}
            selected={sel.cats}
            onChange={(v) => setSel({ ...sel, cats: v })}
          />

          <MultiSelect
            label="Location"
            options={facets.locations}
            selected={sel.locs}
            onChange={(v) => setSel({ ...sel, locs: v })}
          />

          <MultiSelect
            label="Item"
            options={facets.items}
            selected={sel.items}
            onChange={(v) => setSel({ ...sel, items: v })}
          />

          <button
            type="button"
            onClick={() => run(sel)}
            disabled={loading}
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
            onClick={openPrint}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
            </svg>
            PRINT
          </button>
        </div>

        {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

        {!searched ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <p className="text-base font-semibold text-slate-800">Choose your filters to begin</p>
            <p className="mt-1 text-sm text-slate-500">
              Select As On Date and click Search to load closing stock.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {tags.map((t) => (
                <span
                  key={t.kind + t.id}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700"
                >
                  {t.k}: {t.v}
                  <button
                    type="button"
                    onClick={() => removeTag(t)}
                    className="text-slate-500 hover:text-slate-900"
                  >
                    ×
                  </button>
                </span>
              ))}
              <span className="ml-auto text-sm text-slate-600">
                Total Row Count: {rows.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[950px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    {['Seq No', 'Location', 'Name', 'Item Description', 'UOM'].map((h) => (
                      <th key={h} className="px-3 py-2.5 font-semibold">
                        {h}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-right font-semibold">Closing Stock</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Item Avg Rate</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Total Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-3 py-8 text-center text-slate-500">
                        Is date tak koi closing stock nahi mila.
                      </td>
                    </tr>
                  )}

                  {rows.map((r, i) => (
                    <tr key={`${r.product_id}-${r.location}-${i}`} className="border-t border-[#e3e7ee]">
                      <td className="px-3 py-2">{i + 1}</td>
                      <td className="px-3 py-2">{r.location}</td>
                      <td className="px-3 py-2">{r.item}</td>
                      <td className="px-3 py-2">{r.item_description}</td>
                      <td className="px-3 py-2">{r.uom}</td>
                      <td className="px-3 py-2 text-right">{money(r.closing_stock)}</td>
                      <td className="px-3 py-2 text-right">{money(r.item_avg_rate)}</td>
                      <td className="px-3 py-2 text-right">{money(r.total_amount)}</td>
                    </tr>
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold">
                      <td className="px-3 py-2.5" colSpan={5}>
                        Report Total:
                      </td>
                      <td className="px-3 py-2.5 text-right">{money(totals.closing_stock)}</td>
                      <td></td>
                      <td className="px-3 py-2.5 text-right">{money(totals.total_amount)}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-3 text-sm text-blue-600">
              <button type="button" onClick={downloadCsv} className="hover:underline">
                Download
              </button>
              {' | '}
              <button type="button" onClick={openPrint} className="hover:underline">
                Print
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026 <span className="font-semibold text-yellow-300">Golden Lake ERP</span>. All Rights Reserved.
      </div>

      {preview && (
        <PrintSheet
          rows={rows}
          totals={totals}
          asOn={asOn}
          applied={applied}
          facets={facets}
          onClose={() => setPreview(false)}
        />
      )}
    </div>
  );
}