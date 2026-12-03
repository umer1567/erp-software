'use client';

import Link from 'next/link';

// Jab bhi nayi purchase report banegi, uski ek line yahan add hogi.
const REPORTS = [
  // { title: 'Purchase Summary', href: '/dashboard/purchase-summary-report', desc: 'Supplier wise purchase summary' },
];

export default function PurchaseReportsPage() {
  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">Purchase Reports</h1>

        {REPORTS.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <p className="text-base font-semibold text-slate-800">Purchase reports yahan aayengi</p>
            <p className="mt-1 text-sm text-slate-500">
              Abhi koi report add nahi hui.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {REPORTS.map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className="rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4 hover:border-blue-300 hover:bg-white"
              >
                <div className="font-semibold text-blue-900">{r.title}</div>
                <div className="mt-1 text-sm text-slate-500">{r.desc}</div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026 <span className="font-semibold text-yellow-300">Golden Lake ERP</span>. All Rights Reserved.
      </div>
    </div>
  );
}