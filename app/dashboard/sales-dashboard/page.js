"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeDollarSign,
  BarChart3,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileCheck,
  FilePlus2,
  FileText,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const quickActions = [
  {
    title: "New Quotation",
    description: "Create a sales quotation",
    icon: FilePlus2,
    href: "/dashboard/sales-quotations",
  },
  {
    title: "Sales Orders",
    description: "Manage customer orders",
    icon: ShoppingCart,
    href: "/dashboard/sales-orders",
  },
  {
    title: "Sales Invoices",
    description: "View and create invoices",
    icon: FileText,
    href: "/dashboard/sales-invoices",
  },
  {
    title: "Delivery Challans",
    description: "Manage deliveries",
    icon: Truck,
    href: "/dashboard/delivery-challans",
  },
  {
    title: "Sales Returns",
    description: "Manage returned items",
    icon: RotateCcw,
    href: "/dashboard/sales-returns",
  },
  {
    title: "Receive Payment",
    description: "Record customer payments",
    icon: Wallet,
    href: "/dashboard/sales-payments",
  },
];
const approvalCards = [
  {
    title: "Pending Approvals",
    description: "Orders awaiting approval",
    key: "pendingApprovals",
    icon: FileCheck,
    href: "/dashboard/sales-orders",
  },
  {
    title: "Approved Orders",
    description: "Orders approved for processing",
    key: "approvedOrders",
    icon: ClipboardList,
    href: "/dashboard/sales-orders",
  },
  {
    title: "Open Quotations",
    description: "Quotations awaiting conversion",
    key: "openQuotations",
    icon: FileText,
    href: "/dashboard/sales-quotations",
  },
  {
    title: "Credit Holds",
    description: "Customers requiring attention",
    key: "creditHolds",
    icon: Wallet,
    href: "/dashboard/customer-balance",
  },
];

function SectionHeading({ title, description, action }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
      </div>

      {action}
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div className="flex min-h-[150px] items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 text-center dark:border-slate-700">
      <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
    </div>
  );
}

const KPI_TONES = {
  default:
    "border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900",
  danger: "border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/30",
  warn: "border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30",
};

const KPI_VALUE_TONES = {
  default: "text-slate-900 dark:text-white",
  danger: "text-red-700 dark:text-red-400",
  warn: "text-amber-800 dark:text-amber-400",
};

function MetricCard({
  title,
  value,
  sub,
  tone = "default",
  isCount = false,
  isLoading,
  error,
}) {
  const display =
    isLoading || error
      ? "—"
      : isCount
        ? formatNumber(value)
        : formatPlain(value);
  return (
    <div className={`min-h-[116px] rounded-xl border p-4 ${KPI_TONES[tone]}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {title}
      </p>
      <div className="mt-3 flex items-center gap-2">
        {isLoading && (
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        )}
        {error && !isLoading && (
          <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
        )}
        <p className={`text-2xl font-bold ${KPI_VALUE_TONES[tone]}`}>
          {display}
        </p>
      </div>
      <p
        className={`mt-2 text-xs ${error && !isLoading ? "text-red-600 dark:text-red-400" : "text-slate-500 dark:text-slate-400"}`}
      >
        {isLoading ? "Loading..." : error ? "Failed to load" : sub}
      </p>
    </div>
  );
}

function ApprovalCard({
  title,
  description,
  count,
  href,
  tone = "default",
  isLoading,
  error,
}) {
  const display =
    isLoading || error
      ? "—"
      : count !== undefined && count !== null
        ? count
        : "—";
  return (
    <Link
      href={href}
      className={`block min-h-[96px] rounded-xl border p-4 transition hover:shadow-sm ${KPI_TONES[tone]}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {title}
      </p>
      <div className="mt-2 flex items-center gap-2">
        {isLoading && (
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        )}
        {error && !isLoading && (
          <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
        )}
        <p className={`text-2xl font-bold ${KPI_VALUE_TONES[tone]}`}>
          {display}
        </p>
      </div>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
        {error && !isLoading ? "Failed to load" : description}
      </p>
    </Link>
  );
}

function SectionLabel({ children }) {
  return (
    <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {children}
    </h2>
  );
}

function Card({ title, action, children, className = "", flush = false }) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 ${className}`}
    >
      {(title || action) && (
        <div
          className={`mb-3 flex items-center justify-between gap-3 ${flush ? "px-4 pt-4" : ""}`}
        >
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {title}
          </h3>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}

function ViewAll({ href }) {
  return (
    <Link
      href={href}
      className="text-xs font-semibold text-blue-700 hover:text-blue-800 dark:text-blue-400"
    >
      View All
    </Link>
  );
}

function RankedList({ rows, isLoading, emptyMessage }) {
  if (isLoading) {
    return (
      <div className="flex min-h-[150px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }
  if (!rows.length) return <EmptyState message={emptyMessage} />;
  const max = Math.max(...rows.map((r) => r.amount), 0);
  return (
    <div className="divide-y divide-slate-100 dark:divide-slate-800">
      {rows.map((r) => (
        <div key={r.key} className="py-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm text-slate-900 dark:text-white">
                {r.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {r.sub}
              </p>
            </div>
            <p className="shrink-0 text-sm text-slate-900 dark:text-white">
              {formatPlain(r.amount)}
            </p>
          </div>
          <div className="mt-1.5 h-1.5 w-[70%] rounded-full bg-blue-100 dark:bg-slate-800">
            <div
              className="h-1.5 rounded-full bg-blue-600"
              style={{
                width: `${max > 0 ? Math.max((r.amount / max) * 100, 4) : 0}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function formatCurrency(value) {
  if (value === undefined || value === null) return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(num);
}

function formatNumber(value) {
  if (value === undefined || value === null) return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat("en-PK").format(num);
}

function formatPlain(value) {
  if (value === undefined || value === null) return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatInvoiceDate(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getInvoiceType(inv) {
  return (
    inv?.invoice_type ||
    inv?.sale_type ||
    inv?.sales_type ||
    inv?.payment_type ||
    ""
  );
}

// Sort by total sales (descending) and keep exactly the top 5
function topFive(list) {
  return [...(Array.isArray(list) ? list : [])]
    .sort((a, b) => (Number(b.total_sales) || 0) - (Number(a.total_sales) || 0))
    .slice(0, 5);
}

// LIVE MODE: group real invoices / returns by day or month for the selected period
function buildLivePerformance(invoices, returns, period) {
  const now = new Date();
  const keyOf = (d, monthly) =>
    monthly
      ? `${d.getFullYear()}-${d.getMonth()}`
      : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const buckets = [];
  let monthly = false;

  if (period === "This Week") {
    const start = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - now.getDay(),
    );
    for (let i = 0; i < 7; i++)
      buckets.push(
        new Date(start.getFullYear(), start.getMonth(), start.getDate() + i),
      );
  } else if (period === "This Month") {
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= days; i++)
      buckets.push(new Date(now.getFullYear(), now.getMonth(), i));
  } else {
    monthly = true;
    const count = period === "This Year" ? 12 : 24;
    const startMonth = period === "This Year" ? 0 : now.getMonth() - 23;
    const baseYear =
      period === "This Year" ? now.getFullYear() : now.getFullYear();
    for (let i = 0; i < count; i++)
      buckets.push(new Date(baseYear, startMonth + i, 1));
  }

  const map = new Map(
    buckets.map((d) => [keyOf(d, monthly), { sales: 0, returns: 0 }]),
  );
  for (const inv of invoices) {
    if (String(inv.status || "").toUpperCase() === "CANCELLED") continue;
    const d = new Date(inv.invoice_date);
    const row = Number.isNaN(d.getTime()) ? null : map.get(keyOf(d, monthly));
    if (row) row.sales += Number(inv.total_amount) || 0;
  }
  for (const ret of returns) {
    const d = new Date(ret.return_date || ret.created_at || ret.date);
    const row = Number.isNaN(d.getTime()) ? null : map.get(keyOf(d, monthly));
    if (row) row.returns += Number(ret.total_amount) || 0;
  }

  return buckets.map((d) => {
    const row = map.get(keyOf(d, monthly));
    return {
      label: monthly
        ? d.toLocaleDateString("en-GB", { month: "short", year: "numeric" })
        : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      sales: row.sales,
      returns: row.returns,
      netSales: row.sales - row.returns,
    };
  });
}

function getDateRange(period) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let from, to;

  switch (period) {
    case "This Week": {
      const dayOfWeek = today.getDay();
      const startOfWeek = new Date(today);
      startOfWeek.setDate(today.getDate() - dayOfWeek);
      from = startOfWeek.toISOString().split("T")[0];
      to = today.toISOString().split("T")[0];
      break;
    }
    case "This Month": {
      from = new Date(now.getFullYear(), now.getMonth(), 1)
        .toISOString()
        .split("T")[0];
      to = today.toISOString().split("T")[0];
      break;
    }
    case "This Year": {
      from = new Date(now.getFullYear(), 0, 1).toISOString().split("T")[0];
      to = today.toISOString().split("T")[0];
      break;
    }
    case "All Time":
    default: {
      from = null;
      to = null;
      break;
    }
  }

  return { from, to };
}

function formatDateRange(period, from, to) {
  const now = new Date();

  switch (period) {
    case "This Week": {
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return `${startOfWeek.toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" })} – ${endOfWeek.toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" })}`;
    }
    case "This Month": {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return `${startOfMonth.toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" })} – ${endOfMonth.toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" })}`;
    }
    case "This Year": {
      return `Jan 1, ${now.getFullYear()} – Dec 31, ${now.getFullYear()}`;
    }
    case "All Time":
    default: {
      if (from && to) {
        return `${new Date(from).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" })} – ${new Date(to).toLocaleDateString("en-PK", { day: "2-digit", month: "short", year: "numeric" })}`;
      }
      return "All available data";
    }
  }
}

function isToday(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  const date = new Date(dateStr);
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function isThisMonth(dateStr) {
  if (!dateStr) return false;
  const today = new Date();
  const date = new Date(dateStr);
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth()
  );
}

function isOverdue(invoice) {
  if (!invoice || invoice.status === "PAID") return false;
  if (!invoice.invoice_date) return false;

  const invoiceDate = new Date(invoice.invoice_date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return invoiceDate < today && invoice.balance_amount > 0;
}

function getStatusBadge(status) {
  const statusMap = {
    PAID: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    UNPAID: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    PARTIAL:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    DRAFT: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    CANCELLED:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  };
  return (
    statusMap[status] ||
    "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
  );
}

export default function SalesDashboardPage() {
  const [period, setPeriod] = useState("This Month");
  const [lastUpdated, setLastUpdated] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [kpiData, setKpiData] = useState({
    todaySales: 0,
    monthlySales: 0,
    todayCollections: 0,
    monthlyCollections: 0,
    receivables: 0,
    overdueInvoices: 0,
  });

  const [approvalData, setApprovalData] = useState({
    pendingApprovals: 0,
    approvedOrders: 0,
    openQuotations: 0,
    creditHolds: 0,
  });

  const [salesPerformance, setSalesPerformance] = useState([]);
  const [salesBreakdown, setSalesBreakdown] = useState([]);
  const [latestInvoices, setLatestInvoices] = useState([]);
  const [topCustomers, setTopCustomers] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [breakdownMode, setBreakdownMode] = useState("type");

  // DEMO MODE: Date range display
  const dateRangeDisplay = useMemo(() => {
    const { from, to } = getDateRange(period);
    return formatDateRange(period, from, to);
  }, [period]);

  const fetchDashboardData = useCallback(
    async (showLoading = true) => {
      if (showLoading) setIsLoading(true);
      else setIsRefreshing(true);
      setError(null);

      try {
        const { from, to } = getDateRange(period);
        const today = new Date().toISOString().split("T")[0];
        const startOfMonth = new Date(
          new Date().getFullYear(),
          new Date().getMonth(),
          1,
        )
          .toISOString()
          .split("T")[0];

        const params = new URLSearchParams();
        if (from) params.append("from", from);
        if (to) params.append("to", to);
        const dateQuery = params.toString() ? `?${params.toString()}` : "";

        const [
          salesReportRes,
          salesInvoicesRes,
          salesOrdersRes,
          salesQuotationsRes,
          salesPaymentsRes,
          salesReturnsRes,
          customerBalanceRes,
          receivableRes,
        ] = await Promise.all([
          fetch(`/api/reports/sales${dateQuery}`, { cache: "no-store" }),
          fetch("/api/sales-invoices", { cache: "no-store" }),
          fetch("/api/sales-orders", { cache: "no-store" }),
          fetch("/api/sales-quotations", { cache: "no-store" }),
          fetch("/api/sales-payments", { cache: "no-store" }),
          fetch("/api/sales-returns", { cache: "no-store" }),
          fetch("/api/customers/balance", { cache: "no-store" }),
          fetch("/api/receivable", { cache: "no-store" }),
        ]);

        const [
          salesReport,
          salesInvoices,
          salesOrders,
          salesQuotations,
          salesPayments,
          salesReturns,
          customerBalance,
          receivable,
        ] = await Promise.all([
          salesReportRes.json(),
          salesInvoicesRes.json(),
          salesOrdersRes.json(),
          salesQuotationsRes.json(),
          salesPaymentsRes.json(),
          salesReturnsRes.json(),
          customerBalanceRes.json(),
          receivableRes.json(),
        ]);

        if (!salesReport.success)
          throw new Error(salesReport.message || "Sales report failed");
        if (!salesInvoices.success)
          throw new Error(salesInvoices.message || "Sales invoices failed");
        if (!salesOrders.success)
          throw new Error(salesOrders.message || "Sales orders failed");
        if (!salesQuotations.success)
          throw new Error(salesQuotations.message || "Sales quotations failed");
        if (!salesPayments.success)
          throw new Error(salesPayments.message || "Sales payments failed");
        if (!salesReturns.success)
          throw new Error(salesReturns.message || "Sales returns failed");
        if (!customerBalance.success)
          throw new Error(customerBalance.message || "Customer balance failed");
        if (!receivable.success)
          throw new Error(receivable.message || "Receivable failed");

        const invoices = salesInvoices.invoices || [];
        const orders = salesOrders.orders || [];
        const quotations = salesQuotations.quotations || [];
        const payments = salesPayments.payments || [];
        const returns =
          salesReturns.salesReturns ||
          salesReturns.returns ||
          salesReturns.data ||
          [];
        const balances = customerBalance.balances || [];
        const receivables = receivable.receivables || [];

        let todaySales = 0;
        let monthlySales = 0;
        let todayCollections = 0;
        let monthlyCollections = 0;
        let totalReceivables = 0;
        let overdueCount = 0;

        for (const inv of invoices) {
          const amount = Number(inv.total_amount) || 0;
          const balance = Number(inv.balance_amount) || 0;

          if (isToday(inv.invoice_date)) {
            todaySales += amount;
          }
          if (isThisMonth(inv.invoice_date)) {
            monthlySales += amount;
          }
          if (balance > 0) {
            totalReceivables += balance;
          }
          if (isOverdue(inv)) {
            overdueCount++;
          }
        }

        for (const pay of payments) {
          const amount = Number(pay.amount) || 0;
          if (isToday(pay.payment_date)) {
            todayCollections += amount;
          }
          if (isThisMonth(pay.payment_date)) {
            monthlyCollections += amount;
          }
        }

        const summary = salesReport.summary || {};
        if (period === "All Time" || period === "This Month") {
          monthlySales = Number(summary.total_sales) || monthlySales;
        }
        if (period === "All Time") {
          todaySales = Number(summary.total_sales) || todaySales;
        }

        setKpiData({
          todaySales,
          monthlySales,
          todayCollections,
          monthlyCollections,
          receivables: totalReceivables,
          overdueInvoices: overdueCount,
        });

        let pendingApprovals = 0;
        let approvedOrders = 0;
        for (const order of orders) {
          const status = String(order.status || "").toUpperCase();
          const docStatus = String(order.document_status || "").toUpperCase();
          if (
            status === "DRAFT" ||
            docStatus === "PENDING APPROVAL" ||
            docStatus === "PENDING_APPROVAL"
          ) {
            pendingApprovals++;
          } else if (status === "APPROVED" || docStatus === "APPROVED") {
            approvedOrders++;
          }
        }

        let openQuotations = 0;
        for (const quot of quotations) {
          const status = String(quot.status || "").toUpperCase();
          if (
            status === "APPROVED" ||
            status === "OPEN" ||
            status === "PENDING"
          ) {
            openQuotations++;
          }
        }

        let creditHolds = 0;
        for (const bal of balances) {
          const balance = Number(bal.balance) || 0;
          const creditLimit = Number(bal.credit_limit) || 0;
          if (creditLimit > 0 && balance > creditLimit) {
            creditHolds++;
          }
        }

        setApprovalData({
          pendingApprovals,
          approvedOrders,
          openQuotations,
          creditHolds,
        });

        setSalesPerformance(buildLivePerformance(invoices, returns, period));

        const hasType = invoices.some((inv) => getInvoiceType(inv));
        const breakdownMap = {};
        for (const inv of invoices) {
          const key = hasType
            ? getInvoiceType(inv) || "Other"
            : inv.status || "UNKNOWN";
          if (!breakdownMap[key]) {
            breakdownMap[key] = { count: 0, amount: 0 };
          }
          breakdownMap[key].count++;
          breakdownMap[key].amount += Number(inv.total_amount) || 0;
        }
        const breakdown = Object.entries(breakdownMap)
          .map(([status, data]) => ({
            status,
            count: data.count,
            amount: data.amount,
          }))
          .sort((a, b) => b.amount - a.amount);
        setBreakdownMode(hasType ? "type" : "status");
        setSalesBreakdown(breakdown);

        const sortedInvoices = [...invoices].sort(
          (a, b) =>
            new Date(b.invoice_date || b.created_at) -
            new Date(a.invoice_date || a.created_at),
        );
        setLatestInvoices(sortedInvoices.slice(0, 10));

        setTopCustomers(topFive(salesReport.topCustomers));
        // LIVE MODE: real API data only (shows empty state when the API has no product data)
        setTopProducts(
          topFive(
            (salesReport.topProducts || salesReport.top_products || []).map(
              (p) => ({
                ...p,
                product_name: p.product_name || p.name,
                units_sold:
                  p.units_sold ?? p.quantity_sold ?? p.qty ?? p.quantity,
              }),
            ),
          ),
        );

        const now = new Date();
        setLastUpdated(
          now.toLocaleTimeString("en-PK", {
            hour: "2-digit",
            minute: "2-digit",
          }),
        );
      } catch (err) {
        console.error("Dashboard fetch error:", err);
        setError(err.message || "Failed to load dashboard data");
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [period],
  );

  useEffect(() => {
    fetchDashboardData(true);
  }, [fetchDashboardData]);

  const handleRefresh = () => {
    fetchDashboardData(false);
  };

  const handlePeriodChange = (e) => {
    setPeriod(e.target.value);
  };

  const isAnyLoading = isLoading || isRefreshing;

  return (
    <div className="erp-listing-bg min-h-dvh w-full p-4 text-slate-900 dark:bg-slate-950 dark:text-white sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[1600px] space-y-8">
        {/* PAGE HEADER */}
        <section className="erp-gradient-header overflow-hidden rounded-2xl bg-gradient-to-r from-blue-700 via-blue-600 to-emerald-600 px-6 py-6 text-white shadow-lg sm:px-8 sm:py-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-blue-100">
                <BarChart3 className="h-4 w-4" />
                SALES OVERVIEW
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Sales Dashboard
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-6 text-blue-50 sm:text-base">
                Monitor sales performance, customer activity, orders,
                collections and outstanding receivables from one organized
                dashboard.
              </p>

              <div className="mt-5 flex flex-wrap gap-5 text-xs text-white sm:text-sm">
                <span className="inline-flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-blue-100" />
                  Sales Performance
                </span>

                <span className="inline-flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-blue-100" />
                  {lastUpdated ? `Updated ${lastUpdated}` : "Waiting for data"}
                </span>

                {/* DEMO MODE: Display selected period date range */}
                <span className="inline-flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-blue-100" />
                  {dateRangeDisplay}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <select
                value={period}
                onChange={handlePeriodChange}
                disabled={isAnyLoading}
                className="rounded-lg border border-white/30 bg-white/10 px-4 py-3 text-sm font-semibold text-white outline-none transition hover:bg-white/20 focus:ring-2 focus:ring-white/40 [&>option]:bg-white [&>option]:text-slate-900 disabled:opacity-50"
              >
                <option value="This Month">This Month</option>
                <option value="This Week">This Week</option>
                <option value="This Year">This Year</option>
                <option value="All Time">All Time</option>
              </select>

              <button
                type="button"
                onClick={handleRefresh}
                disabled={isAnyLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
                />
                {isRefreshing ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>
        </section>

        {/* QUICK ACTIONS */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <h2 className="sr-only">Quick Actions</h2>
          <div className="flex flex-wrap gap-2">
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  title={item.description}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#0b3d91] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#08306f]"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.title}
                </Link>
              );
            })}
          </div>
        </section>

        {/* SALES AND COLLECTIONS */}
        <section>
          <SectionLabel>Sales and collections</SectionLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <MetricCard
              title="Today's sales"
              value={kpiData.todaySales}
              sub="Invoiced today"
              isLoading={isLoading}
              error={error}
            />
            <MetricCard
              title="Sales (period)"
              value={kpiData.monthlySales}
              sub={dateRangeDisplay}
              isLoading={isLoading}
              error={error}
            />
            <MetricCard
              title="Today's collections"
              value={kpiData.todayCollections}
              sub="Payments received today"
              isLoading={isLoading}
              error={error}
            />
            <MetricCard
              title="Collections (period)"
              value={kpiData.monthlyCollections}
              sub="Payments received"
              isLoading={isLoading}
              error={error}
            />
            <MetricCard
              title="Receivable from customers"
              value={kpiData.receivables}
              sub="Customer ledger balances"
              isLoading={isLoading}
              error={error}
            />
            <MetricCard
              title="Overdue invoices"
              value={kpiData.overdueInvoices}
              isCount
              tone={kpiData.overdueInvoices > 0 ? "danger" : "default"}
              sub="Invoices past due"
              isLoading={isLoading}
              error={error}
            />
          </div>
        </section>

        {/* ORDERS AND APPROVALS */}
        <section>
          <SectionLabel>Orders and approvals</SectionLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {approvalCards.map((item) => (
              <ApprovalCard
                key={item.key}
                title={item.title}
                description={item.description}
                count={approvalData[item.key]}
                href={item.href}
                tone={
                  (item.key === "pendingApprovals" ||
                    item.key === "creditHolds") &&
                  approvalData[item.key] > 0
                    ? "warn"
                    : "default"
                }
                isLoading={isLoading}
                error={error}
              />
            ))}
          </div>
        </section>

        {/* ANALYTICS + LISTS */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="min-w-0 space-y-4 xl:col-span-2">
            {/* SALES CHART */}
            <Card title={`Sales — ${period}`}>
              {isLoading ? (
                <div className="flex h-[300px] items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                </div>
              ) : salesPerformance.length > 0 ? (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={salesPerformance}
                      margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#e5e7eb" strokeDasharray="0" />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={{ stroke: "#e5e7eb" }}
                      />
                      <YAxis
                        width={72}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => Number(v).toLocaleString("en-US")}
                      />
                      <Tooltip
                        formatter={(v, name) => [formatPlain(v), name]}
                        contentStyle={{
                          borderRadius: 8,
                          border: "1px solid #e2e8f0",
                          fontSize: 12,
                        }}
                      />
                      <Legend
                        verticalAlign="top"
                        align="center"
                        iconType="rect"
                        iconSize={34}
                        wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
                      />
                      <Bar
                        dataKey="sales"
                        name="Sales"
                        fill="#2563eb"
                        maxBarSize={48}
                      />
                      <Bar
                        dataKey="returns"
                        name="Returns"
                        fill="#f59e0b"
                        maxBarSize={48}
                      />
                      <Line
                        type="monotone"
                        dataKey="netSales"
                        name="Net"
                        stroke="#16a34a"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "#16a34a" }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState message="No sales performance data available for the selected period." />
              )}
            </Card>

            {/* LATEST INVOICES */}
            <Card
              title="Latest invoices"
              action={<ViewAll href="/dashboard/sales-invoices" />}
              className="!p-0"
              flush
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Invoice</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Amount
                      </th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Unpaid
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {isLoading ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center">
                          <Loader2 className="mx-auto h-6 w-6 animate-spin text-blue-600" />
                        </td>
                      </tr>
                    ) : latestInvoices.length > 0 ? (
                      latestInvoices.map((inv) => {
                        const unpaid = Number(inv.balance_amount) || 0;
                        return (
                          <tr key={inv.invoice_id || inv.invoice_number}>
                            <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                              {formatInvoiceDate(
                                inv.invoice_date || inv.created_at,
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              <Link
                                href="/dashboard/sales-invoices"
                                className="font-semibold text-blue-800 hover:underline dark:text-blue-400"
                              >
                                {inv.invoice_number || inv.invoice_id}
                              </Link>
                            </td>
                            <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                              {inv.customer_name || "—"}
                            </td>
                            <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300">
                              {getInvoiceType(inv) || "—"}
                            </td>
                            <td className="px-4 py-2.5 text-right text-slate-900 dark:text-white">
                              {formatPlain(inv.total_amount)}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right ${unpaid > 0 ? "text-red-700 dark:text-red-400" : "text-slate-900 dark:text-white"}`}
                            >
                              {formatPlain(unpaid)}
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-sm text-slate-500 dark:text-slate-400"
                        >
                          No invoices found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          <div className="min-w-0 space-y-4">
            {/* BY TYPE / STATUS */}
            <Card title={`${period} by ${breakdownMode}`}>
              <RankedList
                isLoading={isLoading}
                emptyMessage="No invoice breakdown data available."
                rows={salesBreakdown.map((item) => ({
                  key: item.status,
                  name: item.status,
                  sub: `${item.count} invoices`,
                  amount: Number(item.amount) || 0,
                }))}
              />
            </Card>

            {/* TOP 5 CUSTOMERS */}
            <Card
              title={
                <>
                  Top customers{" "}
                  <span className="text-xs font-normal text-slate-500">
                    ({period.toLowerCase()})
                  </span>
                </>
              }
              action={<ViewAll href="/dashboard/customers" />}
            >
              <RankedList
                isLoading={isLoading}
                emptyMessage="No customer data available for the selected period."
                rows={topFive(topCustomers).map((c, i) => ({
                  key: c.customer_id || c.customer_code || i,
                  name: c.customer_name,
                  sub: `${formatNumber(c.invoice_count)} invoices`,
                  amount: Number(c.total_sales) || 0,
                }))}
              />
            </Card>

            {/* TOP 5 PRODUCTS */}
            <Card
              title={
                <>
                  Top products{" "}
                  <span className="text-xs font-normal text-slate-500">
                    ({period.toLowerCase()})
                  </span>
                </>
              }
              action={<ViewAll href="/dashboard/products" />}
            >
              <RankedList
                isLoading={isLoading}
                emptyMessage="Top products will appear here."
                rows={topFive(topProducts).map((p, i) => ({
                  key: p.product_id || p.product_code || i,
                  name: p.product_name,
                  sub: `${formatNumber(p.units_sold)} units`,
                  amount: Number(p.total_sales) || 0,
                }))}
              />
            </Card>
          </div>
        </section>

        {/* FOOTER INFO */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-5 text-xs text-slate-400 dark:border-slate-800">
          <p>Sales Dashboard</p>
          <p>
            {lastUpdated
              ? `Last refreshed at ${lastUpdated}`
              : "Preparing dashboard..."}
          </p>
        </div>
      </div>
    </div>
  );
}
