
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import TerminalBanner from "./TerminalBanner";

const emptyForm = {
  code: "",
  name: "",
  userId: "",
  warehouseId: "",
  accountId: "",
  paymentMethods: ["Cash"],
  priceType: "Retail",
  isActive: true,
};

export default function PosTerminalsPage() {
  const router = useRouter();

  const [terminals, setTerminals] = useState([]);
  const [users, setUsers] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [setup, setSetup] = useState({
    customerId: "",
    warehouseId: "",
    accountId: "",
  });

  function resumeTerminal(id) {
    const params = new URLSearchParams({
      terminal_id: String(id),
      customer_id: setup.customerId,
      warehouse_id: setup.warehouseId,
      account_id: setup.accountId,
    });

    router.push(`/dashboard/pos?${params.toString()}`);
  }
async function loadAll() {
  try {
    const [t, o, a] = await Promise.all([
      fetch("/api/pos-terminals").then((r) => r.json()),
      fetch("/api/pos-terminals/options").then((r) => r.json()),
      fetch("/api/accounts", { cache: "no-store" }).then((r) => r.json()),
    ]);

    setTerminals(t.terminals || []);
    setUsers(o.users || []);
    setWarehouses(o.warehouses || []);

   const accountRows = a.accounts || a.rows || [];
    setAccounts(accountRows);
    console.log("Accounts API:", a);
console.log("Filtered Accounts:", accountRows);
  } catch {
    setMessage("Data load nahi ho saka.");
  }
}

useEffect(() => {
  loadAll();
}, []);

  function change(e) {
    const { name, value, type, checked } = e.target;

    setForm((old) => ({
      ...old,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function togglePayment(method) {
    setForm((old) => ({
      ...old,
      paymentMethods: old.paymentMethods.includes(method)
        ? old.paymentMethods.filter((x) => x !== method)
        : [...old.paymentMethods, method],
    }));
  }

  function openForm() {
    setForm(emptyForm);
    setMessage("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setForm(emptyForm);
    setMessage("");
  }

  async function save(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const res = await fetch("/api/pos-terminals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code: form.code.trim(),
          name: form.name.trim(),
          userId: Number(form.userId),
          warehouseId: Number(form.warehouseId),
          accountId: Number(form.accountId),
          paymentMethods: form.paymentMethods,
          priceType: form.priceType,
          isActive: form.isActive,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setMessage(data.message || "Terminal save nahi hua.");
        return;
      }

      await loadAll();
      setShowForm(false);
      setForm(emptyForm);
      setMessage("Terminal successfully create ho gaya.");
    } catch {
      setMessage("Server se connection nahi ho saka.");
    } finally {
      setLoading(false);
    }
  }

  async function closeTerminal(id) {
    setMessage("Close session API abhi connect karni baqi hai.");
  }

  const input =
    "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500";

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
      {!showForm ? (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                POS Terminals
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Manage your POS terminals
              </p>
            </div>

            <button
              type="button"
              onClick={openForm}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              + Create Terminal
            </button>
          </div>

          {message && (
            <p className="mb-4 rounded-lg bg-indigo-50 p-3 text-sm text-indigo-700">
              {message}
            </p>
          )}

          <TerminalBanner onSetupChange={setSetup} />

          {/* POS Action Cards */}
          <h2 className="mb-3 mt-6 text-xl font-bold text-slate-800">
    Quick Actions
</h2>
          <div className="mb-8 mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/pos?panel=held")
              }
              className="rounded-2xl border border-indigo-100 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-100 text-xl">
                📋
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                Held Sales
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                View and resume saved sales
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/pos?panel=orders")
              }
              className="rounded-2xl border border-indigo-100 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-xl">
                🧾
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                View Orders
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                View previous sales and invoices
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                router.push("/dashboard/pos?panel=scan")
              }
              className="rounded-2xl border border-indigo-100 bg-white p-6 text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-xl">
                🔍
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                Quick Scan
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                Open POS barcode scanner
              </p>
            </button>
          </div>

          {/* Terminal Cards */}
          <div className="mb-4">
            <h2 className="text-xl font-bold text-slate-800">
              Available Terminals
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Select a terminal to start your sale
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {terminals.length === 0 ? (
              <div className="col-span-full rounded-xl border bg-white p-10 text-center text-slate-500">
                No terminals found. Create your first terminal.
              </div>
            ) : (
              terminals.map((t) => (
                <div
                  key={t.id}
                  className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"
                >
                  <div className="mb-4 flex items-start justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800">
                        {t.name}
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Code: {t.code || "-"}
                      </p>
                    </div>

                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        t.is_active
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {t.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>

                  <div className="space-y-3 border-t border-slate-100 py-4 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">User</span>
                      <span className="font-medium text-slate-800">
                        {t.full_name || t.username || "-"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Warehouse</span>
                      <span className="font-medium text-slate-800">
                        {t.warehouse_name || "-"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span className="text-slate-500">Session</span>
                      <span
                        className={`font-semibold ${
                          t.status === "open"
                            ? "text-green-600"
                            : "text-slate-500"
                        }`}
                      >
                        {t.status || "closed"}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => resumeTerminal(t.id)}
                      disabled={!t.is_active}
                      className="flex-1 rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      Resume
                    </button>

                    <button
                      type="button"
                      onClick={() => closeTerminal(t.id)}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <>
          <div className="mb-6 flex items-center gap-4">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border bg-white px-4 py-2 text-sm hover:bg-slate-100"
            >
              ← Back
            </button>

            <div>
              <h1 className="text-2xl font-bold text-slate-800">
                Create Terminal
              </h1>
              <p className="text-sm text-slate-500">
                Enter terminal details below
              </p>
            </div>
          </div>

          <form
            onSubmit={save}
            className="max-w-4xl space-y-5 rounded-xl border bg-white p-6"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Terminal Code
                </label>
                <input
                  name="code"
                  value={form.code}
                  onChange={change}
                  className={input}
                  placeholder="Enter terminal code"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Terminal Name
                </label>
                <input
                  name="name"
                  value={form.name}
                  onChange={change}
                  className={input}
                  placeholder="Enter terminal name"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  User
                </label>
                <select
                  name="userId"
                  value={form.userId}
                  onChange={change}
                  className={input}
                  required
                >
                  <option value="">Select User</option>
                  {users.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.full_name} ({u.username})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Warehouse
                </label>
                <select
                  name="warehouseId"
                  value={form.warehouseId}
                  onChange={change}
                  className={input}
                  required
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
  <label className="mb-1 block text-sm font-medium">
    Cash / Bank Account
  </label>

  <select
    name="accountId"
    value={form.accountId || ""}
    onChange={change}
    className={input}
    required
  >
    <option value="">Select Account</option>

    {accounts.map((a) => (
      <option key={a.account_id} value={a.account_id}>
        {a.account_name}
      </option>
    ))}
  </select>
</div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Price Type
                </label>
                <select
                  name="priceType"
                  value={form.priceType}
                  onChange={change}
                  className={input}
                >
                  <option value="Retail">Retail</option>
                  <option value="Wholesale">Wholesale</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Payment Methods
              </label>

              <div className="flex flex-wrap gap-5">
                {["Cash", "Card", "Customer Credit"].map((method) => (
                  <label
                    key={method}
                    className="flex items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={form.paymentMethods.includes(method)}
                      onChange={() => togglePayment(method)}
                    />
                    {method}
                  </label>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isActive"
                checked={form.isActive}
                onChange={change}
              />
              Active Terminal
            </label>

            {message && (
              <p className="text-sm text-red-600">{message}</p>
            )}

            <div className="flex gap-3 border-t pt-5">
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {loading ? "Saving..." : "Save Terminal"}
              </button>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border px-6 py-2.5 text-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
