"use client";
 
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Chart,
  BarController,
  BarElement,
  CategoryScale,
  LinearScale,
  Tooltip,
} from "chart.js";

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

const formatMoney = (n) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function StatCard({ title, big, sub, warn }) {
  return (
    <div
      style={{
        background: warn ? "#fff4e5" : "#ffffff",
        border: warn ? "1px solid #f6d7a8" : "1px solid #e2e8f0",
        borderRadius: 10,
        padding: "14px 12px",
        minWidth: 0,
        overflow: "hidden",
        containerType: "inline-size", // children can size themselves from this card's width
      }}
    >
      <div
        style={{
          fontSize: "clamp(8px, 6.2cqw, 11px)",
          fontWeight: 600,
          color: "#64748b",
          textTransform: "uppercase",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontSize: "clamp(14px, 12.5cqw, 24px)",
          fontWeight: 700,
          color: warn ? "#b45309" : "#0f172a",
          margin: "6px 0 2px",
          lineHeight: 1.2,
          whiteSpace: "nowrap", // never break onto a second line
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {big}
      </div>
      <div
        style={{
          fontSize: "clamp(9px, 7cqw, 12px)",
          color: "#64748b",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {sub}
      </div>
    </div>
  );
}

function Panel({ title, children, linkHref, linkLabel }) {
  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: 10,
        padding: 16,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 10,
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 700 }}>{title}</div>
        {linkHref && (
          <Link
            href={linkHref}
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "#0047ab",
              textDecoration: "none",
            }}
          >
            {linkLabel} →
          </Link>
        )}
      </div>
      {children}
    </div>
  );
}

function BarChart({ labels, values, color, horizontal }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const chart = new Chart(canvasRef.current, {
      type: "bar",
      data: {
        labels,
datasets: [
  {
    data: values,
    backgroundColor: color,
    maxBarThickness: horizontal ? 28 : 40, // bars never get thicker than this
    barPercentage: 0.8,
    categoryPercentage: 0.8,
  },
],
      },
      options: {
        indexAxis: horizontal ? "y" : "x",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: "#eef2f7" } },
          y: { grid: { color: "#eef2f7" }, beginAtZero: true },
        },
      },
    });
    return () => chart.destroy();
  }, [labels, values, color, horizontal]);

  return (
    <div style={{ position: "relative", height: 260 }}>
      <canvas ref={canvasRef} />
    </div>
  );
}

const thStyle = {
  textAlign: "left",
  fontSize: 11,
  fontWeight: 600,
  color: "#64748b",
  textTransform: "uppercase",
  padding: "8px 6px",
  borderBottom: "1px solid #e2e8f0",
};

const tdStyle = {
  fontSize: 13,
  padding: "9px 6px",
  borderBottom: "1px solid #f1f5f9",
};

const right = { textAlign: "right" };
function QuickButton({ href, label, primary }) {
  return (
    <Link
      href={href}
      style={{
        padding: "8px 14px",
        borderRadius: 6,
        fontSize: 13,
        fontWeight: 600,
        textDecoration: "none",
        background: primary ? "#0047ab" : "#ffffff",
        color: primary ? "#ffffff" : "#0047ab",
        border: "1px solid #0047ab",
      }}
    >
      {label}
    </Link>
  );
}

export default function PurchaseDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

useEffect(() => {
  fetch("/api/purchases/dashboard")
    .then((res) => res.json())
    .then((json) => {
      if (json.success) setData(json);
      else setError(json.message || "Unable to load the purchase dashboard. Please try again.");
    })
    .catch(() => setError("Could not reach the server. Check your connection and try again."));
}, []);

  if (error)
  return (
    <p style={{ padding: 24, color: "#b91c1c", fontSize: 14 }}>{error}</p>
  );
  if (!data) return <p>Loading...</p>;

  const c = data.cards;

  return (
    <div style={{ padding: 24 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 12,
          color: "#64748b",
          marginBottom: 8,
        }}
      >
        <Link
          href="/dashboard"
          style={{ color: "#64748b", textDecoration: "none" }}
        >
          Dashboard
        </Link>
        <span>›</span>
        <Link
          href="/dashboard/modules/purchase-procurement"
          style={{ color: "#64748b", textDecoration: "none" }}
        >
          Purchases
        </Link>
        <span>›</span>
        <span style={{ color: "#0f172a", fontWeight: 600 }}>
          Purchase Dashboard
        </span>
      </div>

      <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>
        Purchase Dashboard
      </h1>
      <p
        style={{
          fontSize: 13,
          color: "#64748b",
          margin: "4px 0 16px",
          maxWidth: 640,
        }}
      >
        Orders still to arrive, late deliveries, orders waiting for approval,
        goods received but not billed, and what is owed to suppliers.
      </p>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 8,
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          padding: 12,
          marginBottom: 16,
        }}
      >
        <QuickButton primary href="/dashboard/purchase-orders" label="New Purchase Order" />
        <QuickButton primary href="/dashboard/item-receipts" label="Goods Receipt" />
        <QuickButton primary href="/dashboard/purchase-invoices" label="Invoice an Order" />
        <QuickButton href="/dashboard/purchase-orders" label="All Purchase Orders" />
        <QuickButton href="/dashboard/item-receipts" label="All Goods Receipts" />
        <QuickButton href="/dashboard/purchase-invoices" label="All Purchase Invoices" />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
gap: 10,
        }}
      >
        <StatCard
          title="Open orders"
          big={c.openOrders.count}
          sub={`${formatMoney(c.openOrders.value)} still to arrive`}
        />
        <StatCard
          title="Late deliveries"
          big={c.lateDeliveries.count}
          sub={`${formatMoney(c.lateDeliveries.value)} overdue`}
          warn
        />
        <StatCard
          title="Waiting for approval"
          big={c.waitingApproval.count}
          sub={formatMoney(c.waitingApproval.value)}
          warn
        />
        <StatCard
          title="Received, not billed"
          big={formatMoney(c.receivedNotBilled.value)}
          sub={`${c.receivedNotBilled.count} orders`}
        />
        <StatCard
          title="Unpaid supplier invoices"
          big={formatMoney(c.unpaidInvoices.value)}
          sub={`${c.unpaidInvoices.count} invoices`}
        />
        <StatCard
          title={c.currentMonth.label}
          big={formatMoney(c.currentMonth.value)}
          sub={`Last month ${formatMoney(c.currentMonth.lastMonth)}`}
        />
        <StatCard
          title="Below reorder level"
          big={c.belowReorder.count}
          sub="products"
          warn
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(380px, 1fr))",
          gap: 12,
          marginTop: 16,
        }}
      >
        <Panel title="Purchases, last 12 months">
          <BarChart
            labels={data.purchasesByMonth.map((m) => m.month)}
            values={data.purchasesByMonth.map((m) => m.total)}
            color="#0047ab"
          />
        </Panel>

        <Panel title="Top suppliers, last 12 months">
          <BarChart
            labels={data.topSuppliers.map((s) => s.name)}
            values={data.topSuppliers.map((s) => s.total)}
            color="#0f766e"
            horizontal
          />
        </Panel>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 12,
          marginTop: 12,
        }}
      >
        <Panel
          title="Late deliveries"
          linkHref="/dashboard/purchase-orders"
          linkLabel="All orders"
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>Order</th>
                <th style={thStyle}>Supplier</th>
                <th style={thStyle}>Due</th>
                <th style={{ ...thStyle, ...right }}>Open value</th>
              </tr>
            </thead>
            <tbody>
              {data.lateDeliveries.map((r) => (
                <tr key={r.order}>
                  <td style={tdStyle}>{r.order}</td>
                  <td style={tdStyle}>{r.supplier}</td>
                  <td style={tdStyle}>{r.due}</td>
                  <td style={{ ...tdStyle, ...right }}>
                    {formatMoney(r.openValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel
          title="Received, not billed"
          linkHref="/dashboard/purchase-invoices"
          linkLabel="Invoice an order"
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>Order</th>
                <th style={thStyle}>Supplier</th>
                <th style={{ ...thStyle, ...right }}>Lines</th>
                <th style={{ ...thStyle, ...right }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.receivedNotBilled.map((r) => (
                <tr key={r.order}>
                  <td style={tdStyle}>{r.order}</td>
                  <td style={tdStyle}>{r.supplier}</td>
                  <td style={{ ...tdStyle, ...right }}>{r.lines}</td>
                  <td style={{ ...tdStyle, ...right }}>
                    {formatMoney(r.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel
          title="Waiting for approval"
          linkHref="/dashboard/purchase-orders"
          linkLabel="Purchase orders"
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>Order</th>
                <th style={thStyle}>Supplier</th>
                <th style={thStyle}>Raised by</th>
                <th style={{ ...thStyle, ...right }}>Net amount</th>
              </tr>
            </thead>
            <tbody>
              {data.waitingApproval.map((r) => (
                <tr key={r.order}>
                  <td style={tdStyle}>{r.order}</td>
                  <td style={tdStyle}>{r.supplier}</td>
                  <td style={tdStyle}>{r.raisedBy}</td>
                  <td style={{ ...tdStyle, ...right }}>
                    {formatMoney(r.netAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>

        <Panel
          title="Unpaid invoices by age"
          linkHref="/dashboard/payable"
          linkLabel="Payable report"
        >
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={thStyle}>Age</th>
                <th style={{ ...thStyle, ...right }}>Invoices</th>
                <th style={{ ...thStyle, ...right }}>Owed</th>
              </tr>
            </thead>
            <tbody>
              {data.unpaidByAge.map((r) => (
                <tr key={r.age}>
                  <td style={tdStyle}>{r.age}</td>
                  <td style={{ ...tdStyle, ...right }}>{r.invoices}</td>
                  <td style={{ ...tdStyle, ...right }}>
                    {formatMoney(r.owed)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>
    </div>
  );
}