"use client";

import { useEffect, useState } from "react";

const EMPLOYEES_API = "/api/hr/attendance";
const BANK_ACCOUNTS_API = "/api/accounts?postingOnly=true";


// Safe JSON reader: empty or non-JSON server replies no longer crash the page
const readJson = async (res) => {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 200) };
  }
};

const today = () => new Date().toISOString().slice(0, 10);

export default function EmployeeVoucherForm({ config }) {
  const emptyLine = () => ({
    employee: "",
    memo: "",
    ...Object.fromEntries(config.amountCols.map((c) => [c.key, ""])),
  });

  const emptyHead = () => ({
    status: "APPROVED",
    subsidiary: "Goldenlake Integrated Solutions",
    date: today(),
    type: "",
    location: "Finish Goods Store",
    bankAccount: "",
    chequeNumber: "",
    department: "",
    dueDate: "",
    chequeDate: "",
    project: "",
    memo: "",
  });

  const [head, setHead] = useState(emptyHead());
  const [lines, setLines] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [manualName, setManualName] = useState("");
  const [preview, setPreview] = useState(false);
  const [balances, setBalances] = useState({});
  const [saved, setSaved] = useState([]);
  const [ledgerFor, setLedgerFor] = useState(null);
  const [ledgerRows, setLedgerRows] = useState([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // listing / create / view / edit
  const [screen, setScreen] = useState("list");
  const [recordId, setRecordId] = useState(null);
  const [transactionNo, setTransactionNo] = useState("");
  const [loadingRecord, setLoadingRecord] = useState(false);

  const boxCls =
    "w-full h-11 border border-gray-300 rounded-lg px-3 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500";

  const cellInput =
    "w-full border border-gray-300 rounded-md px-2 py-1.5 text-sm outline-none focus:ring-2 focus:ring-blue-500";

  const fmt = (n) =>
    Number(n || 0).toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const set = (k, v) => setHead((h) => ({ ...h, [k]: v }));

  const setLine = (i, k, v) =>
    setLines((l) =>
      l.map((r, idx) => (idx === i ? { ...r, [k]: v } : r))
    );

  const addEmployee = (name) => {
    const n = (name || "").trim();
    if (!n) return;

    setLines((l) =>
      l.some((r) => r.employee === n)
        ? l
        : [...l, { ...emptyLine(), employee: n }]
    );
  };

  const delRow = (i) =>
    setLines((l) => l.filter((_, idx) => idx !== i));

  const total = (key) =>
    lines.reduce((s, r) => s + (parseFloat(r[key]) || 0), 0);

  const blank = () => {
    setHead(emptyHead());
    setLines([]);
    setRecordId(null);
    setTransactionNo("");
    setManualName("");
  };

  // Employees list
  useEffect(() => {
    let off = false;

    fetch(EMPLOYEES_API)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const arr = Array.isArray(d)
          ? d
          : d.employees || d.data || d.rows || [];

        const list = arr
          .map((e) => ({
            id: e.id ?? e.employee_id ?? e.name,
            name:
              e.employee_name ||
              e.name ||
              e.full_name ||
              [e.first_name, e.last_name].filter(Boolean).join(" "),
          }))
          .filter((e) => e.name);

        if (!off) setEmployees(list);
      })
      .catch(() => {});

    return () => {
      off = true;
    };
  }, []);

  // Bank / Cash accounts
  useEffect(() => {
    let off = false;

    fetch(BANK_ACCOUNTS_API, {
      credentials: "same-origin",
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const arr = Array.isArray(d) ? d : d.accounts || [];

        const list = arr
          .filter(
            (a) =>
              a.is_cash_bank === true ||
              a.is_cash_bank === 1 ||
              a.isCashBank === true
          )
          .map((a) => `${a.account_code} - ${a.account_name}`);

        if (!off) setBankAccounts(list);
      })
      .catch(() => {});

    return () => {
      off = true;
    };
  }, []);

  // Saved transactions list
  const loadSaved = async () => {
    try {
      const res = await fetch(config.api, { cache: "no-store" });
      const d = await readJson(res);

      if (!res.ok) throw new Error(d.message || "List load failed");

      setSaved(d.rows || []);
    } catch (error) {
      console.error(error);
      alert("Saved entries load nahi ho sakin.");
    }
  };

  useEffect(() => {
    loadSaved();
  }, [config.api]);

  // Employee balances
  const loadBalances = () =>
    fetch(
      `/api/hr/employee-balances?type=${config.balanceType || "advance"}`
    )
      .then((r) => readJson(r))
      .then((d) => {
        const map = {};

        (d.balances || []).forEach((b) => {
          map[String(b.employee).trim().toLowerCase()] = b;
        });

        setBalances(map);
      })
      .catch(() => {});

  useEffect(() => {
    loadBalances();
  }, [config.balanceType]);

  const bal = (name) => {
    const b = balances[String(name).trim().toLowerCase()] || {};
    const taken = Number(b.taken || 0);
    const returned = Number(b.returned || 0);

    return { taken, returned, left: taken - returned };
  };

  const balTotal = (key) =>
    lines.reduce((s, r) => s + bal(r.employee)[key], 0);

  // Create new transaction
  const createNew = () => {
    blank();
    setPreview(false);
    setScreen("create");
  };

  // Load one transaction for View / Edit
  const openRecord = async (id, action) => {
    try {
      setLoadingRecord(true);

      const res = await fetch(`${config.api}?id=${id}`, {
        cache: "no-store",
      });

      const d = await readJson(res);

      if (!res.ok || !d.success) {
        throw new Error(d.message || "Transaction load failed");
      }

      setRecordId(id);
      setTransactionNo(d.head.transaction_no || "");

      setHead({
        ...emptyHead(),
        ...d.head,
      });

      const loadedLines = (d.lines || []).map((line) => ({
        ...emptyLine(),
        ...line,
        amount: line.amount ?? "",
      }));

      setLines(loadedLines);
      setManualName("");
      setPreview(false);
      setScreen(action);
    } catch (error) {
      alert(error.message || "Record open nahi ho saka.");
    } finally {
      setLoadingRecord(false);
    }
  };

  // Save new or edited transaction
  const save = async () => {
    if (!lines.length) {
      alert("Please select at least one employee.");
      return;
    }

    try {
      const isEdit = screen === "edit";

      const res = await fetch(config.api, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...head,
          lines,
          ...(isEdit ? { id: recordId } : {}),
        }),
      });

      const d = await readJson(res);

      if (!res.ok || !d.success) {
        throw new Error(d.message || "Save failed");
      }

      alert(isEdit ? "Updated successfully" : "Saved successfully");

      setPreview(false);
      blank();
      setScreen("list");

      await loadSaved();
      loadBalances();
    } catch (error) {
      alert(error.message || "Save failed - API check karein");
    }
  };

  // Delete transaction
  const deleteRecord = async (id) => {
    if (!window.confirm("Kya aap ye transaction delete karna chahti hain?")) {
      return;
    }

    try {
      const res = await fetch(`${config.api}?id=${id}`, {
        method: "DELETE",
      });

      const d = await readJson(res);

      if (!res.ok || !d.success) {
        throw new Error(d.message || "Delete failed");
      }

      alert("Deleted successfully");
      await loadSaved();
      loadBalances();
    } catch (error) {
      alert(error.message || "Delete failed");
    }
  };

  // Employee ledger
  const openLedger = (name) => {
    setLedgerFor(name);
    setLedgerRows([]);
    setLedgerLoading(true);

    fetch(`/api/hr/employee-ledger?employee=${encodeURIComponent(name)}`)
      .then((r) => readJson(r))
      .then((d) => setLedgerRows(d.rows || []))
      .catch(() => setLedgerRows([]))
      .finally(() => setLedgerLoading(false));
  };

  const fields = [
    {
      k: "status",
      label: "Status",
      req: true,
      options: ["APPROVED", "PENDING", "REJECTED"],
    },
    {
      k: "subsidiary",
      label: "Subsidiary",
      req: true,
      options: ["Goldenlake Integrated Solutions"],
    },
    { k: "date", label: config.dateLabel, type: "date", req: true },
    {
      k: "type",
      label: config.typeLabel,
      req: true,
      options: config.typeOptions,
    },
    {
      k: "location",
      label: "Locations",
      req: true,
      options: ["Finish Goods Store"],
    },
    {
      k: "bankAccount",
      label: "Bank Account",
      req: true,
      ph: "Enter Bank Account",
      options: bankAccounts.length > 0 ? bankAccounts : undefined,
    },
    { k: "chequeNumber", label: "Cheque Number", ph: "Enter Cheque Number" },
    { k: "chequeDate", label: "Cheque Date", type: "date" },
    { k: "dueDate", label: config.dueLabel, type: "date", req: true },
    { k: "department", label: "Department", ph: "Enter Department" },
    { k: "project", label: "Project", ph: "Enter Project" },
    { k: "memo", label: "Memo", ph: "Enter Memo" },
  ];

  // ============================================================
  // Report-style preview (same look as Daily Sales Report preview)
  // ============================================================
  const previewPage = () => {
    const closePreview = () => setPreview(false);

    const printDate = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const infoRows = [
      ["Transaction No", transactionNo || "TO BE GENERATED"],
      [config.dateLabel, head.date],
      ["Status", head.status],
      ["Subsidiary", head.subsidiary],
      [config.typeLabel, head.type],
      ["Location", head.location],
      ["Bank Account", head.bankAccount],
      ["Cheque Number", head.chequeNumber],
      ["Cheque Date", head.chequeDate],
      [config.dueLabel, head.dueDate],
      ["Department", head.department],
      ["Project", head.project],
      ["Memo", head.memo],
    ];

    const summaryRows = [
      ["Total Employees", lines.length],
      ...config.amountCols.map((c) => [c.label, fmt(total(c.key))]),
    ];

    const boxHead =
      "bg-blue-50 px-4 py-2.5 font-serif font-bold text-blue-900";

    const th =
      "px-3 py-2 text-xs font-semibold uppercase tracking-wide text-blue-900";

    return (
      <div id="print-area" className="mx-auto max-w-5xl px-4 py-5">
        <style>{`
          @media print {
            body * { visibility: hidden; }
            #print-area, #print-area * { visibility: visible; }
            #print-area { position: absolute; left: 0; top: 0; width: 100%; }
          }
        `}</style>

        {/* Buttons */}
        <div className="mb-4 flex justify-center gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="rounded-md border border-blue-600 bg-white px-6 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
          >
            Print
          </button>

          <button
            onClick={closePreview}
            className="rounded-md bg-blue-600 px-6 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Close
          </button>
        </div>

        {/* Paper */}
        <div className="border-t-4 border-blue-500 bg-white px-8 py-6 shadow">
          {/* Header */}
          <div className="grid grid-cols-3 items-start border-b pb-5">
            <div className="font-serif text-lg font-bold text-blue-900">
              Golden Lake ERP
            </div>

            <div className="text-center">
              <div className="font-serif text-3xl font-bold text-blue-900">
                {config.title}
              </div>

              <div className="mx-auto mt-2 h-0.5 w-12 bg-orange-400" />

              <div className="mt-3 inline-block rounded-full border border-blue-300 bg-blue-50 px-4 py-0.5 text-[10px] font-semibold uppercase tracking-[0.25em] text-blue-800">
                HR &amp; Payroll
              </div>
            </div>

            <div className="text-right text-xs text-gray-600">
              <div>Printed by: admin</div>
              <div>Print Date: {printDate}</div>
            </div>
          </div>

          {/* Info + Summary */}
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="overflow-hidden rounded-lg border border-blue-100">
              <div className={boxHead}>Transaction Info:</div>

              <div className="space-y-2 px-4 py-4 text-sm">
                {infoRows.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[140px_1fr]">
                    <span className="text-gray-500">{label}:</span>
                    <span className="font-semibold text-gray-900">
                      {value || "-"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-lg border border-blue-100">
              <div className={boxHead}>Summary:</div>

              <div className="space-y-2 px-4 py-4 text-sm">
                {summaryRows.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[140px_1fr]">
                    <span className="text-gray-500">{label}:</span>
                    <span className="font-semibold text-gray-900">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Detail */}
          <div className="mt-6 flex items-center gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-blue-600">
              {config.title} Detail
            </span>
            <span className="h-px flex-1 bg-blue-100" />
          </div>

          <table className="mt-2 w-full text-sm">
            <thead>
              <tr className="border-b-2 border-blue-200 bg-blue-50 text-left">
                <th className={th + " w-10"}>#</th>
                <th className={th}>Employee</th>
                <th className={th}>Memo</th>
                {config.amountCols.map((c) => (
                  <th key={c.key} className={th + " text-right"}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {lines.length === 0 && (
                <tr>
                  <td
                    colSpan={3 + config.amountCols.length}
                    className="px-3 py-6 text-center text-gray-400"
                  >
                    Koi employee select nahi kiya.
                  </td>
                </tr>
              )}

              {lines.map((r, i) => (
                <tr key={`${r.employee}-${i}`} className="border-b">
                  <td className="px-3 py-2.5">{i + 1}</td>
                  <td className="px-3 py-2.5">{r.employee}</td>
                  <td className="px-3 py-2.5">{r.memo || "-"}</td>
                  {config.amountCols.map((c) => (
                    <td key={c.key} className="px-3 py-2.5 text-right">
                      {fmt(r[c.key])}
                    </td>
                  ))}
                </tr>
              ))}

              {lines.length > 0 && (
                <tr className="bg-blue-50 font-bold">
                  <td className="px-3 py-2.5" colSpan={3}>
                    Total:
                  </td>
                  {config.amountCols.map((c) => (
                    <td key={c.key} className="px-3 py-2.5 text-right">
                      {fmt(total(c.key))}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // Create / Edit form  (ro = read-only detail shown after View)
  const page = (ro) => (
    <div className="max-w-7xl mx-auto px-6 py-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full font-medium">
              Dashboard
            </span>
            <span>›</span>
            <span>HR &amp; Payroll</span>
            <span>›</span>
            <span className="font-semibold text-gray-800">{config.title}</span>
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mt-2">
            {config.title}
          </h1>
        </div>

        <div className="flex gap-2 print:hidden">
          {ro ? (
            <>
              <button
                onClick={() => setPreview(true)}
                className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2 rounded-lg text-sm font-medium"
              >
                Print
              </button>

              <button
                onClick={() => {
                  blank();
                  setScreen("list");
                }}
                className="bg-white border px-5 py-2 rounded-lg text-sm font-medium"
              >
                Close
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setPreview(true)}
                className="bg-white border px-5 py-2 rounded-lg text-sm font-medium"
              >
                Print Preview
              </button>

              <button
                onClick={() => {
                  blank();
                  setScreen("list");
                }}
                className="bg-white border px-5 py-2 rounded-lg text-sm font-medium"
              >
                Back to List
              </button>
            </>
          )}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow border-l-4 border-blue-700 p-6">
        <div className="flex items-center justify-between pb-3 border-b mb-5">
          <h2 className="text-xl font-semibold text-blue-800">
            {config.title} Details
          </h2>

          <div className="font-bold text-blue-800">Golden Lake ERP</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
          <div>
            <div className="text-sm font-semibold text-gray-800 mb-1">
              Transaction Number
            </div>

            <div className="h-11 border border-gray-200 bg-slate-50 rounded-lg px-3 flex items-center text-sm font-semibold text-gray-700">
              {transactionNo || "TO BE GENERATED"}
            </div>
          </div>

          {fields.map((f) => (
            <div key={f.k}>
              <div className="text-sm font-semibold text-gray-800 mb-1">
                {f.label} {f.req && <span className="text-red-500">*</span>}
              </div>

              {ro ? (
                <div className="min-h-11 border border-gray-300 rounded-lg px-3 py-3 text-sm bg-white">
                  {head[f.k] || "-"}
                </div>
              ) : f.options ? (
                <select
                  className={boxCls}
                  value={head[f.k] || ""}
                  onChange={(e) => set(f.k, e.target.value)}
                >
                  <option value="">Select</option>
                  {f.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type || "text"}
                  placeholder={f.ph || ""}
                  className={boxCls}
                  value={head[f.k] || ""}
                  onChange={(e) => set(f.k, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>

        <div className="mt-8 border-t pt-5">
          <h3 className="text-lg font-semibold text-gray-900">
            {config.title} List
          </h3>

          {!ro && (
            <p className="text-sm text-gray-500 mb-3">
              Employee select karein, wo neeche grid mein aa jayega.
            </p>
          )}

          {!ro && (
            <div className="flex flex-wrap items-end gap-3 mb-4 print:hidden">
              {employees.length > 0 ? (
                <div className="w-full sm:w-80">
                  <div className="text-sm font-semibold text-gray-800 mb-1">
                    Select Employee
                  </div>

                  <select
                    className={boxCls}
                    value=""
                    onChange={(e) => addEmployee(e.target.value)}
                  >
                    <option value="">Select Employee</option>

                    {employees.map((e) => (
                      <option key={e.id} value={e.name}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="w-full sm:w-80">
                    <div className="text-sm font-semibold text-gray-800 mb-1">
                      Employee Name
                    </div>

                    <input
                      className={boxCls}
                      placeholder="Employee ka naam likhein"
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          addEmployee(manualName);
                          setManualName("");
                        }
                      }}
                    />
                  </div>

                  <button
                    onClick={() => {
                      addEmployee(manualName);
                      setManualName("");
                    }}
                    className="h-11 bg-blue-700 hover:bg-blue-800 text-white px-5 rounded-lg text-sm font-medium"
                  >
                    + Add
                  </button>
                </>
              )}
            </div>
          )}

          {lines.length > 0 ? (
            <div className="border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-blue-700 text-white">
                    <th className="p-3 text-left w-12">#</th>
                    <th className="p-3 text-left">Employee Name</th>
                    <th className="p-3 text-left">Memo</th>

                    {config.amountCols.map((c) => (
                      <th key={c.key} className="p-3 text-right">
                        {c.label}
                      </th>
                    ))}

                    {!ro && <th className="p-3 w-10 print:hidden"></th>}
                  </tr>
                </thead>

                <tbody>
                  {lines.map((r, i) => (
                    <tr key={`${r.employee}-${i}`} className="border-t">
                      <td className="p-2">{i + 1}</td>

                      <td className="p-2 font-medium">{r.employee}</td>

                      <td className="p-2">
                        {ro ? (
                          r.memo || "-"
                        ) : (
                          <input
                            className={cellInput}
                            placeholder="Memo"
                            value={r.memo || ""}
                            onChange={(e) =>
                              setLine(i, "memo", e.target.value)
                            }
                          />
                        )}
                      </td>

                      {config.amountCols.map((c) => (
                        <td key={c.key} className="p-2 text-right">
                          {ro ? (
                            fmt(r[c.key])
                          ) : (
                            <input
                              type="number"
                              className={cellInput + " text-right"}
                              value={r[c.key] ?? ""}
                              onChange={(e) =>
                                setLine(i, c.key, e.target.value)
                              }
                            />
                          )}
                        </td>
                      ))}

                      {!ro && (
                        <td className="p-2 text-center print:hidden">
                          <button
                            onClick={() => delRow(i)}
                            className="text-red-500 font-bold"
                          >
                            ✕
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}

                  <tr className="border-t-2 bg-blue-50 font-bold">
                    <td className="p-3" colSpan={2}>
                      Total
                    </td>
                    <td className="p-3"></td>

                    {config.amountCols.map((c) => (
                      <td key={c.key} className="p-3 text-right">
                        {fmt(total(c.key))}
                      </td>
                    ))}

                    {!ro && <td className="print:hidden"></td>}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <div className="border border-dashed rounded-xl p-6 text-center text-sm text-gray-400">
              Abhi koi employee select nahi kiya.
            </div>
          )}
        </div>

        {!ro && (
          <div className="mt-6 flex items-center gap-2 border-t pt-4 print:hidden">
            <button
              onClick={() => {
                setPreview(false);
                blank();
                setScreen("list");
              }}
              className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg text-sm font-medium"
            >
              ✕ Cancel
            </button>

            <button
              onClick={save}
              className="bg-blue-800 hover:bg-blue-900 text-white px-4 py-2 rounded-lg text-sm font-medium"
            >
              Save
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 bg-blue-800 text-white text-center text-sm py-3 rounded-lg">
        © 2026 <span className="text-yellow-300 font-semibold">Golden Lake ERP</span>.
        All Rights Reserved.
      </div>
    </div>
  );

  // Separate saved transactions listing
  const listing = (
    <div className="max-w-7xl mx-auto px-6 py-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full font-medium">
              Dashboard
            </span>
            <span>›</span>
            <span>HR &amp; Payroll</span>
            <span>›</span>
            <span className="font-semibold text-gray-800">{config.title}</span>
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mt-2">
            Saved {config.title}
          </h1>
        </div>

        <button
          onClick={createNew}
          className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-lg text-sm font-semibold"
        >
          + Create
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow border-l-4 border-blue-700 p-6">
        <div className="flex items-center justify-between pb-4 border-b mb-5">
          <h2 className="text-xl font-semibold text-blue-800">
            Saved {config.title}
          </h2>
          <div className="font-bold text-blue-800">Golden Lake ERP</div>
        </div>

        <div className="border rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-blue-700 text-white">
                <th className="p-3 text-left">Transaction No</th>
                <th className="p-3 text-left">Date</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-left">Employee Name</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>

            <tbody>
              {saved.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-gray-400">
                    Abhi koi saved entry nahi.
                  </td>
                </tr>
              ) : (
                saved.map((r) => (
                  <tr key={r.id} className="border-t hover:bg-blue-50">
                    <td className="p-3">
                      <button
                        onClick={() => openRecord(r.id, "view")}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {r.transaction_no}
                      </button>
                    </td>

                    <td className="p-3">{r.date || "-"}</td>
                    <td className="p-3">{r.status || "-"}</td>
                    <td className="p-3 font-medium">
                      {r.employee_name || "-"}
                    </td>

                    <td className="p-3">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => openRecord(r.id, "view")}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md text-xs"
                        >
                          View
                        </button>

                        <button
                          onClick={() => openRecord(r.id, "edit")}
                          className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-md text-xs"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => deleteRecord(r.id)}
                          className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-md text-xs"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-5 bg-blue-800 text-white text-center text-sm py-3 rounded-lg">
        © 2026 <span className="text-yellow-300 font-semibold">Golden Lake ERP</span>.
        All Rights Reserved.
      </div>
    </div>
  );

  return (
    <div className="bg-slate-50 min-h-screen">
      {screen === "list" ? (
        listing
      ) : loadingRecord ? (
        <div className="p-10 text-center text-gray-500">
          Transaction loading...
        </div>
      ) : (
        page(screen === "view")
      )}

      {ledgerFor && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setLedgerFor(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-5 py-3">
              <div>
                <h3 className="font-bold text-slate-800">Employee Ledger</h3>
                <p className="text-sm text-blue-700">{ledgerFor}</p>
              </div>

              <button
                type="button"
                onClick={() => setLedgerFor(null)}
                className="text-2xl text-slate-500 hover:text-red-600"
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-blue-700 text-white">
                  <tr>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Voucher No</th>
                    <th className="p-3 text-left">Type</th>
                    <th className="p-3 text-left">Account</th>
                    <th className="p-3 text-right">Debit</th>
                    <th className="p-3 text-right">Credit</th>
                    <th className="p-3 text-right">Balance</th>
                  </tr>
                </thead>

                <tbody>
                  {ledgerLoading && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-gray-400">
                        Loading...
                      </td>
                    </tr>
                  )}

                  {!ledgerLoading && ledgerRows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-gray-400">
                        Is employee ki koi approved entry nahi.
                      </td>
                    </tr>
                  )}

                  {ledgerRows.map((r, i) => (
                    <tr key={i} className="border-t">
                      <td className="p-2">{r.date}</td>
                      <td className="p-2">{r.voucher}</td>
                      <td className="p-2">{r.type}</td>
                      <td className="p-2">{r.account}</td>
                      <td className="p-2 text-right">{fmt(r.debit)}</td>
                      <td className="p-2 text-right">{fmt(r.credit)}</td>
                      <td className="p-2 text-right font-semibold">
                        {fmt(r.balance)}
                      </td>
                    </tr>
                  ))}

                  {ledgerRows.length > 0 && (
                    <tr className="border-t-2 bg-blue-50 font-bold">
                      <td className="p-3" colSpan={4}>
                        Total
                      </td>
                      <td className="p-3 text-right">
                        {fmt(
                          ledgerRows.reduce(
                            (s, r) => s + Number(r.debit || 0),
                            0
                          )
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {fmt(
                          ledgerRows.reduce(
                            (s, r) => s + Number(r.credit || 0),
                            0
                          )
                        )}
                      </td>
                      <td className="p-3 text-right">
                        {fmt(ledgerRows[ledgerRows.length - 1].balance)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {preview && screen !== "list" && (
        <div className="fixed inset-0 z-50 overflow-auto bg-slate-100">
          {previewPage()}
        </div>
      )}
    </div>
  );
}