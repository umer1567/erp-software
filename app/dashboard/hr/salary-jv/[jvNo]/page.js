"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const day = (d) => (d ? String(d).slice(0, 10) : "-");

function Crumb({ current }) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full font-medium">
        Dashboard
      </span>
      <span>›</span>
      <span>HR &amp; Payroll</span>
      <span>›</span>
      <span className="font-semibold text-gray-800">{current}</span>
    </div>
  );
}

function Footer() {
  return (
    <div className="mt-5 bg-blue-800 text-white text-center text-sm py-3 rounded-lg">
      © 2026 <span className="text-yellow-300 font-semibold">Golden Lake ERP</span>.
      All Rights Reserved.
    </div>
  );
}

/* ===================== PRINT PREVIEW ===================== */
function JVPrintPreview({ data, onClose }) {
  const emps = data.employees || [];
  const lines = data.lines || [];
  const sum = (arr, key) => arr.reduce((s, x) => s + Number(x[key] || 0), 0);

  const totGross = sum(emps, "gross_amount");
  const totLoan = sum(emps, "loan_deduction");
  const totAdv = sum(emps, "advance_deduction");
  const totNet = sum(emps, "net_amount");
  const totalDebit = sum(lines, "debit");
  const totalCredit = sum(lines, "credit");

  const printDate = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const Row = ({ label, value }) => (
    <div className="flex px-4 py-1.5 text-sm">
      <span className="w-40 shrink-0 text-gray-500">{label}</span>
      <span className="font-semibold text-gray-900">
        {value === null || value === undefined || value === "" ? "-" : value}
      </span>
    </div>
  );

  const Box = ({ title, children }) => (
    <div className="overflow-hidden rounded-lg border border-blue-100">
      <div
        className="bg-blue-50 px-4 py-3 font-bold text-[#1e3a8a]"
        style={{ fontFamily: "Georgia, serif" }}
      >
        {title}
      </div>
      <div className="py-2">{children}</div>
    </div>
  );

  const Divider = ({ text }) => (
    <div className="mt-6 flex items-center gap-3">
      <span className="text-[11px] font-semibold tracking-[0.3em] text-blue-700">
        {text}
      </span>
      <div className="h-px flex-1 bg-blue-100" />
    </div>
  );

  const th = "px-3 py-2";
  const headRow =
    "border-b-2 border-gray-200 bg-blue-50 text-[11px] uppercase text-[#1e3a8a]";
  const totalRow =
    "border-y-2 border-blue-200 bg-blue-50 font-bold text-[#1e3a8a]";

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body * { visibility: hidden; }
          #print-area, #print-area * { visibility: visible; }
          #print-area { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>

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

      <div
        id="print-area"
        className="mx-auto mb-8 max-w-[1000px] border-t-4 border-blue-600 bg-white p-8 shadow print:shadow-none"
        style={{ fontFamily: "Arial, sans-serif" }}
      >
        <div className="relative border-b border-gray-200 pb-4">
          <div
            className="absolute left-0 top-1 text-lg font-bold text-[#1e3a8a]"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Golden Lake ERP
          </div>

          <div className="text-center">
            <h1
              className="text-3xl font-bold text-[#1e3a8a]"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Salary JV Details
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

        <div className="mt-5 grid grid-cols-2 gap-5">
          <Box title="Voucher:">
            <Row label="Voucher No:" value={data.jv.jvNo} />
            <Row label="Date:" value={day(data.jv.jvDate)} />
            <Row label="From Date:" value={day(data.jv.fromDate)} />
            <Row label="To Date:" value={day(data.jv.toDate)} />
          </Box>

          <Box title="Summary:">
            <Row label="Employees:" value={emps.length} />
            <Row label="Total Gross:" value={fmt(totGross)} />
            <Row label="Total Deductions:" value={fmt(totLoan + totAdv)} />
            <Row label="Total Net:" value={fmt(totNet)} />
          </Box>
        </div>

        <Divider text="EMPLOYEE DETAIL" />

        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className={headRow}>
              <th className={`${th} text-left`}>#</th>
              <th className={`${th} text-left`}>Employee</th>
              <th className={`${th} text-right`}>Gross Amount</th>
              <th className={`${th} text-right`}>Loan</th>
              <th className={`${th} text-right`}>Advance</th>
              <th className={`${th} text-right`}>Net Amount</th>
            </tr>
          </thead>
          <tbody>
            {emps.map((e, i) => (
              <tr key={e.id || e.employee_id || i} className="border-b border-gray-100">
                <td className={th}>{i + 1}</td>
                <td className={`${th} font-medium`}>{e.employee_name}</td>
                <td className={`${th} text-right`}>{fmt(e.gross_amount)}</td>
                <td className={`${th} text-right`}>{fmt(e.loan_deduction)}</td>
                <td className={`${th} text-right`}>{fmt(e.advance_deduction)}</td>
                <td className={`${th} text-right font-semibold`}>
                  {fmt(e.net_amount)}
                </td>
              </tr>
            ))}
            <tr className={totalRow}>
              <td colSpan={2} className={th}>Report Total</td>
              <td className={`${th} text-right`}>{fmt(totGross)}</td>
              <td className={`${th} text-right`}>{fmt(totLoan)}</td>
              <td className={`${th} text-right`}>{fmt(totAdv)}</td>
              <td className={`${th} text-right`}>{fmt(totNet)}</td>
            </tr>
          </tbody>
        </table>

        {lines.length > 0 && (
          <>
            <Divider text="ACCOUNTING ENTRIES" />
            <table className="mt-2 w-full border-collapse text-sm">
              <thead>
                <tr className={headRow}>
                  <th className={`${th} text-left`}>Account</th>
                  <th className={`${th} text-left`}>Employee</th>
                  <th className={`${th} text-right`}>Debit</th>
                  <th className={`${th} text-right`}>Credit</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className={th}>
                      {l.account_code} - {l.account_name}
                    </td>
                    <td className={th}>{l.entity_name}</td>
                    <td className={`${th} text-right`}>{fmt(l.debit)}</td>
                    <td className={`${th} text-right`}>{fmt(l.credit)}</td>
                  </tr>
                ))}
                <tr className={totalRow}>
                  <td colSpan={2} className={th}>Total</td>
                  <td className={`${th} text-right`}>{fmt(totalDebit)}</td>
                  <td className={`${th} text-right`}>{fmt(totalCredit)}</td>
                </tr>
              </tbody>
            </table>
          </>
        )}

        <div className="mt-6 text-center text-[11px] text-gray-400">
          Golden Lake ERP — Salary JV Details
        </div>
      </div>
    </div>
  );
}

/* ===================== VIEW PAGE ===================== */
export default function SalaryJVDetail() {
  const params = useParams();
  const jvNo = params.jvNo || params.jv_no || Object.values(params)[0];
  const router = useRouter();

  const [screen, setScreen] = useState("view");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadVoucher() {
      try {
        setData(null);
        setError("");

        const response = await fetch(
          `/api/hr/attendance/generate-jv?jv_no=${encodeURIComponent(jvNo)}`,
          { cache: "no-store" }
        );
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Voucher load nahi hua.");
        }

        setData(result);
      } catch (err) {
        setError(err.message);
      }
    }

    if (jvNo) loadVoucher();
  }, [jvNo]);

  if (error) return <div className="p-6 text-red-600">{error}</div>;
  if (!data) return <div className="p-6">Salary JV Loading...</div>;

  if (screen === "print") {
    return <JVPrintPreview data={data} onClose={() => setScreen("view")} />;
  }

  const emps = data.employees || [];
  const lines = data.lines || [];
  const sum = (arr, key) => arr.reduce((s, x) => s + Number(x[key] || 0), 0);

  const totGross = sum(emps, "gross_amount");
  const totLoan = sum(emps, "loan_deduction");
  const totAdv = sum(emps, "advance_deduction");
  const totNet = sum(emps, "net_amount");
  const totalDebit = sum(lines, "debit");
  const totalCredit = sum(lines, "credit");

  const fields = [
    { label: "Voucher No", value: data.jv.jvNo },
    { label: "Date", value: day(data.jv.jvDate) },
    { label: "From Date", value: day(data.jv.fromDate) },
    { label: "To Date", value: day(data.jv.toDate) },
    { label: "Employees", value: emps.length },
    { label: "Total Gross", value: fmt(totGross) },
    { label: "Total Deductions", value: fmt(totLoan + totAdv) },
    { label: "Total Net", value: fmt(totNet) },
  ];

  const th = "p-3";

  return (
    <div className="bg-slate-50 min-h-screen">
      <div className="max-w-7xl mx-auto px-6 py-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <Crumb current="Salary JV" />
            <h1 className="text-2xl font-bold text-gray-900 mt-2">Salary JV</h1>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setScreen("print")}
              className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2 rounded-lg text-sm font-medium"
            >
              Print
            </button>
            <button
              onClick={() => router.push("/dashboard/hr/salary-jv")}
              className="bg-white border px-5 py-2 rounded-lg text-sm font-medium"
            >
              Close
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow border-l-4 border-blue-700 p-6">
          <div className="flex items-center justify-between pb-3 border-b mb-5">
            <h2 className="text-xl font-semibold text-blue-800">
              Salary JV Details
            </h2>
            <div className="font-bold text-blue-800">Golden Lake ERP</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
            {fields.map((f) => (
              <div key={f.label}>
                <div className="text-sm font-semibold text-gray-800 mb-1">
                  {f.label}
                </div>
                <div className="min-h-11 border border-gray-300 rounded-lg px-3 py-3 text-sm bg-white">
                  {f.value === "" || f.value === null || f.value === undefined
                    ? "-"
                    : f.value}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 mb-3 border-b pb-1 text-base font-semibold text-gray-900">
            Employee Details
          </div>

          <div className="border rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-blue-700 text-white">
                  <th className={`${th} text-left`}>#</th>
                  <th className={`${th} text-left`}>Employee</th>
                  <th className={`${th} text-right`}>Gross Amount</th>
                  <th className={`${th} text-right`}>Loan</th>
                  <th className={`${th} text-right`}>Advance</th>
                  <th className={`${th} text-right`}>Net Amount</th>
                </tr>
              </thead>
              <tbody>
                {emps.map((e, i) => (
                  <tr key={e.id || e.employee_id || i} className="border-t hover:bg-blue-50">
                    <td className={th}>{i + 1}</td>
                    <td className={`${th} font-medium`}>{e.employee_name}</td>
                    <td className={`${th} text-right`}>{fmt(e.gross_amount)}</td>
                    <td className={`${th} text-right`}>{fmt(e.loan_deduction)}</td>
                    <td className={`${th} text-right`}>{fmt(e.advance_deduction)}</td>
                    <td className={`${th} text-right font-semibold`}>
                      {fmt(e.net_amount)}
                    </td>
                  </tr>
                ))}
                <tr className="border-t-2 bg-blue-50 font-bold text-blue-800">
                  <td colSpan={2} className={th}>Total</td>
                  <td className={`${th} text-right`}>{fmt(totGross)}</td>
                  <td className={`${th} text-right`}>{fmt(totLoan)}</td>
                  <td className={`${th} text-right`}>{fmt(totAdv)}</td>
                  <td className={`${th} text-right`}>{fmt(totNet)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-6 mb-3 border-b pb-1 text-base font-semibold text-gray-900">
            Accounting Entries
          </div>

          {lines.length === 0 ? (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-700">
              Is voucher ki accounting entries nahi milin.
            </p>
          ) : (
            <div className="border rounded-xl overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-blue-700 text-white">
                    <th className={`${th} text-left`}>Account</th>
                    <th className={`${th} text-left`}>Employee</th>
                    <th className={`${th} text-right`}>Debit</th>
                    <th className={`${th} text-right`}>Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={i} className="border-t hover:bg-blue-50">
                      <td className={th}>
                        {l.account_code} - {l.account_name}
                      </td>
                      <td className={th}>{l.entity_name}</td>
                      <td className={`${th} text-right`}>{fmt(l.debit)}</td>
                      <td className={`${th} text-right`}>{fmt(l.credit)}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 bg-blue-50 font-bold text-blue-800">
                    <td colSpan={2} className={th}>Total</td>
                    <td className={`${th} text-right`}>{fmt(totalDebit)}</td>
                    <td className={`${th} text-right`}>{fmt(totalCredit)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        <Footer />
      </div>
    </div>
  );
}