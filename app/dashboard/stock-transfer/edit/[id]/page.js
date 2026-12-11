
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const prettyDate = (iso) => {
  const [y, m, d] = String(iso).split("-");
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
};

const asList = (j, key) =>
  Array.isArray(j) ? j : j?.[key] || j?.data || j?.rows || [];

const S = {
  page: { padding: 24, background: "#f8fafc", minHeight: "100%" },
  crumb: { fontSize: 12, color: "#475569", fontWeight: 600 },
  title: { fontSize: 22, fontWeight: 700, margin: "2px 0 16px", color: "#0f172a" },
  card: { background: "#fff", border: "1px solid #e2e8f0", borderRadius: 8, padding: 16 },
  label: { display: "block", fontSize: 11, fontWeight: 700, color: "#334155", textTransform: "uppercase", marginBottom: 6 },
  input: { width: "100%", height: 38, padding: "0 10px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 14, boxSizing: "border-box", background: "#fff" },
  addBox: { background: "#eff6ff", borderLeft: "4px solid #1d4ed8", padding: 14, marginTop: 16, borderRadius: 4 },
  btn: { height: 38, padding: "0 18px", border: "none", borderRadius: 6, background: "#1d4ed8", color: "#fff", fontWeight: 600, cursor: "pointer" },
  btnBack: { height: 38, padding: "0 18px", border: "none", borderRadius: 6, background: "#dc2626", color: "#fff", fontWeight: 600, cursor: "pointer" },
  btnLight: { height: 38, padding: "0 14px", border: "1px solid #cbd5e1", borderRadius: 6, background: "#fff", cursor: "pointer" },
  th: { textAlign: "left", fontSize: 11, color: "#475569", textTransform: "uppercase", padding: "8px 10px", borderBottom: "1px solid #e2e8f0" },
  td: { padding: "8px 10px", fontSize: 14, borderBottom: "1px solid #f1f5f9" },
  err: { background: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca", borderRadius: 6, padding: "8px 12px", marginTop: 12, fontSize: 13 },
  badge: { background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#047857", borderRadius: 999, padding: "4px 12px", fontSize: 11, fontWeight: 700 },
  overlay: { position: "fixed", inset: 0, background: "rgba(15,23,42,0.55)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 },
  modal: { width: 420, maxWidth: "92vw", background: "#fff", borderRadius: 16, overflow: "hidden", boxShadow: "0 20px 50px rgba(0,0,0,0.3)" },
  modalTop: { background: "linear-gradient(135deg,#1d4ed8,#1e3a8a)", color: "#fff", textAlign: "center", padding: "24px 16px" },
  infoBox: { flex: 1, background: "#f8fafc", borderLeft: "3px solid #1d4ed8", borderRadius: 6, padding: "8px 12px" },
};

export default function EditStockTransfer() {
  const router = useRouter();
  const { id } = useParams();
  const productRef = useRef(null);

  const [warehouses, setWarehouses] = useState([]);
  const [products, setProducts] = useState([]);

  const [pageLoading, setPageLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [status, setStatus] = useState("");

  const [fromWh, setFromWh] = useState("");
  const [origFrom, setOrigFrom] = useState(""); // source warehouse when the page opened
  const [origQty, setOrigQty] = useState({}); // product_id -> qty this transfer already took out
  const [date, setDate] = useState("");
  const [reference, setReference] = useState("");

  const [productId, setProductId] = useState("");
  const [toWh, setToWh] = useState("");
  const [packing, setPacking] = useState("Loose");
  const [boxes, setBoxes] = useState("");
  const [qty, setQty] = useState("");
  const [available, setAvailable] = useState(null);

  const [lines, setLines] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);

  // load dropdowns and the transfer
  useEffect(() => {
    (async () => {
      try {
        const [w, p, t] = await Promise.all([
          fetch("/api/warehouses"),
          fetch("/api/products"),
          fetch(`/api/stock-transfers/${id}`),
        ]);
        setWarehouses(asList(await w.json(), "warehouses"));
        setProducts(asList(await p.json(), "products"));

        const j = await t.json();
        if (!t.ok || j.success === false)
          throw new Error(j.message || "Could not load the transfer.");

        const h = j.transfer;
        setStatus(h.status);
        setFromWh(String(h.from_warehouse_id));
        setOrigFrom(String(h.from_warehouse_id));
        setDate(h.transfer_date);
        setReference(h.reference_number);

        const loaded = j.lines.map((l, i) => ({
          key: `${l.product_id}-${l.to_warehouse_id}-${i}`,
          product_id: String(l.product_id),
          product_name: l.product_name,
          to_wh: String(l.to_warehouse_id),
          to_wh_name: l.to_warehouse_name,
          packing: l.packing === "Packing" ? "Packing" : "Loose",
          boxes: l.boxes == null ? null : Number(l.boxes),
          available: Number(l.available),
          qty: Number(l.quantity),
        }));
        setLines(loaded);

        const oq = {};
        for (const l of loaded) oq[l.product_id] = (oq[l.product_id] || 0) + l.qty;
        setOrigQty(oq);
      } catch (e) {
        console.error("Load edit page failed:", e);
        setLoadError(e.message);
      } finally {
        setPageLoading(false);
      }
    })();
  }, [id]);

  // available qty for the product being added.
  // If the source is still the original one, this transfer's own quantity counts as available again.
  useEffect(() => {
    setAvailable(null);
    if (!productId || !fromWh) return;
    (async () => {
      try {
        const r = await fetch(`/api/stock-transfers/available?product_id=${productId}&warehouse_id=${fromWh}`);
        const j = await r.json();
        if (r.ok && j.available !== undefined) {
          const extra = String(fromWh) === String(origFrom) ? origQty[productId] || 0 : 0;
          setAvailable(Number(j.available) + extra);
        }
      } catch (e) {
        console.error("Available qty failed:", e);
      }
    })();
  }, [productId, fromWh, origFrom, origQty]);

  const alreadyAdded = useMemo(
    () => lines.filter((l) => String(l.product_id) === String(productId)).reduce((s, l) => s + l.qty, 0),
    [lines, productId]
  );
  const remainingNow = available === null ? null : available - alreadyAdded;

  const nameOf = (list, idKey, nameKey, v) =>
    list.find((x) => String(x[idKey]) === String(v))?.[nameKey] ?? "";

  const clearAddRow = () => {
    setProductId("");
    setToWh("");
    setQty("");
    setBoxes("");
    setPacking("Loose");
    setAvailable(null);
    productRef.current?.focus();
  };

  const addLine = () => {
    setError("");
    const q = Number(qty);
    const b = Number(boxes);
    if (!fromWh) return setError("Select the source warehouse first.");
    if (!productId) return setError("Select a product.");
    if (!toWh) return setError("Select a destination warehouse.");
    if (String(toWh) === String(fromWh)) return setError("Destination must be different from the source warehouse.");
    if (packing === "Packing" && !(b > 0)) return setError("Boxes must be greater than 0.");
    if (!Number.isInteger(q) || q <= 0) return setError("Quantity must be a whole number greater than 0.");
    if (remainingNow !== null && q > remainingNow)
      return setError(`Only ${remainingNow} available. You entered ${q}.`);
    if (lines.some((l) => String(l.product_id) === String(productId) && String(l.to_wh) === String(toWh)))
      return setError("This product is already added for that destination. Delete it first to change it.");

    setLines((prev) => [
      ...prev,
      {
        key: `new-${Date.now()}`,
        product_id: productId,
        product_name: nameOf(products, "product_id", "product_name", productId),
        to_wh: toWh,
        to_wh_name: nameOf(warehouses, "warehouse_id", "warehouse_name", toWh),
        packing,
        boxes: packing === "Packing" ? b : null,
        available,
        qty: q,
      },
    ]);
    clearAddRow();
  };

  const onKeyDown = (e) => {
    if (e.ctrlKey && e.key === "Enter") {
      e.preventDefault();
      addLine();
    }
  };

  const changeSource = (v) => {
    if (lines.length && !confirm("Changing the source warehouse clears all lines. Continue?")) return;
    setLines([]);
    setFromWh(v);
  };

  const remainingFor = (l) => {
    if (l.available === null) return "—";
    const total = lines
      .filter((x) => String(x.product_id) === String(l.product_id))
      .reduce((s, x) => s + x.qty, 0);
    return (l.available - total).toFixed(2);
  };

  const update = async () => {
    setError("");

    // no lines left = cancel the whole transfer (after asking)
    if (!lines.length) {
      if (
        !confirm(
          "No lines are left. Updating will cancel this whole transfer and return the stock to the source warehouse. Continue?"
        )
      )
        return;
      setSaving(true);
      try {
        const res = await fetch(`/api/stock-transfers/${id}/cancel`, { method: "POST" });
        const j = await res.json();
        if (!res.ok || j.success === false) throw new Error(j.message || "Could not cancel the transfer.");
        setDone({ cancelled: true, reference: reference.trim(), date: prettyDate(date), items: 0 });
      } catch (e) {
        console.error("Cancel from edit failed:", e);
        setError(e.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!fromWh) return setError("Select the source warehouse.");
    if (!date) return setError("Select the transfer date.");
    if (!reference.trim()) return setError("Please enter Reference No.");

    setSaving(true);
    try {
      const res = await fetch(`/api/stock-transfers/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference_number: reference.trim(),
          from_warehouse_id: Number(fromWh),
          transfer_date: date,
          lines: lines.map((l) => ({
            product_id: Number(l.product_id),
            to_warehouse_id: Number(l.to_wh),
            packing: l.packing,
            boxes: l.boxes,
            quantity: l.qty,
          })),
        }),
      });
      const text = await res.text();
      let j;
      try {
        j = JSON.parse(text);
      } catch {
        throw new Error("The update route /api/stock-transfers/[id] does not exist yet (the server sent a web page instead of data).");
      }
      if (!res.ok || j.success === false) throw new Error(j.message || "Update failed.");

      setDone({
        cancelled: false,
        reference: reference.trim(),
        date: prettyDate(date),
        items: new Set(lines.map((l) => l.product_id)).size,
      });
    } catch (e) {
      console.error("Update transfer failed:", e);
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const isPacking = packing === "Packing";

  if (pageLoading) {
    return (
      <div style={S.page}>
        <div style={S.card}>Loading...</div>
      </div>
    );
  }

  if (loadError || status !== "posted") {
    return (
      <div style={S.page}>
        <div style={S.crumb}>Dashboard</div>
        <h1 style={S.title}>Stock Transfer Edit</h1>
        <div style={S.card}>
          <div style={{ ...S.err, marginTop: 0 }}>
            {loadError || `This transfer is ${status}. Only posted transfers can be edited.`}
          </div>
          <div style={{ marginTop: 16 }}>
            <button type="button" style={S.btnBack} onClick={() => router.push("/dashboard/stock-transfer")}>
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={S.page} onKeyDown={onKeyDown}>
      <div style={S.crumb}>Dashboard</div>
      <h1 style={S.title}>Stock Transfer Edit</h1>

      <div style={S.card}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16 }}>
          <div>
            <label style={S.label}>Source Warehouse *</label>
            <select style={S.input} value={fromWh} onChange={(e) => changeSource(e.target.value)}>
              <option value="">Select...</option>
              {warehouses.map((w) => (
                <option key={w.warehouse_id} value={w.warehouse_id}>{w.warehouse_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={S.label}>Transfer Date *</label>
            <input type="date" style={S.input} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label style={S.label}>Reference No *</label>
            <input style={S.input} value={reference} maxLength={50}
              onChange={(e) => setReference(e.target.value)} />
          </div>
        </div>

        <div style={S.addBox}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <div style={{ ...S.label, color: "#1d4ed8", marginBottom: 0 }}>Add Product</div>
            {productId && fromWh && (
              <span style={S.badge}>
                AVAILABLE QTY {remainingNow === null ? "—" : remainingNow.toFixed(2)}
              </span>
            )}
          </div>

          <div style={{
            display: "grid",
            gridTemplateColumns: isPacking ? "2fr 2fr 1fr 1fr 1fr auto" : "2fr 2fr 1fr 1fr auto",
            gap: 12, alignItems: "end",
          }}>
            <div>
              <label style={S.label}>Product *</label>
              <select ref={productRef} style={S.input} value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Select Product...</option>
                {products.map((p) => (
                  <option key={p.product_id} value={p.product_id}>{p.product_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={S.label}>Destination Warehouse *</label>
              <select style={S.input} value={toWh} onChange={(e) => setToWh(e.target.value)}>
                <option value="">Select Destination...</option>
                {warehouses
                  .filter((w) => String(w.warehouse_id) !== String(fromWh))
                  .map((w) => (
                    <option key={w.warehouse_id} value={w.warehouse_id}>{w.warehouse_name}</option>
                  ))}
              </select>
            </div>
            <div>
              <label style={S.label}>Packing</label>
              <select style={S.input} value={packing}
                onChange={(e) => { setPacking(e.target.value); setBoxes(""); }}>
                <option value="Loose">Loose</option>
                <option value="Packing">Packing</option>
              </select>
            </div>
            {isPacking && (
              <div>
                <label style={S.label}>Boxes *</label>
                <input type="number" min="0" step="1" style={{ ...S.input, textAlign: "right" }}
                  value={boxes} placeholder="0" onChange={(e) => setBoxes(e.target.value)} />
              </div>
            )}
            <div>
              <label style={S.label}>Qty *</label>
              <input type="number" min="0" step="1" style={{ ...S.input, textAlign: "right" }}
                value={qty} placeholder="1" onChange={(e) => setQty(e.target.value)} />
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={S.btnLight} onClick={clearAddRow}>Clear</button>
              <button type="button" style={S.btn} onClick={addLine}>+ Add</button>
            </div>
          </div>
          <div style={{ fontSize: 12, color: "#475569", marginTop: 8 }}>Ctrl + Enter to add</div>
        </div>

        <div style={{ marginTop: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div style={S.label}>Transfer Lines</div>
            <div style={{ fontSize: 12, color: "#475569" }}>{lines.length} lines</div>
          </div>
          <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={S.th}>Product</th>
                  <th style={S.th}>Destination WH</th>
                  <th style={S.th}>Packing</th>
                  <th style={{ ...S.th, textAlign: "right" }}>Boxes</th>
                  <th style={{ ...S.th, textAlign: "right" }}>Available Qty</th>
                  <th style={{ ...S.th, textAlign: "right" }}>Transfer Qty</th>
                  <th style={{ ...S.th, textAlign: "right" }}>Remaining Qty</th>
                  <th style={S.th}>Delete</th>
                </tr>
              </thead>
              <tbody>
                {lines.length === 0 && (
                  <tr><td colSpan={8} style={{ ...S.td, textAlign: "center", color: "#94a3b8", padding: 24 }}>No lines. Pressing Update will cancel this transfer.</td></tr>
                )}
                {lines.map((l) => (
                  <tr key={l.key}>
                    <td style={S.td}>{l.product_name}</td>
                    <td style={S.td}>{l.to_wh_name}</td>
                    <td style={S.td}>{l.packing}</td>
                    <td style={{ ...S.td, textAlign: "right" }}>{l.boxes ?? "—"}</td>
                    <td style={{ ...S.td, textAlign: "right" }}>{l.available === null ? "—" : l.available.toFixed(2)}</td>
                    <td style={{ ...S.td, textAlign: "right" }}>{l.qty.toFixed(2)}</td>
                    <td style={{ ...S.td, textAlign: "right" }}>{remainingFor(l)}</td>
                    <td style={S.td}>
                      <button type="button" style={{ ...S.btnLight, height: 28, color: "#b91c1c" }}
                        onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {error && <div style={S.err}>{error}</div>}

        <div style={{ marginTop: 16, display: "flex", gap: 10 }}>
          <button type="button" style={S.btnBack} disabled={saving}
            onClick={() => router.push("/dashboard/stock-transfer")}>
            Back
          </button>
          <button type="button" style={{ ...S.btn, opacity: saving ? 0.6 : 1 }} disabled={saving} onClick={update}>
            {saving ? "Saving..." : "Update"}
          </button>
        </div>
      </div>

      {done && (
        <div style={S.overlay}>
          <div style={S.modal}>
            <div style={S.modalTop}>
              <div style={{ width: 48, height: 48, borderRadius: "50%", background: "rgba(255,255,255,0.25)", margin: "0 auto 10px", fontSize: 26, lineHeight: "48px" }}>✓</div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>
                {done.cancelled ? "Stock Transfer Cancelled!" : "Stock Transfer Updated!"}
              </div>
              <div style={{ fontSize: 12, opacity: 0.85 }}>
                {done.cancelled ? "The stock was returned to the source warehouse" : "Changes recorded successfully"}
              </div>
            </div>
            <div style={{ padding: 20 }}>
              <div style={{ border: "2px dashed #93c5fd", background: "#eff6ff", borderRadius: 10, textAlign: "center", padding: 16 }}>
                <div style={{ fontSize: 11, color: "#1d4ed8", fontWeight: 700 }}>REFERENCE NUMBER</div>
                <div style={{ fontSize: 26, fontWeight: 700, color: "#1d4ed8" }}>{done.reference}</div>
              </div>
              <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                <div style={S.infoBox}>
                  <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700 }}>TRANSFER DATE</div>
                  <div style={{ fontWeight: 700 }}>{done.date}</div>
                </div>
                {!done.cancelled && (
                  <div style={S.infoBox}>
                    <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700 }}>TOTAL ITEMS</div>
                    <div style={{ fontWeight: 700 }}>{done.items} product(s)</div>
                  </div>
                )}
              </div>
              <button type="button" style={{ ...S.btn, width: "100%", height: 44, marginTop: 16 }}
                onClick={() => router.push("/dashboard/stock-transfer")}>
                Go to list
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}