"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const prettyDate = (iso) => {
  const [y, m, d] = String(iso || "").split("-");
  return y ? `${d} ${MONTHS[Number(m) - 1]} ${y}` : "";
};

const S = {
  page: { padding: 24, background: "#f1f5f9", minHeight: "100%" },
  wrap: { maxWidth: 1250, margin: "0 auto" },
  title: { fontSize: 26, fontWeight: 700, color: "#0f172a", margin: 0 },
  sub: { fontSize: 13, color: "#64748b", marginTop: 4, marginBottom: 20 },
  card: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12, overflow: "hidden" },
  cardHead: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "18px 20px", borderBottom: "1px solid #e2e8f0" },
  refTitle: { fontSize: 18, fontWeight: 700, color: "#0f172a" },
  refSub: { fontSize: 13, color: "#64748b", marginTop: 2 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 18, padding: "18px 20px" },
  label: { fontSize: 12, color: "#64748b", marginBottom: 4 },
  value: { fontSize: 15, fontWeight: 700, color: "#0f172a" },
  th: { textAlign: "left", fontSize: 13, fontWeight: 700, color: "#334155", padding: "12px 14px", background: "#f1f5f9" },
  td: { padding: "14px 14px", fontSize: 14, color: "#0f172a", borderBottom: "1px solid #f1f5f9" },
  btnPrint: { height: 38, padding: "0 18px", border: "none", borderRadius: 6, background: "#0f766e", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  btnEdit: { height: 38, padding: "0 18px", border: "none", borderRadius: 6, background: "#059669", color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  btnClose: { height: 38, padding: "0 18px", border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", color: "#0f172a", fontSize: 14, cursor: "pointer" },
  err: { background: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca", borderRadius: 6, padding: "8px 12px", fontSize: 13, margin: "0 20px 16px" },
  badgePosted: { display: "inline-block", padding: "3px 10px", borderRadius: 999, background: "#dcfce7", color: "#15803d", fontSize: 11, fontWeight: 700, textTransform: "uppercase" },
  badgeCancelled: { display: "inline-block", padding: "3px 10px", borderRadius: 999, background: "#fee2e2", color: "#b91c1c", fontSize: 11, fontWeight: 700, textTransform: "uppercase" },
};

export default function ViewStockTransfer() {
  const router = useRouter();
  const { id } = useParams();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [header, setHeader] = useState(null);
  const [lines, setLines] = useState([]);
  const [pdfBusy, setPdfBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/stock-transfers/${id}`);
        const j = await res.json();
        if (!res.ok || j.success === false)
          throw new Error(j.message || "Could not load the transfer.");
        setHeader(j.transfer);
        setLines(
          j.lines.map((l) => ({
            product_name: l.product_name,
            to_warehouse_name: l.to_warehouse_name,
            packing: l.packing === "Packing" ? "Packing" : "Loose",
            boxes: l.boxes == null ? null : Number(l.boxes),
            qty: Number(l.quantity),
          }))
        );
      } catch (e) {
        console.error("Load view page failed:", e);
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const goBack = () => router.push("/dashboard/stock-transfer");

  const downloadPdf = async () => {
    if (!header) return;
    setPdfBusy(true);
    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF({ unit: "pt", format: "a4" });
      const statusText = header.status === "posted" ? "Posted" : "Cancelled";
      const total = lines.reduce((s, l) => s + l.qty, 0);

      doc.setFontSize(18);
      doc.text("Stock Transfer", 40, 50);

      doc.setFontSize(11);
      doc.text(`Reference No: ${header.reference_number}`, 40, 80);
      doc.text(`Transfer Date: ${prettyDate(header.transfer_date)}`, 40, 98);
      doc.text(`Source Warehouse: ${header.source_warehouse}`, 40, 116);
      doc.text(`Status: ${statusText}`, 40, 134);

      autoTable(doc, {
        startY: 155,
        head: [["Product", "Destination WH", "Packing", "Boxes", "Transfer Qty"]],
        body: lines.map((l) => [
          l.product_name,
          l.to_warehouse_name,
          l.packing,
          l.boxes ?? "-",
          l.qty.toFixed(2),
        ]),
        foot: [["", "", "", "Total Qty", total.toFixed(2)]], 
        styles: { fontSize: 10 },
        headStyles: { fillColor: [29, 78, 216] },
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42] },
        columnStyles: { 3: { halign: "right" }, 4: { halign: "right" } },
      });

      doc.setFontSize(9);
      doc.text(`Printed on: ${new Date().toLocaleString()}`, 40, doc.internal.pageSize.getHeight() - 30);

      doc.save(`Stock-Transfer-${header.reference_number}.pdf`);
    } catch (e) {
      console.error("PDF download failed:", e);
      setError("Could not create the PDF. Please make sure jspdf and jspdf-autotable are installed.");
    } finally {
      setPdfBusy(false);
    }
  };

  if (loading) {
    return (
      <div style={S.page}>
        <div style={S.wrap}>
          <div style={{ ...S.card, padding: 20 }}>Loading...</div>
        </div>
      </div>
    );
  }

  if (!header) {
    return (
      <div style={S.page}>
        <div style={S.wrap}>
          <h1 style={S.title}>Stock Transfers</h1>
          <div style={S.sub}>Transfer details</div>
          <div style={{ ...S.card, padding: 20 }}>
            <div style={{ ...S.err, margin: 0 }}>{error || "Transfer not found."}</div>
            <div style={{ marginTop: 16 }}>
              <button type="button" style={S.btnClose} onClick={goBack}>Close</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const isPosted = header.status === "posted";
  const totalQty = lines.reduce((s, l) => s + l.qty, 0);

  return (
    <div style={S.page}>
      <div style={S.wrap}>
        <h1 style={S.title}>Stock Transfers</h1>
        <div style={S.sub}>Move stock between warehouses, view and edit transfers.</div>

        <div style={S.card}>
          <div style={S.cardHead}>
            <div>
              <div style={S.refTitle}>{header.reference_number}</div>
              <div style={S.refSub}>Stock Transfer Details</div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                style={{ ...S.btnPrint, opacity: pdfBusy ? 0.6 : 1 }}
                disabled={pdfBusy}
                onClick={downloadPdf}
              >
                {pdfBusy ? "Preparing..." : "🖨 Print"}
              </button>
              {isPosted && (
                <button
                  type="button"
                  style={S.btnEdit}
                  onClick={() => router.push(`/dashboard/stock-transfer/edit/${id}`)}
                >
                  Edit
                </button>
              )}
              <button type="button" style={S.btnClose} onClick={goBack}>Close</button>
            </div>
          </div>

          <div style={S.grid}>
            <div>
              <div style={S.label}>Source Warehouse</div>
              <div style={S.value}>{header.source_warehouse}</div>
            </div>
            <div>
              <div style={S.label}>Transfer Date</div>
              <div style={S.value}>{prettyDate(header.transfer_date)}</div>
            </div>
            <div>
              <div style={S.label}>Status</div>
              <span style={isPosted ? S.badgePosted : S.badgeCancelled}>
                {isPosted ? "Posted" : "Cancelled"}
              </span>
            </div>
          </div>

          {error && <div style={S.err}>{error}</div>}

          <div style={{ padding: "0 20px 20px", overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 640 }}>
              <thead>
                <tr>
                  <th style={S.th}>Product</th>
                  <th style={S.th}>Destination WH</th>
                  <th style={S.th}>Packing</th>
                  <th style={{ ...S.th, textAlign: "right" }}>Boxes</th>
                  <th style={{ ...S.th, textAlign: "right" }}>Transfer Qty</th>
                </tr>
              </thead>
              <tbody>
                {lines.length === 0 && (
                  <tr><td colSpan={5} style={{ ...S.td, textAlign: "center", color: "#94a3b8", padding: 24 }}>No lines.</td></tr>
                )}
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td style={S.td}>{l.product_name}</td>
                    <td style={S.td}>{l.to_warehouse_name}</td>
                    <td style={S.td}>{l.packing}</td>
                    <td style={{ ...S.td, textAlign: "right" }}>{l.boxes ?? "—"}</td>
                    <td style={{ ...S.td, textAlign: "right" }}>{l.qty.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {lines.length > 0 && (
            <div style={{ borderTop: "1px solid #e2e8f0", padding: "16px 20px", display: "flex", justifyContent: "flex-end" }}>
              <div style={{ display: "flex", gap: 40, fontSize: 16, fontWeight: 700, color: "#0f172a" }}>
                <span>Total Qty</span>
                <span>{totalQty.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}