"use client";

import { createPortal } from "react-dom";

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, name] of [[10000000, "Crore"], [100000, "Lac"], [1000, "Thousand"], [100, "Hundred"]]) {
    if (n >= size) {
      return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
    }
  }
  return "";
}

function amountInWords(value) {
  const [rupees, paisa] = Number(value || 0).toFixed(2).split(".").map(Number);
  const extra = paisa ? ` and ${words(paisa)} Paisa` : "";
  return `${words(rupees) || "Zero"} Pakistani Rupees${extra} Only.`;
}

// Screen preview and PDF both take their wording from here
function getLabels(voucher, isReceipt) {
  const party = ["Party", voucher.customer_name || "-"];
  return isReceipt
    ? {
        title: "Receipt Voucher",
        detail: "Receipt detail",
        total: "Total received",
        signature: "Payer's signature",
        rows: [party, ["Received From", voucher.credit_account || "-"], ["Deposit To", voucher.debit_account || "-"]],
      }
    : {
        title: "Payment Voucher",
        detail: "Payment detail",
        total: "Total paid",
        signature: "Receiver's signature",
        rows: [party, ["Paid To", voucher.debit_account || "-"], ["Paid From", voucher.credit_account || "-"]],
      };
}

async function downloadPdf(voucher, amount, date, isReceipt) {
  const labels = getLabels(voucher, isReceipt);
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const navy = "#1e3a8a";
  const tint = "#e3eeff";
  const dark = "#0f172a";
  const grey = "#64748b";

  const write = (text, x, y, { size = 10, color = dark, style = "normal", align = "left" } = {}) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(color);
    doc.text(text, x, y, { align });
  };
  const box = (x, y, w, h, color) => {
    doc.setFillColor(color);
    doc.rect(x, y, w, h, "F");
  };
  const wrap = (text, width) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    return doc.splitTextToSize(String(text || "-"), width);
  };

  box(15, 12, 180, 2, navy);
  write("Golden Lake ERP", 105, 22, { color: grey, style: "bold", align: "center" });
  write(labels.title, 105, 32, { size: 22, color: navy, style: "bold", align: "center" });
  box(98, 35, 14, 0.8, "#f59e0b");

  const panel = (x, title, rows) => {
    write(title, x + 4, 52, { color: navy, style: "bold" });
    let y = 60;
    rows.forEach(([label, value]) => {
      const lines = wrap(value, 52);
      write(label, x + 4, y, { color: grey, style: "bold" });
      write(lines, x + 32, y);
      y += lines.length * 4.5 + 2.5;
    });
    return y;
  };

  // measure first so both panels get the same height
  const left = [["Voucher No", voucher.journal_number], ["Entry Date", date], ["Status", voucher.status]];
  const right = [...labels.rows, ["Amount", amount]];
  const height = (rows) => rows.reduce((h, [, v]) => h + wrap(v, 52).length * 4.5 + 2.5, 18);
  const panelHeight = Math.max(height(left), height(right));
  box(15, 44, 89, panelHeight, tint);
  box(106, 44, 89, panelHeight, "#f8fafc");
  panel(15, "Voucher detail", left);
  panel(106, labels.detail, right);

  let y = 44 + panelHeight + 6;
  const remarks = wrap(voucher.description || "No remarks provided.", 170);
  box(15, y, 180, remarks.length * 4.5 + 12, tint);
  write("Remarks", 19, y + 6, { color: navy, style: "bold" });
  write(remarks, 19, y + 12);
  y += remarks.length * 4.5 + 18;

  box(15, y, 180, 13, navy);
  write(labels.total, 19, y + 8.3, { color: "#ffffff", style: "bold" });
  write(amount, 191, y + 8.5, { size: 14, color: "#ffffff", style: "bold", align: "right" });
  y += 19;

  const inWords = wrap(amountInWords(voucher.amount), 170);
  box(15, y, 1.2, inWords.length * 4.5 + 10, navy);
  write("Amount in words", 20, y + 5, { color: navy, style: "bold" });
  write(inWords, 20, y + 11, { style: "italic" });
  y += inWords.length * 4.5 + 38;

  ["Prepared by", "Authorized by", labels.signature].forEach((label, i) => {
    const x = 15 + i * 63;
    box(x, y, 54, 0.3, "#94a3b8");
    write(label, x + 27, y + 5, { size: 9, color: grey, align: "center" });
  });

  box(15, y + 12, 180, 10, navy);
  write(`Voucher # ${voucher.journal_number}`, 105, y + 18.3, { size: 9, color: "#ffffff", align: "center" });

  doc.save(`${voucher.journal_number}.pdf`);
}

function Panel({ title, rows, tinted }) {
  return (
    <div className={`p-5 ${tinted ? "bg-[#e3eeff]" : "bg-slate-50"}`}>
      <h3 className="mb-3 border-b border-slate-200 pb-2 text-sm font-bold text-[#1e3a8a]">{title}</h3>
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[110px_1fr] gap-2 py-1 text-sm">
          <span className="font-semibold text-slate-500">{label}</span>
          <span className="break-words text-slate-900">{value}</span>
        </div>
      ))}
    </div>
  );
}

export default function PaymentVoucherPreview({ voucher, onClose, isReceipt = false }) {
  const labels = getLabels(voucher, isReceipt);
  const amount = `PKR ${Number(voucher.amount || 0).toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const date = new Date(voucher.journal_date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  return createPortal(
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-slate-900/60 p-4">
      <div className="mx-auto mb-3 flex max-w-2xl justify-center gap-3">
        <button type="button" onClick={() => downloadPdf(voucher, amount, date, isReceipt).catch((err) => console.error(err))} className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          Download PDF
        </button>
        <button type="button" onClick={onClose} className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Close
        </button>
      </div>

      <article className="mx-auto max-w-2xl bg-white shadow-2xl">
        <div className="h-1.5 bg-gradient-to-r from-blue-900 to-blue-600" />

        <header className="border-b border-slate-200 px-8 py-6 text-center">
          <p className="text-sm font-bold text-slate-600">Golden Lake ERP</p>
          <h2 className="font-serif text-3xl font-bold text-[#1e3a8a]">{labels.title}</h2>
          <div className="mx-auto mt-2 h-0.5 w-12 bg-amber-500" />
        </header>

        <div className="space-y-5 px-8 py-6">
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200">
            <Panel
              tinted
              title="Voucher detail"
              rows={[["Voucher No", voucher.journal_number], ["Entry Date", date], ["Status", voucher.status]]}
            />
            <Panel
              title={labels.detail}
              rows={[...labels.rows, ["Amount", <strong key="a">{amount}</strong>]]}
            />
          </div>

          <div className="rounded-lg border border-blue-100 bg-[#e3eeff] p-4 text-sm">
            <p className="font-bold text-[#1e3a8a]">Remarks</p>
            <p className="mt-1 break-words text-slate-700">{voucher.description || "No remarks provided."}</p>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-[#1e3a8a] px-5 py-3 text-white">
            <span className="text-sm font-semibold">{labels.total}</span>
            <span className="text-xl font-bold">{amount}</span>
          </div>

          <div className="border-l-4 border-[#1e3a8a] bg-slate-50 px-4 py-3 text-sm">
            <p className="font-bold text-[#1e3a8a]">Amount in words</p>
            <p className="italic text-slate-700">{amountInWords(voucher.amount)}</p>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-14 text-center text-xs font-semibold text-slate-500">
            {["Prepared by", "Authorized by", labels.signature].map((label) => (
              <p key={label} className="border-t border-slate-300 pt-2">{label}</p>
            ))}
          </div>
        </div>

        <footer className="bg-[#1e3a8a] px-8 py-3 text-center text-xs text-white">
          Voucher # {voucher.journal_number}
        </footer>
      </article>
    </div>,
    document.body
  );
}