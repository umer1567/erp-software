
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

const DEMO_ACCOUNTS = [
  { account_id: 2, account_code: "1100", account_name: "Cash" },
  { account_id: 4, account_code: "1200", account_name: "Bank" },
  { account_id: 6, account_code: "1300", account_name: "Accounts Receivable" },
  { account_id: 13, account_code: "4100", account_name: "Sales Revenue" },
  { account_id: 49, account_code: "4200", account_name: "Sales Returns & Allowances" },
];

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function SalesReturnPage() {
  const router = useRouter();

  const [accounts, setAccounts] = useState([]);
  const [creditAccounts, setCreditAccounts] = useState([]);
  const [allRows, setAllRows] = useState([]);
  const [rows, setRows] = useState([]);

  const [customer, setCustomer] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [item, setItem] = useState("");
  const [creditAccount, setCreditAccount] = useState("6");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [createdMemo, setCreatedMemo] = useState(null);

  useEffect(() => {
    fetch("/api/chart-of-accounts?type=sales")
      .then((r) => r.json())
      .then((data) => {
        setAccounts(
          Array.isArray(data) && data.length
            ? data
            : DEMO_ACCOUNTS.filter((a) => a.account_code === "4200")
        );
      })
      .catch(() =>
        setAccounts(
          DEMO_ACCOUNTS.filter((a) => a.account_code === "4200")
        )
      );

    fetch("/api/chart-of-accounts?type=credit")
      .then((r) => r.json())
      .then((data) => {
        setCreditAccounts(
          Array.isArray(data) && data.length
            ? data
            : DEMO_ACCOUNTS.filter((a) =>
                ["1100", "1200", "1300"].includes(a.account_code)
              )
        );
      })
      .catch(() =>
        setCreditAccounts(
          DEMO_ACCOUNTS.filter((a) =>
            ["1100", "1200", "1300"].includes(a.account_code)
          )
        )
      );

    fetch("/api/sales-invoice-lines")
      .then((r) => r.json())
      .then((data) => {
        if (!Array.isArray(data)) {
          setMessage({
            type: "error",
            text: data.error || "Invoice lines load nahi ho sakin.",
          });
          return;
        }

        const base = data.map((d) => {
          const qty = Number(d.quantity) || 0;

          return {
            id: d.invoice_item_id,
            invoiceId: d.invoice_id,
            productId: d.product_id,
            customerId: d.customer_id,
            invoiceDate: String(d.invoice_date).slice(0, 10),
            invoiceNo: d.invoice_number,
            customer: d.customer_name || "",
            item: d.product_name || "",
            uom: d.uom || "",
            balanceQty: qty,
            invoiceQty: qty,
            rate: Number(d.unit_price) || 0,
            selected: false,
            returnQty: "",
            accountCode: "49",
          };
        });

        setAllRows(base);
        setRows(base);
      })
      .catch(() => {
        setMessage({
          type: "error",
          text: "Invoice lines load nahi ho sakin.",
        });
      });
  }, []);

  const customers = useMemo(
    () => [...new Set(allRows.map((r) => r.customer))],
    [allRows]
  );

  const invoices = useMemo(
    () =>
      [
        ...new Set(
          allRows
            .filter((r) => !customer || r.customer === customer)
            .map((r) => r.invoiceNo)
        ),
      ],
    [allRows, customer]
  );

  const items = useMemo(
    () => [...new Set(allRows.map((r) => r.item))],
    [allRows]
  );

  const visible = rows.filter(
    (r) =>
      (!customer || r.customer === customer) &&
      (!invoiceNo || r.invoiceNo === invoiceNo) &&
      (!item || r.item === item) &&
      (!search ||
        Object.values(r)
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()))
  );

  const update = (id, patch) =>
    setRows((rs) =>
      rs.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );

  const allSelected =
    visible.length > 0 && visible.every((r) => r.selected);

  const toggleAll = (checked) => {
    const ids = new Set(visible.map((r) => r.id));

    setRows((rs) =>
      rs.map((r) =>
        ids.has(r.id) ? { ...r, selected: checked } : r
      )
    );
  };

  const selected = rows.filter((r) => r.selected);

  const totalReturn = selected.reduce(
    (s, r) => s + Number(r.returnQty || 0) * r.rate,
    0
  );

  const accountInfo = (id) =>
    [...accounts, ...creditAccounts].find(
      (a) => String(a.account_id) === String(id)
    );

  const journalLines = useMemo(() => {
    const active = rows.filter(
      (r) => r.selected && Number(r.returnQty) > 0
    );

    const debitByAccount = {};

    active.forEach((r) => {
      debitByAccount[r.accountCode] =
        (debitByAccount[r.accountCode] || 0) +
        Number(r.returnQty) * r.rate;
    });

    const lines = Object.entries(debitByAccount).map(
      ([accountId, amount]) => {
        const account = accountInfo(accountId);

        return {
          code: account?.account_code || accountId,
          name: account?.account_name || "",
          description: "Sales return",
          debit: amount,
          credit: 0,
        };
      }
    );

    const total = active.reduce(
      (s, r) => s + Number(r.returnQty) * r.rate,
      0
    );

    if (total > 0) {
      const account = accountInfo(creditAccount);

      lines.push({
        code: account?.account_code || creditAccount,
        name: account?.account_name || "",
        description: `Credit memo - ${[
          ...new Set(active.map((r) => r.invoiceNo)),
        ].join(", ")}`,
        debit: 0,
        credit: total,
      });
    }

    return lines;
  }, [rows, creditAccount, accounts, creditAccounts]);

  const totalDebit = journalLines.reduce(
    (s, l) => s + l.debit,
    0
  );

  const totalCredit = journalLines.reduce(
    (s, l) => s + l.credit,
    0
  );

  const difference = Math.abs(totalDebit - totalCredit);

  const onReturnQty = (r, value) => {
    const qty = Math.max(
      0,
      Math.min(Number(value) || 0, r.balanceQty)
    );

    update(r.id, {
      returnQty: value === "" ? "" : qty,
      selected: qty > 0 ? true : r.selected,
    });
  };

  const createCreditMemo = async () => {
    const lines = selected.filter(
      (r) => Number(r.returnQty) > 0
    );

    if (!lines.length) {
      setMessage({
        type: "error",
        text: "Kam az kam ek line select karein aur Return Quantity likhein.",
      });
      return;
    }

    const invoiceIds = [
      ...new Set(lines.map((r) => r.invoiceId)),
    ];

    if (invoiceIds.length !== 1) {
      setMessage({
        type: "error",
        text: "Ek Credit Memo ke liye sirf ek invoice select karein.",
      });
      return;
    }

    if (!creditAccount) {
      setMessage({
        type: "error",
        text: "Credit Account select karein.",
      });
      return;
    }

    setSaving(true);
    setMessage(null);

    try {
      const response = await fetch("/api/sales-returns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          invoiceId: invoiceIds[0],
          creditAccountId: Number(creditAccount),
          lines: lines.map((r) => ({
            invoiceItemId: r.id,
            productId: r.productId,
            quantity: Number(r.returnQty),
            unitPrice: r.rate,
            debitAccountId: Number(r.accountCode),
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || "Credit Memo save nahi hua."
        );
      }

      setCreatedMemo({
        returnId: data.returnId,
        returnNumber: data.returnNumber,
      });

      setMessage({
        type: "ok",
        text: `Credit Memo ${data.returnNumber} successfully save ho gaya. Total: ${fmt(data.totalAmount)}`,
      });
    } catch (error) {
      setMessage({
        type: "error",
        text: error.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const input =
    "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none focus:ring-1 focus:ring-teal-600";

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">
          Sales Return
        </h1>
        <p className="text-sm text-gray-500">
          Invoice select karein, return quantity likhein aur Credit Memo banayein.
        </p>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-base font-semibold text-gray-900">
          Filters
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <label className="text-sm text-gray-600">
            Type
            <select className={input} defaultValue="INVOICE">
              <option value="INVOICE">INVOICE</option>
            </select>
          </label>

          <label className="text-sm text-gray-600">
            Customer
            <select
              className={input}
              value={customer}
              onChange={(e) => {
                setCustomer(e.target.value);
                setInvoiceNo("");
              }}
            >
              <option value="">--- Select ---</option>
              {customers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm text-gray-600">
            Invoice Number
            <select
              className={input}
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
            >
              <option value="">--- Select ---</option>
              {invoices.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>

          <label className="text-sm text-gray-600">
            Items
            <select
              className={input}
              value={item}
              onChange={(e) => setItem(e.target.value)}
            >
              <option value="">--- Select ---</option>
              {items.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-base font-semibold text-gray-900">
            Invoice Lines
          </h2>

          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm text-gray-600">
              Credit Account
              <select
                className={`${input} min-w-[240px]`}
                value={creditAccount}
                onChange={(e) => setCreditAccount(e.target.value)}
              >
                {creditAccounts.map((a) => (
                  <option
                    key={a.account_id}
                    value={a.account_id}
                  >
                    {a.account_code} - {a.account_name}
                  </option>
                ))}
              </select>
            </label>

            <button
              onClick={createCreditMemo}
              disabled={saving}
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Create Credit Memo"}
            </button>

            {createdMemo && (
              <button
                onClick={() =>
                  router.push(
                    `/dashboard/sales-returns/${createdMemo.returnId}`
                  )
                }
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Created Memo
              </button>
            )}

            <button
              onClick={() =>
                router.push("/dashboard/sales-returns")
              }
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Returns List
            </button>
          </div>
        </div>

        {message && (
          <div
            className={`mb-4 rounded-lg px-4 py-2 text-sm ${
              message.type === "ok"
                ? "bg-green-50 text-green-700"
                : "bg-red-50 text-red-700"
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="mb-3 max-w-xs">
          <input
            className={input}
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-teal-600 text-left text-white">
              <tr>
                <th className="px-3 py-2.5">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(e) => toggleAll(e.target.checked)}
                  />
                </th>
                <th className="px-3 py-2.5">Invoice Date</th>
                <th className="px-3 py-2.5">Invoice No</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Item</th>
                <th className="px-3 py-2.5">UOM</th>
                <th className="px-3 py-2.5 text-right">Balance Qty</th>
                <th className="px-3 py-2.5 text-right">Invoice Qty</th>
                <th className="px-3 py-2.5">Return Qty</th>
                <th className="px-3 py-2.5">Account</th>
                <th className="px-3 py-2.5 text-right">Return Amount</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={11}
                    className="px-3 py-8 text-center text-gray-500"
                  >
                    Is filter ke liye koi invoice line nahi mili.
                  </td>
                </tr>
              )}

              {visible.map((r) => (
                <tr
                  key={r.id}
                  className={
                    r.selected ? "bg-teal-50" : "hover:bg-gray-50"
                  }
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={r.selected}
                      onChange={(e) =>
                        update(r.id, {
                          selected: e.target.checked,
                        })
                      }
                    />
                  </td>

                  <td className="px-3 py-2">{r.invoiceDate}</td>
                  <td className="px-3 py-2">{r.invoiceNo}</td>
                  <td className="px-3 py-2">{r.customer}</td>
                  <td className="px-3 py-2">{r.item}</td>
                  <td className="px-3 py-2">{r.uom}</td>
                  <td className="px-3 py-2 text-right">
                    {r.balanceQty}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {r.invoiceQty}
                  </td>

                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      max={r.balanceQty}
                      value={r.returnQty}
                      onChange={(e) =>
                        onReturnQty(r, e.target.value)
                      }
                      className="w-24 rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </td>

                  <td className="px-3 py-2">
                    <select
                      value={r.accountCode}
                      onChange={(e) =>
                        update(r.id, {
                          accountCode: e.target.value,
                        })
                      }
                      className="w-56 rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-teal-600 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option
                          key={a.account_id}
                          value={a.account_id}
                        >
                          {a.account_code} - {a.account_name}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="px-3 py-2 text-right">
                    {fmt(Number(r.returnQty || 0) * r.rate)}
                  </td>
                </tr>
              ))}
            </tbody>

            <tfoot className="bg-gray-50 font-semibold">
              <tr>
                <td colSpan={10} className="px-3 py-2.5 text-right">
                  Total Return Amount
                </td>
                <td className="px-3 py-2.5 text-right">
                  {fmt(totalReturn)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-gray-900">
              Accounting Entries
            </h2>
            <p className="text-sm text-gray-500">
              Credit Memo save hone par yeh entries post hongi.
            </p>
          </div>

          {journalLines.length > 0 && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                difference < 0.005
                  ? "bg-green-50 text-green-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {difference < 0.005 ? "Balanced" : "Unbalanced"}
            </span>
          )}
        </div>

        <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-gray-200 p-4">
            <div className="text-sm text-gray-500">Total Debit</div>
            <div className="text-xl font-semibold text-blue-700">
              {fmt(totalDebit)}
            </div>
          </div>

          <div className="rounded-lg border border-gray-200 p-4">
            <div className="text-sm text-gray-500">Total Credit</div>
            <div className="text-xl font-semibold text-purple-700">
              {fmt(totalCredit)}
            </div>
          </div>

          <div
            className={`rounded-lg border p-4 ${
              difference < 0.005
                ? "border-gray-200"
                : "border-red-300"
            }`}
          >
            <div className="text-sm text-gray-500">Difference</div>
            <div className="text-xl font-semibold text-gray-900">
              {fmt(difference)}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left text-gray-600">
              <tr>
                <th className="px-3 py-2.5">Account Code</th>
                <th className="px-3 py-2.5">Account Name</th>
                <th className="px-3 py-2.5">Description</th>
                <th className="px-3 py-2.5 text-right">Debit</th>
                <th className="px-3 py-2.5 text-right">Credit</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {journalLines.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-3 py-6 text-center text-gray-500"
                  >
                    Line select karke Return Qty likhein, entries yahan nazar aayengi.
                  </td>
                </tr>
              )}

              {journalLines.map((l, i) => (
                <tr key={i}>
                  <td className="px-3 py-2 font-medium">{l.code}</td>
                  <td className="px-3 py-2">{l.name}</td>
                  <td className="px-3 py-2 text-gray-500">
                    {l.description}
                  </td>
                  <td className="px-3 py-2 text-right text-blue-700">
                    {l.debit ? fmt(l.debit) : "-"}
                  </td>
                  <td className="px-3 py-2 text-right text-purple-700">
                    {l.credit ? fmt(l.credit) : "-"}
                  </td>
                </tr>
              ))}
            </tbody>

            {journalLines.length > 0 && (
              <tfoot className="bg-gray-50 font-semibold">
                <tr>
                  <td colSpan={3} className="px-3 py-2.5 text-right">
                    Journal Total
                  </td>
                  <td className="px-3 py-2.5 text-right text-blue-700">
                    {fmt(totalDebit)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-purple-700">
                    {fmt(totalCredit)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
}
