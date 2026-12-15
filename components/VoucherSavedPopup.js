"use client";

import { CheckCircle2, Plus, Printer } from "lucide-react";

function Detail({ label, value, wide }) {
  return (
    <div className={`border-l-4 border-blue-600 bg-slate-50 px-3 py-2 ${wide ? "col-span-2" : ""}`}>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 break-words text-sm font-semibold text-slate-900">{value || "-"}</p>
    </div>
  );
}

export default function VoucherSavedPopup({ voucher, isPayment, onPrint, onClose, onCreateAnother }) {
  const kind = isPayment ? "Payment" : "Receipt";
  const amount = `PKR ${Number(voucher.amount || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const date = new Date(voucher.journal_date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 p-4">
      <div role="dialog" aria-modal="true" aria-label={`${kind} saved`} className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="bg-emerald-600 px-6 py-5 text-center text-white">
          <CheckCircle2 size={44} className="mx-auto" />
          <h2 className="mt-2 text-xl font-bold">{kind} saved</h2>
          <p className="text-sm text-emerald-50">Voucher {voucher.journal_number}</p>
        </div>

        <div className="grid grid-cols-2 gap-3 overflow-y-auto p-5">
          <Detail label="Entry date" value={date} />
          <Detail label="Amount" value={amount} />
          <Detail label={isPayment ? "Paid to" : "Received from"} value={voucher.party_label} wide />
          <Detail
            label={isPayment ? "Paid from" : "Deposit to"}
            value={isPayment ? voucher.credit_account : voucher.debit_account}
            wide
          />
          {voucher.reference_number && <Detail label="Reference number" value={voucher.reference_number} wide />}
        </div>

        <div className="flex flex-wrap gap-3 border-t border-slate-100 p-4">
          <button type="button" onClick={onPrint} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-amber-500">
            <Printer size={16} />
            View / print
          </button>
          <button type="button" onClick={onCreateAnother} className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            <Plus size={16} />
            Create another
          </button>
          <button type="button" onClick={onClose} className="w-full rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}