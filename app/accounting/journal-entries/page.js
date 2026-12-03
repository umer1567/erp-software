
"use client";

import { useEffect, useState } from "react";

export default function JournalEntriesPage() {
  const [accounts, setAccounts] = useState([]);
  const [journals, setJournals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    journalNumber: "",
    journalDate: new Date().toISOString().slice(0, 10),
    description: "",
    referenceType: "",
    referenceId: "",
  });

  const [items, setItems] = useState([
    { accountId: "", description: "", debit: "", credit: "" },
    { accountId: "", description: "", debit: "", credit: "" },
  ]);

  const totalDebit = items.reduce(
    (sum, item) => sum + Number(item.debit || 0),
    0
  );

  const totalCredit = items.reduce(
    (sum, item) => sum + Number(item.credit || 0),
    0
  );

  const isBalanced =
    Math.abs(totalDebit - totalCredit) < 0.01;

  async function loadData() {
    setLoading(true);
    setError("");

    try {
      const [accountsResponse, journalsResponse] =
        await Promise.all([
          fetch("/api/accounts", { cache: "no-store" }),
          fetch("/api/journal-entries", { cache: "no-store" }),
        ]);

      const accountsData = await accountsResponse.json();
      const journalsData = await journalsResponse.json();

      if (!accountsResponse.ok || !accountsData.success) {
        throw new Error(
          accountsData.message || "Accounts load nahi ho sake."
        );
      }

      if (!journalsResponse.ok || !journalsData.success) {
        throw new Error(
          journalsData.message || "Journal entries load nahi ho sakin."
        );
      }

      setAccounts(
        (accountsData.accounts || []).filter(
          (account) => account.is_active && !account.is_group
        )
      );

      setJournals(journalsData.journals || []);
    } catch (err) {
      setError(err.message || "Data load karne mein error.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateForm(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function updateItem(index, field, value) {
    setItems((previous) =>
      previous.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addRow() {
    setItems((previous) => [
      ...previous,
      { accountId: "", description: "", debit: "", credit: "" },
    ]);
  }

  function removeRow(index) {
    if (items.length <= 2) {
      setError("Kam az kam 2 journal lines zaroori hain.");
      return;
    }

    setItems((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  function resetForm() {
    setForm({
      journalNumber: "",
      journalDate: new Date().toISOString().slice(0, 10),
      description: "",
      referenceType: "",
      referenceId: "",
    });

    setItems([
      { accountId: "", description: "", debit: "", credit: "" },
      { accountId: "", description: "", debit: "", credit: "" },
    ]);
  }

  async function saveJournal(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (items.length < 2) {
      setError("Kam az kam 2 accounts select karo.");
      return;
    }

    const preparedItems = items.map((item) => ({
      accountId: Number(item.accountId),
      description: item.description,
      debit: Number(item.debit || 0),
      credit: Number(item.credit || 0),
    }));

    if (
      preparedItems.some(
        (item) =>
          !item.accountId ||
          (!item.debit && !item.credit) ||
          (item.debit > 0 && item.credit > 0) ||
          item.debit < 0 ||
          item.credit < 0
      )
    ) {
      setError("Har line mein account aur sirf debit ya credit amount enter karo.");
      return;
    }

    if (!isBalanced) {
      setError("Total Debit aur Credit equal hone chahiye.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/journal-entries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          referenceId: form.referenceId
            ? Number(form.referenceId)
            : null,
          items: preparedItems,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Journal save nahi ho saki."
        );
      }

      setMessage(data.message || "Journal successfully save ho gayi.");
      resetForm();
      await loadData();
    } catch (err) {
      setError(err.message || "Journal save karne mein error.");
    } finally {
      setSaving(false);
    }
  }

  function formatAmount(value) {
    return Number(value || 0).toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* HEADER */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-3xl font-bold text-slate-800">
              Journal Entries
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create and manage accounting journal entries
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-100"
          >
            Refresh Data
          </button>
        </div>

        {/* MESSAGES */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        {/* SUMMARY CARDS */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total Journal Entries</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-800">
              {journals.length}
            </h2>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total Debit</p>
            <h2 className="mt-2 text-2xl font-bold text-blue-600">
              {formatAmount(totalDebit)}
            </h2>
          </div>

          <div className="rounded-2xl border border-green-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Total Credit</p>
            <h2 className="mt-2 text-2xl font-bold text-green-600">
              {formatAmount(totalCredit)}
            </h2>
          </div>
        </div>

        {/* CREATE JOURNAL FORM */}
        <form
          onSubmit={saveJournal}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-5">
            <h2 className="text-xl font-bold text-slate-800">
              Create New Journal Entry
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter journal information and debit / credit details
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Journal Number
              </label>
              <input
                type="text"
                value={form.journalNumber}
                onChange={(e) =>
                  updateForm("journalNumber", e.target.value)
                }
                placeholder="Auto generate if empty"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Journal Date *
              </label>
              <input
                type="date"
                required
                value={form.journalDate}
                onChange={(e) =>
                  updateForm("journalDate", e.target.value)
                }
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Reference Type
              </label>
              <input
                type="text"
                value={form.referenceType}
                onChange={(e) =>
                  updateForm("referenceType", e.target.value)
                }
                placeholder="e.g. Manual"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Reference ID
              </label>
              <input
                type="number"
                value={form.referenceId}
                onChange={(e) =>
                  updateForm("referenceId", e.target.value)
                }
                placeholder="Optional"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Description
              </label>
              <input
                type="text"
                value={form.description}
                onChange={(e) =>
                  updateForm("description", e.target.value)
                }
                placeholder="Enter journal description"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {/* JOURNAL LINES */}
          <div className="px-6 pb-6">
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h3 className="text-lg font-bold text-slate-800">
                Journal Account Lines
              </h3>

              <button
                type="button"
                onClick={addRow}
                className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                + Add Account
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3">Debit</th>
                    <th className="px-4 py-3">Credit</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {items.map((item, index) => (
                    <tr key={index}>
                      <td className="p-3">
                        <select
                          required
                          value={item.accountId}
                          onChange={(e) =>
                            updateItem(index, "accountId", e.target.value)
                          }
                          className="w-full min-w-[220px] rounded-lg border border-slate-300 px-3 py-2.5"
                        >
                          <option value="">Select Account</option>

                          {accounts.map((account) => (
                            <option
                              key={account.account_id}
                              value={account.account_id}
                            >
                              {account.account_code} - {account.account_name}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="p-3">
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            updateItem(index, "description", e.target.value)
                          }
                          placeholder="Description"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2.5"
                        />
                      </td>

                      <td className="p-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.debit}
                          onChange={(e) =>
                            updateItem(index, "debit", e.target.value)
                          }
                          placeholder="0.00"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2.5"
                        />
                      </td>

                      <td className="p-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.credit}
                          onChange={(e) =>
                            updateItem(index, "credit", e.target.value)
                          }
                          placeholder="0.00"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2.5"
                        />
                      </td>

                      <td className="p-3">
                        <button
                          type="button"
                          onClick={() => removeRow(index)}
                          className="rounded-lg bg-red-50 px-3 py-2 text-red-600 hover:bg-red-100"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* TOTALS */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-blue-50 p-4">
                <p className="text-sm text-blue-700">Total Debit</p>
                <p className="mt-1 text-xl font-bold text-blue-800">
                  {formatAmount(totalDebit)}
                </p>
              </div>

              <div className="rounded-xl bg-green-50 p-4">
                <p className="text-sm text-green-700">Total Credit</p>
                <p className="mt-1 text-xl font-bold text-green-800">
                  {formatAmount(totalCredit)}
                </p>
              </div>

              <div className="rounded-xl bg-slate-100 p-4">
                <p className="text-sm text-slate-600">Difference</p>
                <p className="mt-1 text-xl font-bold text-slate-800">
                  {formatAmount(Math.abs(totalDebit - totalCredit))}
                </p>
                <p className={`mt-1 text-xs font-semibold ${
                  isBalanced ? "text-green-600" : "text-red-600"
                }`}>
                  {isBalanced ? "Balanced" : "Not Balanced"}
                </p>
              </div>
            </div>

            {/* SAVE BUTTON */}
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-300 px-6 py-3 font-semibold text-slate-700 hover:bg-slate-50"
              >
                Clear
              </button>

              <button
                type="submit"
                disabled={saving || loading || !isBalanced}
                className="rounded-xl bg-blue-600 px-7 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Journal Entry"}
              </button>
            </div>
          </div>
        </form>

        {/* JOURNAL HISTORY */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 px-6 py-5">
            <h2 className="text-xl font-bold text-slate-800">
              Journal Entries History
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Previously saved journal entries
            </p>
          </div>

          {loading ? (
            <div className="p-8 text-center text-slate-500">
              Loading journal entries...
            </div>
          ) : journals.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              No journal entries found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] text-left text-sm">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-5 py-4">Journal No.</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Description</th>
                    <th className="px-5 py-4">Debit</th>
                    <th className="px-5 py-4">Credit</th>
                    <th className="px-5 py-4">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {journals.map((journal) => (
                    <tr key={journal.journal_id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold text-blue-700">
                        {journal.journal_number}
                      </td>

                      <td className="px-5 py-4">
                        {journal.journal_date
                          ? new Date(journal.journal_date).toLocaleDateString()
                          : "-"}
                      </td>

                      <td className="px-5 py-4">
                        {journal.description || "-"}
                      </td>

                      <td className="px-5 py-4 font-medium text-blue-700">
                        {formatAmount(journal.total_debit)}
                      </td>

                      <td className="px-5 py-4 font-medium text-green-700">
                        {formatAmount(journal.total_credit)}
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                          {journal.status || "POSTED"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
