"use client";
import { useEffect, useState } from "react";
import {
    AlertCircle,
    ArrowDownLeft,
    ArrowUpRight,
    CheckCircle2,
    Sparkles,
    X,
} from "lucide-react";

const todayLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
    ).padStart(2, "0")}`;
};

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10";
const labelClass =
    "mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500";

export default function TerminalBanner({ onSetupChange }) {
    const [type, setType] = useState(null); // "RECEIPT" = Cash In, "PAYMENT" = Cash Out
    const [cashAccounts, setCashAccounts] = useState([]);
    const [counterAccounts, setCounterAccounts] = useState([]);
    const [cashAccountId, setCashAccountId] = useState("");
    const [counterAccountId, setCounterAccountId] = useState("");
    const [amount, setAmount] = useState("");
    const [date, setDate] = useState(todayLocal());
    const [reference, setReference] = useState("");
    const [description, setDescription] = useState("");
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [customers, setCustomers] = useState([]);
    const [warehouses, setWarehouses] = useState([]);
    const [accounts, setAccounts] = useState([]);

    const [customerId, setCustomerId] = useState("");
    const [warehouseId, setWarehouseId] = useState("");
    const [setupAccountId, setSetupAccountId] = useState("");
        useEffect(() => {
        async function loadSetupOptions() {
            try {
                const [cRes, wRes, aRes] = await Promise.all([
                    fetch("/api/customers", { cache: "no-store" }),
                    fetch("/api/warehouses", { cache: "no-store" }),
                    fetch("/api/accounts", { cache: "no-store" }),
                ]);

                const [cData, wData, aData] = await Promise.all([

                    cRes.json(),
                    wRes.json(),
                    aRes.json(),
                ]);

                const customerRows = cData.customers || cData.rows || [];
                const warehouseRows = wData.warehouses || wData.rows || [];
        const accountRows = (aData.accounts || aData.rows || []).filter(
    (a) =>
        (a.is_active === true || a.is_active === 1) &&
        (a.is_group === false || a.is_group === 0) &&
        (a.is_cash_bank === true || a.is_cash_bank === 1)
);

                setCustomers(customerRows);
                setWarehouses(warehouseRows);
                setAccounts(accountRows);

                setCustomerId((v) => v || String(customerRows[0]?.customer_id || ""));
                setWarehouseId((v) => v || String(warehouseRows[0]?.warehouse_id || ""));
                setSetupAccountId((v) => v || String(accountRows[0]?.account_id || ""));
            } catch (err) {
                setError(err.message || "Setup options load nahi hue.");
            }
        }

        loadSetupOptions();
    }, []);

    useEffect(() => {
        onSetupChange?.({
            customerId,
            warehouseId,
            accountId: setupAccountId,
        });
    }, [customerId, warehouseId, setupAccountId, onSetupChange]);
    async function open(t) {
        setError("");
        setMessage("");
        setType(t);
        setAmount("");
        setDate(todayLocal());
        setReference("");
        setDescription("");
        setLoading(true);

        try {
            const res = await fetch("/api/cash-movements", { cache: "no-store" });
            const data = await res.json();
            if (!res.ok || data.success === false) {
                throw new Error(data.error || "Cash/bank accounts load nahi hue.");
            }
            const cash = data.cashAccounts || [];
            const counter = data.counterAccounts || [];
            setCashAccounts(cash);
            setCounterAccounts(counter);
            setCashAccountId(String(cash[0]?.account_id || ""));
            setCounterAccountId(String(counter[0]?.account_id || ""));
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    async function submit(e) {
        e.preventDefault();
        setError("");

        if (!cashAccountId || !counterAccountId)
            return setError("Dono accounts select karo.");
        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0)
            return setError("Amount zero se zyada daalo.");
        if (!description.trim()) return setError("Description likho.");

        setSaving(true);
        try {
            const res = await fetch("/api/cash-movements", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    accountId: Number(cashAccountId),
                    counterAccountId: Number(counterAccountId),
                    transactionType: type,
                    amount: Number(amount),
                    date,
                    referenceNumber: reference.trim(),
                    description: description.trim(),
                }),
            });
            const data = await res.json();
            if (!res.ok || data.success === false) {
                throw new Error(data.error || data.message || "Save nahi hua.");
            }
            setType(null);
            setMessage(data.message || "Transaction record ho gayi.");
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <header className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-800 p-5 text-white shadow-xl sm:p-7">
                <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[35px] border-white/[0.06]" />

                <div className="relative flex flex-col justify-between gap-6 xl:flex-row xl:items-center">
                    <div>
                        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-indigo-200">
                            <Sparkles size={15} />
                            Sales workspace
                        </div>
                        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                            Point of Sale
                        </h1>
                        <p className="mt-2 max-w-xl text-sm leading-6 text-indigo-100/80">
                            A smarter checkout experience for managing products,
                            inventory, payments and customer invoices.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => open("RECEIPT")}
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-emerald-400"
                        >
                            <ArrowDownLeft size={17} />
                            Cash In
                        </button>
                        <button
                            type="button"
                            onClick={() => open("PAYMENT")}
                            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-white/20"
                        >
                            <ArrowUpRight size={17} />
                            Cash Out
                        </button>
                    </div>
                </div>
            </header>
            <h2 className="mb-3 text-xl font-bold text-slate-800">
    Sale Information
</h2>
            <div className="mb-6 grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-3">
    <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
            Customer
        </label>
        <select
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
        >
            <option value="">Select Customer</option>
            {customers.map((c) => (
                <option key={c.customer_id} value={c.customer_id}>
                    {c.customer_name}
                </option>
            ))}
        </select>
    </div>

    <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
            Warehouse
        </label>
        <select
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
        >
            <option value="">Select Warehouse</option>
            {warehouses.map((w) => (
                <option key={w.warehouse_id} value={w.warehouse_id}>
                    {w.warehouse_name}
                </option>
            ))}
        </select>
    </div>

    <div>
        <label className="mb-2 block text-sm font-semibold text-slate-700">
            Cash / Bank Account
        </label>
        <select
            value={setupAccountId}
            onChange={(e) => setSetupAccountId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
        >
            <option value="">Select Account</option>
            {accounts.map((a) => (
                <option key={a.account_id} value={a.account_id}>
                    {a.account_name}
                </option>
            ))}
        </select>
    </div>
</div>

            {message && (
                <div className="mb-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                    <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
                    <div className="flex-1">{message}</div>
                    <button type="button" onClick={() => setMessage("")}>
                        <X size={18} />
                    </button>
                </div>
            )}

            {type && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
                    onMouseDown={(e) => e.target === e.currentTarget && setType(null)}
                >
                    <form
                        onSubmit={submit}
                        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
                    >
                        <div className="mb-5 flex items-center justify-between">
                            <h2 className="text-lg font-extrabold text-slate-900">
                                {type === "RECEIPT" ? "Cash In" : "Cash Out"}
                            </h2>
                            <button type="button" onClick={() => setType(null)}>
                                <X size={20} />
                            </button>
                        </div>

                        {error && (
                            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                                {error}
                            </div>
                        )}

                        {loading ? (
                            <p className="py-8 text-center text-sm text-slate-500">
                                Accounts load ho rahe hain...
                            </p>
                        ) : (
                            <div className="grid gap-4">
                                <div>
                                    <label className={labelClass}>Cash / Bank account</label>
                                    <select
                                        className={inputClass}
                                        value={cashAccountId}
                                        onChange={(e) => setCashAccountId(e.target.value)}
                                    >
                                        {cashAccounts.map((a) => (
                                            <option key={a.account_id} value={a.account_id}>
                                                {a.account_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className={labelClass}>Counter account</label>
                                    <select
                                        className={inputClass}
                                        value={counterAccountId}
                                        onChange={(e) => setCounterAccountId(e.target.value)}
                                    >
                                        {counterAccounts.map((a) => (
                                            <option key={a.account_id} value={a.account_id}>
                                                {a.account_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={labelClass}>Amount</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            className={inputClass}
                                            value={amount}
                                            onChange={(e) => setAmount(e.target.value)}
                                        />
                                    </div>
                                    <div>
                                        <label className={labelClass}>Date</label>
                                        <input
                                            type="date"
                                            className={inputClass}
                                            value={date}
                                            onChange={(e) => setDate(e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className={labelClass}>Reference (optional)</label>
                                    <input
                                        className={inputClass}
                                        value={reference}
                                        onChange={(e) => setReference(e.target.value)}
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>Description</label>
                                    <input
                                        className={inputClass}
                                        value={description}
                                        onChange={(e) => setDescription(e.target.value)}
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                                >
                                    {saving ? "Saving..." : "Save"}
                                </button>
                            </div>
                        )}
                    </form>
                </div>
            )}
        </>
    );
}