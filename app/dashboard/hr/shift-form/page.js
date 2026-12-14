'use client';
import { useEffect, useState } from 'react';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const emptyForm = { shiftName: '', days: [], timeIn: '', timeOut: '', lateIn: '', lateOut: '' };

const to12 = (t) => {
  if (!t) return '-';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};

const Req = () => <span className="ml-0.5 text-red-500">*</span>;

/* ===================== PRINT PREVIEW (Daily Sales Report style) ===================== */
function ShiftPrintPreview({ rows = [], onClose }) {
  const printDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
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
        className="mx-auto mb-8 max-w-[1240px] border-t-4 border-blue-600 bg-white p-8 shadow print:shadow-none"
        style={{ fontFamily: 'Arial, sans-serif' }}
      >
        {/* Header */}
        <div className="relative border-b border-gray-200 pb-4">
          <div
            className="absolute left-0 top-1 text-lg font-bold text-[#1e3a8a]"
            style={{ fontFamily: 'Georgia, serif' }}
          >
            Golden Lake ERP
          </div>

          <div className="text-center">
            <h1
              className="text-3xl font-bold text-[#1e3a8a]"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              Shift Report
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
              style={{ fontFamily: 'Georgia, serif' }}
            >
              Report Period:
            </div>
            <div className="space-y-2 p-4 text-sm">
              <div className="flex">
                <span className="w-36 text-gray-500">Module:</span>
                <b>HR &amp; Payroll</b>
              </div>
              <div className="flex">
                <span className="w-36 text-gray-500">Report:</span>
                <b>All Shifts</b>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-blue-100">
            <div
              className="bg-blue-50 px-4 py-3 font-bold text-[#1e3a8a]"
              style={{ fontFamily: 'Georgia, serif' }}
            >
              Summary:
            </div>
            <div className="space-y-2 p-4 text-sm">
              <div className="flex">
                <span className="w-36 text-gray-500">Total Shifts:</span>
                <b>{rows.length}</b>
              </div>
            </div>
          </div>
        </div>

        {/* Detail */}
        <div className="mt-6 flex items-center gap-3">
          <span className="text-[11px] font-semibold tracking-[0.3em] text-blue-700">
            SHIFT DETAIL
          </span>
          <div className="h-px flex-1 bg-blue-100" />
        </div>

        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-gray-200 bg-blue-50 text-left text-[11px] uppercase text-[#1e3a8a]">
              <th className="px-3 py-2">Shift Name</th>
              <th className="px-3 py-2">Days</th>
              <th className="px-3 py-2">Time In</th>
              <th className="px-3 py-2">Time Out</th>
              <th className="px-3 py-2">Late In</th>
              <th className="px-3 py-2">Late Out</th>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-6 text-center text-gray-400">
                  No shifts found.
                </td>
              </tr>
            )}

            {rows.map((s) => (
              <tr key={s.id} className="border-b border-gray-100">
                <td className="px-3 py-2 font-medium">{s.shiftName}</td>
                <td className="px-3 py-2">{s.days.split(',').join(', ')}</td>
                <td className="px-3 py-2">{to12(s.timeIn)}</td>
                <td className="px-3 py-2">{to12(s.timeOut)}</td>
                <td className="px-3 py-2">{to12(s.lateIn)}</td>
                <td className="px-3 py-2">{to12(s.lateOut)}</td>
              </tr>
            ))}

            <tr className="border-y-2 border-blue-200 bg-blue-50 font-bold text-[#1e3a8a]">
              <td className="px-3 py-2" colSpan={6}>
                Report Total: {rows.length} Shift(s)
              </td>
            </tr>
          </tbody>
        </table>

        <div className="mt-6 text-center text-[11px] text-gray-400">
          Golden Lake ERP — Shift Report
        </div>
      </div>
    </div>
  );
}

/* ===================== MAIN PAGE ===================== */
export default function ShiftFormPage() {
  const [form, setForm] = useState(emptyForm);
  const [shifts, setShifts] = useState([]);
  const [error, setError] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const load = async () => {
    try {
      const r = await fetch('/api/hr/shift');
      const d = await r.json();
      if (d.error) return setError(d.error);
      setShifts(d.shifts);
    } catch { setError('Could not load data.'); }
  };
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const toggleDay = (d) =>
    setForm({ ...form, days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d] });

  const save = async () => {
    setError('');
    const orderedDays = DAYS.filter((d) => form.days.includes(d));
    const res = await fetch('/api/hr/shift', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, days: orderedDays }),
    });
    const d = await res.json();
    if (!res.ok) return setError(d.error || 'Save failed.');
    setForm(emptyForm);
    load();
  };

  const remove = async (id) => {
    if (!confirm('Delete this shift?')) return;
    await fetch(`/api/hr/shift?id=${id}`, { method: 'DELETE' });
    load();
  };

  const cancel = () => { setForm(emptyForm); setError(''); };
  const blankForm = () => { cancel(); setTimeout(() => window.print(), 100); };

  const input = 'h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';
  const label = 'mb-1.5 block text-sm font-semibold text-slate-700';
  const outlineBtn = 'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50';

  if (showPreview) {
    return (
      <ShiftPrintPreview
        rows={shifts}
        onClose={() => setShowPreview(false)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 p-6 print:bg-white print:p-0">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">Dashboard</span>
            <span>&gt;</span><span>HR &amp; Payroll</span>
            <span>&gt;</span><span className="font-bold text-slate-800">Shift</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">Shift</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={save} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">+ Add</button>
          <button onClick={() => setShowPreview(true)} className={outlineBtn}>Print</button>
          <button onClick={blankForm} className={outlineBtn}>Blank Form</button>
        </div>
      </div>

      <div className="mb-4 hidden border-b pb-3 print:block">
        <h2 className="text-xl font-bold">Golden Lake ERP</h2>
        <p className="text-sm">Shift</p>
      </div>

      <div className="rounded-xl border border-slate-200 border-l-4 border-l-blue-700 bg-white shadow-sm">
        <div className="px-8 pt-6 pb-8">
          <div className="mb-5 flex items-center gap-3 border-b border-slate-200 pb-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            </span>
            <h2 className="text-lg font-bold text-blue-800">Shift Details</h2>
          </div>

          {error && <p className="mb-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-700 print:hidden">{error}</p>}

          <div className="grid gap-5 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className={label}>Shift Name<Req /></label>
              <input className={input} placeholder="Enter Shift Name" value={form.shiftName} onChange={set('shiftName')} />
            </div>
            <div className="md:col-span-4">
              <label className={label}>Days<Req /></label>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`rounded-lg border px-4 py-2 text-sm font-semibold ${
                      form.days.includes(d) ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div><label className={label}>Time In<Req /></label><input type="time" className={input} value={form.timeIn} onChange={set('timeIn')} /></div>
            <div><label className={label}>Time Out<Req /></label><input type="time" className={input} value={form.timeOut} onChange={set('timeOut')} /></div>
            <div><label className={label}>Late In</label><input type="time" className={input} value={form.lateIn} onChange={set('lateIn')} /></div>
            <div><label className={label}>Late Out</label><input type="time" className={input} value={form.lateOut} onChange={set('lateOut')} /></div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 rounded-b-xl border-t border-slate-200 bg-white px-8 py-4 print:hidden">
          <button onClick={cancel} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">&times; Cancel</button>
          <button onClick={save} className="rounded-lg bg-blue-800 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-900">Save</button>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left text-slate-700">
            <tr>
              {['Shift Name', 'Days', 'Time In', 'Time Out', 'Late In', 'Late Out'].map((h) => (
                <th key={h} className="px-4 py-3 font-semibold">{h}</th>
              ))}
              <th className="px-4 py-3 print:hidden"></th>
            </tr>
          </thead>
          <tbody>
            {shifts.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-6 text-center text-slate-500">No shifts saved yet. Fill the form and click Save.</td></tr>
            )}
            {shifts.map((s) => (
              <tr key={s.id} className="border-t border-slate-100">
                <td className="px-4 py-2.5 font-medium">{s.shiftName}</td>
                <td className="px-4 py-2.5">{s.days.split(',').join(', ')}</td>
                <td className="px-4 py-2.5">{to12(s.timeIn)}</td>
                <td className="px-4 py-2.5">{to12(s.timeOut)}</td>
                <td className="px-4 py-2.5">{to12(s.lateIn)}</td>
                <td className="px-4 py-2.5">{to12(s.lateOut)}</td>
                <td className="px-4 py-2.5 text-right print:hidden">
                  <button onClick={() => remove(s.id)} className="text-sm font-semibold text-red-600 hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}