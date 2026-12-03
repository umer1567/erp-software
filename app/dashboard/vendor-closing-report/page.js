"use client";
// app/dashboard/vendor-closing-report/page.js

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

const COMPANY = "Golden Lake ERP";
const PRINTED_BY = "admin";

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const today = () => new Date().toLocaleDateString("en-CA");

const longDate = (d) =>
  d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/* ---------------- Print preview (Daily Sales style) ---------------- */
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

function PrintSheet({ rows, total, asOn, locName, zeroAllow, onClose }) {
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);

  return createPortal(
    <div className="ic-portal">
      <style>{PRINT_CSS}</style>

      <div className="pv-bar no-print">
        <button type="button" className="pv-btn s" onClick={() => window.print()}>Print</button>
        <button type="button" className="pv-btn p" onClick={onClose}>Close</button>
      </div>

      <div className="pv-sheet">
        <div className="pv-bar2" />
        <div className="pv-in">
          <div className="pv-top">
            <div className="pv-co">{COMPANY}</div>
            <div className="pv-ttl">
              <h1>Vendor Closing Report</h1>
              <i className="pv-line" />
              <span className="pv-pill">PURCHASE REPORT</span>
            </div>
            <div className="pv-meta">
              <div>Printed by: {PRINTED_BY}</div>
              <div>Print Date: {longDate(new Date())}</div>
            </div>
          </div>

          <div className="pv-boxes">
            <div className="pv-box">
              <div className="pv-bh">Report Period:</div>
              <div className="pv-bb">
                <div className="pv-kv"><span>As On Date:</span><b>{longDate(new Date(`${asOn}T00:00:00`))}</b></div>
                <div className="pv-kv"><span>Location:</span><b>{locName}</b></div>
                <div className="pv-kv"><span>Zero Allow:</span><b>{zeroAllow ? "Yes" : "No"}</b></div>
              </div>
            </div>
            <div className="pv-box">
              <div className="pv-bh">Summary:</div>
              <div className="pv-bb">
                <div className="pv-kv"><span>Total Rows:</span><b>{rows.length}</b></div>
                <div className="pv-kv"><span>Vendors:</span><b>{new Set(rows.map((r) => r.entity_id)).size}</b></div>
                <div className="pv-kv"><span>Total Balance:</span><b>{fmt(total)}</b></div>
              </div>
            </div>
          </div>

          <div className="pv-sec">VENDOR CLOSING DETAIL</div>

          <table className="pv-t">
            <thead>
              <tr>
                <th>VENDORS TYPE</th>
                <th>ACCOUNT NUMBER</th>
                <th>VENDOR NAME</th>
                <th>CITY</th>
                <th className="r">CLOSING BALANCE</th>
                <th className="r">ENTITY ID</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.vendor_type}</td>
                  <td>{r.account_number}</td>
                  <td>{r.vendor_name}</td>
                  <td>{r.city}</td>
                  <td className="r">{fmt(r.closing_balance)}</td>
                  <td className="r">{r.entity_id}</td>
                </tr>
              ))}
              <tr className="gt">
                <td colSpan={4}>Report Total:</td>
                <td className="r">{fmt(total)}</td>
                <td></td>
              </tr>
            </tbody>
          </table>

          <div className="pv-foot">{COMPANY} — Vendor Closing Report</div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ---------------- Page ---------------- */
export default function VendorClosingReportPage() {
  const [asOn, setAsOn] = useState(today());
  const [location, setLocation] = useState("");
  const [zeroAllow, setZeroAllow] = useState(false);
  const [locations, setLocations] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    fetch("/api/reports/vendor-closing?list=filters")
      .then((r) => r.json())
      .then((d) => d.success && setLocations(d.locations || []))
      .catch(() => {});
  }, []);

  const search = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ asOn, zeroAllow: String(zeroAllow) });
      if (location) qs.set("location", location);
      const d = await (await fetch(`/api/reports/vendor-closing?${qs}`)).json();
      setRows(d.success ? d.rows : []);
    } finally {
      setLoading(false);
    }
  };

  const total = useMemo(
    () => rows.reduce((s, r) => s + Number(r.closing_balance || 0), 0),
    [rows]
  );

  const locName =
    locations.find((l) => String(l.id) === String(location))?.name || "All";

  const openPreview = () => rows.length && setShowPreview(true);

  const downloadCsv = () => {
    if (!rows.length) return;
    const head = ["Vendors Type", "Account Number", "Vendor Name", "City", "Closing Balance", "Entity Id"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [head.map(esc).join(",")].concat(
      rows.map((r) =>
        [r.vendor_type, r.account_number, r.vendor_name, r.city, r.closing_balance, r.entity_id]
          .map(esc)
          .join(",")
      )
    );
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `vendor-closing-${asOn}.csv`;
    a.click();
  };

  const th = "text-left p-3 font-semibold text-gray-700";

  return (
    <div className="p-6">
      <div className="bg-white rounded-2xl shadow p-6">
        <h1 className="text-2xl font-bold mb-5">Vendor Closing Report</h1>

        <div className="flex flex-wrap items-end gap-4 bg-white border border-gray-200 rounded-xl p-4 mb-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              As on Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={asOn}
              onChange={(e) => setAsOn(e.target.value)}
              className="border border-gray-300 bg-white rounded-lg px-4 py-2.5 w-[200px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Location</label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="border border-gray-300 bg-white rounded-lg px-4 py-2.5 w-[200px]"
            >
              <option value="">Select...</option>
              {locations.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 text-sm pb-3">
            <input type="checkbox" checked={zeroAllow} onChange={(e) => setZeroAllow(e.target.checked)} />
            Zero Allow
          </label>

          <button
            onClick={search}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-6 py-2.5 rounded-lg font-semibold"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />
            </svg>
            {loading ? "LOADING..." : "SEARCH"}
          </button>

          <button
            onClick={openPreview}
            disabled={!rows.length}
            className="flex items-center gap-2 bg-white border border-gray-300 hover:bg-gray-50 px-6 py-2.5 rounded-lg font-semibold disabled:opacity-40"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2" />
              <rect x="6" y="14" width="12" height="7" />
            </svg>
            PRINT
          </button>
        </div>

        <div className="text-right text-sm text-gray-600 mb-2">Total Row Count {rows.length}</div>

        <div className="overflow-x-auto border border-gray-200 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className={th}>Vendors Type</th>
                <th className={th}>Account Number</th>
                <th className={th}>Vendor Name</th>
                <th className={th}>City</th>
                <th className={th + " text-right"}>Closing Balance</th>
                <th className={th + " text-right"}>Entity Id</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t border-gray-200">
                  <td className="p-3">{r.vendor_type}</td>
                  <td className="p-3">{r.account_number}</td>
                  <td className="p-3 text-blue-600">{r.vendor_name}</td>
                  <td className="p-3">{r.city}</td>
                  <td className="p-3 text-right">{fmt(r.closing_balance)}</td>
                  <td className="p-3 text-right">{r.entity_id}</td>
                </tr>
              ))}
              {rows.length > 0 && (
                <tr className="border-t border-gray-200 bg-slate-50 font-bold">
                  <td className="p-3" colSpan={4}>Report Total:</td>
                  <td className="p-3 text-right">{fmt(total)}</td>
                  <td />
                </tr>
              )}
              {!rows.length && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-gray-400">
                    Koi data nahi. SEARCH dabayen.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {rows.length > 0 && (
          <div className="mt-4 text-sm text-blue-600">
            <button onClick={downloadCsv} className="hover:underline">Download</button>
            {" | "}
            <button onClick={openPreview} className="hover:underline">Print</button>
          </div>
        )}
      </div>

      {/* Neeche nila footer bar (baqi reports jaisa) */}
      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026 <span className="font-semibold text-yellow-300">Golden Lake ERP</span>. All Rights Reserved.
      </div>

      {showPreview && (
        <PrintSheet
          rows={rows}
          total={total}
          asOn={asOn}
          locName={locName}
          zeroAllow={zeroAllow}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
}