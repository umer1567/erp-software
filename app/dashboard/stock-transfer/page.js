"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const prettyDate = (iso) => {
  const [y, m, d] = String(iso || "").split("-");
  return y ? `${d}-${MONTHS[Number(m) - 1]}-${y}` : "";
};

const S = {
  page: { padding: 24, background: "#f1f5f9", minHeight: "100%" },
  wrap: { maxWidth: 1250, margin: "0 auto" },
  headRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap", marginBottom: 20 },
  title: { fontSize: 26, fontWeight: 700, color: "#0f172a", margin: 0 },
  sub: { fontSize: 13, color: "#64748b", marginTop: 4 },
  chipRow: { display: "flex", gap: 8, marginTop: 10 },
  chip: { border: "1px solid #bfdbfe", background: "#eff6ff", color: "#1d4ed8", borderRadius: 999, padding: "3px 10px", fontSize: 11, cursor: "pointer" },
  btnGhost: { height: 38, padding: "0 16px", border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", color: "#0f172a", fontSize: 14, cursor: "pointer" },
  btnAdd: { height: 38, padding: "0 16px", border: "none", borderRadius: 6, background: "#059669", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  stats: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 20 },
  stat: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, padding: "18px 20px" },
  statLabel: { fontSize: 13, color: "#475569" },
  statNum: { fontSize: 26, fontWeight: 700, marginTop: 6 },
  card: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" },
  cardHead: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "18px 20px" },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#0f172a" },
  cardSub: { fontSize: 12, color: "#64748b", marginTop: 2 },
  input: { height: 38, padding: "0 12px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 14, background: "#fff", boxSizing: "border-box" },
  th: { textAlign: "left", fontSize: 11, fontWeight: 700, color: "#475569", textTransform: "uppercase", padding: "12px 16px", background: "#f8fafc", borderTop: "1px solid #e2e8f0", borderBottom: "1px solid #e2e8f0", whiteSpace: "nowrap" },
  td: { padding: "14px 16px", fontSize: 13, color: "#0f172a", borderBottom: "1px solid #eef2f7" },
  link: { color: "#1d4ed8", fontWeight: 600, cursor: "pointer", background: "none", border: "none", padding: 0, fontSize: 13, textAlign: "left" },
  btnView: { height: 32, padding: "0 14px", border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", color: "#0f172a", cursor: "pointer", fontSize: 13 },
  btnEdit: { height: 32, padding: "0 14px", border: "none", borderRadius: 6, background: "#059669", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600 },
  badgePosted: { display: "inline-block", padding: "3px 10px", borderRadius: 999, background: "#dcfce7", color: "#15803d", fontSize: 11, fontWeight: 700, textTransform: "uppercase" },
  badgeCancelled: { display: "inline-block", padding: "3px 10px", borderRadius: 999, background: "#fee2e2", color: "#b91c1c", fontSize: 11, fontWeight: 700, textTransform: "uppercase" },
  foot: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "12px 20px", fontSize: 12, color: "#64748b" },
  pg: { height: 28, minWidth: 28, padding: "0 8px", border: "1px solid #e2e8f0", borderRadius: 6, background: "#fff", cursor: "pointer", fontSize: 12, color: "#475569" },
};

export default function StockTransferList() {
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [date, setDate] = useState("");
  const [status, setStatus] = useState("all");
  const [pageNo, setPageNo] = useState(1);
  const [perPage, setPerPage] = useState(50);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/stock-transfers");
      const j = await res.json();
      if (!res.ok || j.success === false) throw new Error(j.message || "Failed to load.");
      setRows(j.transfers || []);
    } catch (e) {
      console.error("Load transfers failed:", e);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const posted = rows.filter((r) => r.status === "posted").length;
    return { total: rows.length, posted, cancelled: rows.length - posted };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const text = `${r.reference_number} ${r.source_warehouse} ${r.destination_warehouse}`.toLowerCase();
      return (
        (!q || text.includes(q)) &&
        (!date || r.transfer_date === date) &&
        (status === "all" || r.status === status)
      );
    });
  }, [rows, search, date, status]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(pageNo, totalPages);
  const visible = filtered.slice((current - 1) * perPage, current * perPage);

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        <div style={S.headRow}>
          <div>
            <h1 style={S.title}>Stock Transfers</h1>
            <div style={S.sub}>Move stock between warehouses, view and edit transfers.</div>
            <div style={S.chipRow}>
              <span style={S.chip} onClick={() => router.push("/dashboard/stock")}>Running stock</span>
              <span style={S.chip} onClick={() => router.push("/dashboard/items-ledger")}>Product ledger</span>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" style={S.btnGhost} onClick={load}>↻ Refresh</button>
            <button type="button" style={S.btnAdd} onClick={() => router.push("/dashboard/stock-transfer/new")}>
              + Create Stock Transfer
            </button>
          </div>
        </div>

        <div style={S.stats}>
          <div style={S.stat}>
            <div style={S.statLabel}>Total Transfers</div>
            <div style={{ ...S.statNum, color: "#0f172a" }}>{counts.total}</div>
          </div>
          <div style={S.stat}>
            <div style={S.statLabel}>Posted Transfers</div>
            <div style={{ ...S.statNum, color: "#16a34a" }}>{counts.posted}</div>
          </div>
          <div style={S.stat}>
            <div style={S.statLabel}>Cancelled Transfers</div>
            <div style={{ ...S.statNum, color: "#dc2626" }}>{counts.cancelled}</div>
          </div>
        </div>

        <div style={S.card}>
          <div style={S.cardHead}>
            <div>
              <div style={S.cardTitle}>Stock Transfer History</div>
              <div style={S.cardSub}>View and manage stock transfers.</div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <input
                style={{ ...S.input, width: 260 }}
                placeholder="Search reference, warehouse..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPageNo(1); }}
              />
              <input
                type="date"
                style={S.input}
                value={date}
                onChange={(e) => { setDate(e.target.value); setPageNo(1); }}
              />
              <select
                style={S.input}
                value={status}
                onChange={(e) => { setStatus(e.target.value); setPageNo(1); }}
              >
                <option value="all">All Statuses</option>
                <option value="posted">Posted</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 860 }}>
              <thead>
                <tr>
                  <th style={S.th}>Reference No</th>
                  <th style={S.th}>Transfer Date</th>
                  <th style={S.th}>Source Warehouse</th>
                  <th style={S.th}>Destination Warehouse</th>
                  <th style={S.th}>Status</th>
                  <th style={{ ...S.th, textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr><td colSpan={6} style={{ ...S.td, textAlign: "center", color: "#64748b" }}>Loading...</td></tr>
                )}
                {!loading && error && (
                  <tr><td colSpan={6} style={{ ...S.td, textAlign: "center", color: "#b91c1c" }}>{error}</td></tr>
                )}
                {!loading && !error && visible.length === 0 && (
                  <tr><td colSpan={6} style={{ ...S.td, textAlign: "center", color: "#94a3b8", padding: 40 }}>No transfers found.</td></tr>
                )}
                {visible.map((r) => {
                  const isPosted = r.status === "posted";
                  return (
                    <tr key={`${r.transfer_id}-${r.destination_id}`}>
                      <td style={S.td}>
                        <button
                          type="button"
                          style={S.link}
                          onClick={() => router.push(`/dashboard/stock-transfer/view/${r.transfer_id}`)}
                        >
                          {r.reference_number}
                        </button>
                      </td>
                      <td style={S.td}>{prettyDate(r.transfer_date)}</td>
                      <td style={S.td}>{r.source_warehouse}</td>
                      <td style={S.td}>{r.destination_warehouse}</td>
                      <td style={S.td}>
                        <span style={isPosted ? S.badgePosted : S.badgeCancelled}>
                          {isPosted ? "Posted" : "Cancelled"}
                        </span>
                      </td>
                      <td style={{ ...S.td, textAlign: "right" }}>
                        <div style={{ display: "inline-flex", gap: 8 }}>
                          <button
                            type="button"
                            style={S.btnView}
                            onClick={() => router.push(`/dashboard/stock-transfer/view/${r.transfer_id}`)}
                          >
                            View
                          </button>
                          {isPosted && (
                            <button
                              type="button"
                              style={S.btnEdit}
                              onClick={() => router.push(`/dashboard/stock-transfer/edit/${r.transfer_id}`)}
                            >
                              Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={S.foot}>
            <span>Showing {visible.length} of {total} transfers</span>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <button style={S.pg} disabled={current === 1} onClick={() => setPageNo(current - 1)}>‹ Prev</button>
              <span>Page {current} of {totalPages}</span>
              <button style={S.pg} disabled={current === totalPages} onClick={() => setPageNo(current + 1)}>Next ›</button>
              <select
                style={{ ...S.pg, marginLeft: 8 }}
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPageNo(1); }}
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>{n} / page</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}