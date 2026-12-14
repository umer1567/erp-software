"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function HRPaymentPage() {
  const router = useRouter();

  const [employees, setEmployees] = useState([]);
  const [banks, setBanks] = useState([]);
  const [payments, setPayments] = useState([]);
  const [vouchersView, setVouchersView] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [vouchers, setVouchers] = useState([]);
  const [salaryJvNo, setSalaryJvNo] = useState("");
  const [payables, setPayables] = useState([]);
  const [rows, setRows] = useState({});

  const [form, setForm] = useState({
    status: "APPROVED",
    paymentDate: "",
    paymentType: "Salary",
    paymentMode: "Cash",
    bankAccount: "",
    chequeNumber: "",
    chequeDate: "",
    department: "",
    project: "",
    employeeId: "",
    amount: "",
    reference: "",
    memo: "",
  });

  const update = (name, value) => {
    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  async function loadData() {
    try {
      const [employeeResponse, paymentResponse] = await Promise.all([
        fetch("/api/hr/attendance"),
        fetch("/api/hr/payment"),
      ]);

      const employeeData = await employeeResponse.json();
      const paymentData = await paymentResponse.json();

      if (!employeeResponse.ok || !employeeData.success) {
        throw new Error(employeeData.message || "Employees load nahi hue.");
      }

      if (!paymentResponse.ok || !paymentData.success) {
        throw new Error(paymentData.message || "Payment data load nahi hua.");
      }

      setEmployees(employeeData.employees || []);
      setBanks(paymentData.banks || []);
      setPayments(paymentData.payments || []);
    } catch (error) {
      console.error("HR Payment loading error:", error);
      alert(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadJournals(ids) {
    try {
      const list = [];
      for (const id of ids) {
        const res = await fetch(`/api/hr/journal/${id}`);
        const data = await res.json();
        if (res.ok && data.success) list.push(data);
      }
      setVouchersView(list);
    } catch (error) {
      console.error("Journal load error:", error);
    }
  }

  async function loadVouchers() {
    try {
      const res = await fetch("/api/hr/salary-payable");
      const data = await res.json();
      setVouchers(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Vouchers load error:", error);
    }
  }

  async function loadPayables(voucher = salaryJvNo) {
    if (!voucher) {
      setPayables([]);
      setRows({});
      return;
    }

    try {
      const res = await fetch(
        `/api/hr/salary-payable?voucher=${encodeURIComponent(voucher)}`
      );
      const data = await res.json();

      const list = (Array.isArray(data) ? data : []).map((r) => ({
        employee_id: r.employee_id,
        employee_name: r.employee_name,
        remaining: Number(r.net_payable),
      }));

      setPayables(list);

      const next = {};
      list.forEach((p) => {
        next[String(p.employee_id)] = {
          checked: false,
          account: "Cash",
          amount: String(p.remaining),
        };
      });
      setRows(next);
    } catch (error) {
      console.error("Payables load error:", error);
    }
  }

  useEffect(() => {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(
      today.getMonth() + 1
    ).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    const params = new URLSearchParams(window.location.search);

    setForm((prev) => ({
      ...prev,
      paymentDate: date,
      paymentType: params.get("type") || prev.paymentType,
      employeeId: params.get("employeeId") || prev.employeeId,
      amount: params.get("amount") || prev.amount,
      department: params.get("dept") || prev.department,
    }));

    // Attendance page se ?voucher=JV-001 aaye to wo voucher pehle se select ho jaye
    if (params.get("voucher")) setSalaryJvNo(params.get("voucher"));

    loadData();
    loadVouchers();
  }, []);

  useEffect(() => {
    if (form.paymentType === "Salary") loadPayables(salaryJvNo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.paymentType, salaryJvNo]);

  const selectedEmployee = employees.find(
    (emp) => String(emp.id) === String(form.employeeId)
  );

  const fieldStyle = {
    width: "100%",
    height: 36,
    padding: "7px 9px",
    border: "1px solid #cbd5e1",
    borderRadius: 5,
    fontSize: 12,
    background: "#fff",
    color: "#1e293b",
    boxSizing: "border-box",
  };

  const labelStyle = {
    display: "block",
    fontSize: 11,
    fontWeight: 600,
    marginBottom: 5,
    color: "#263449",
  };

  function Field({ label, name, type = "text", options }) {
    return (
      <div>
        <label style={labelStyle}>{label}</label>

        {options ? (
          <select
            value={form[name]}
            onChange={(e) => update(name, e.target.value)}
            style={fieldStyle}
          >
            {options.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        ) : (
          <input
            type={type}
            value={form[name]}
            onChange={(e) => update(name, e.target.value)}
            style={fieldStyle}
          />
        )}
      </div>
    );
  }

  function formatDate(value) {
    if (!value) return "-";
    return new Date(value).toLocaleDateString("en-GB");
  }

  function formatAmount(value) {
    return Number(value || 0).toLocaleString("en-PK", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  async function saveSalaryPayments() {
    if (!salaryJvNo) {
      alert("Pehle Salary JV select karein.");
      return;
    }

    const chosen = payables.filter((p) => rows[String(p.employee_id)]?.checked);

    if (!chosen.length) {
      alert("Kam az kam ek employee tick karein.");
      return;
    }

    for (const p of chosen) {
      const row = rows[String(p.employee_id)];
      const amt = Number(row.amount);

      if (!(amt > 0) || amt > Number(p.remaining) + 0.005) {
        alert(
          `${p.employee_name}: amount sahi nahi. Remaining sirf ${formatAmount(
            p.remaining
          )} hai.`
        );
        return;
      }
    }

    setSaving(true);

    try {
      const done = [];
      const journalIds = [];

      for (const p of chosen) {
        const row = rows[String(p.employee_id)];
        const isCash = row.account === "Cash";

        const response = await fetch("/api/hr/payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            paymentType: "Salary",
            salaryJvNo,
            employeeId: p.employee_id,
            amount: row.amount,
            paymentMode: isCash ? "Cash" : "Bank",
            bankAccount: isCash ? "" : row.account,
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            `${p.employee_name}: ${result.error || "save nahi hui"}`
          );
        }

        done.push(`${p.employee_name} (${result.transactionNumber})`);
        if (result.journalId) journalIds.push(result.journalId);
      }

      await loadJournals(journalIds);

      alert(`Salary payments save ho gayin:\n${done.join("\n")}`);

      setForm((prev) => ({ ...prev, employeeId: "", memo: "", reference: "" }));
    } catch (error) {
      alert(error.message);
    } finally {
      setSaving(false);
      await loadData();
      await loadVouchers();
      await loadPayables(salaryJvNo);
    }
  }

  async function handleSave(e) {
    e.preventDefault();

    if (form.paymentType === "Salary") {
      await saveSalaryPayments();
      return;
    }

    if (!form.employeeId || !form.amount || Number(form.amount) <= 0) {
      alert("Employee aur valid Amount select karein.");
      return;
    }

    if (
      (form.paymentMode === "Bank" || form.paymentMode === "Cheque") &&
      !form.bankAccount
    ) {
      alert("Bank Account select karein.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/hr/payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Payment save nahi hui.");
      }

      alert(
        `Payment successfully save ho gayi.\nTransaction No: ${result.transactionNumber}`
      );

      setForm((prev) => ({
        ...prev,
        employeeId: "",
        amount: "",
        reference: "",
        memo: "",
        chequeNumber: "",
        chequeDate: "",
        bankAccount: "",
      }));

      await loadData();
    } catch (error) {
      console.error("HR Payment Error:", error);
      alert(error.message || "Payment save karte waqt error aaya.");
    } finally {
      setSaving(false);
    }
  }

  const isSalary = form.paymentType === "Salary";

  return (
    <div className="hr-payment-page">
      <style jsx global>{`
        .hr-payment-page {
          min-height: calc(100vh - 100px);
          padding: 25px 15px;
          background: #eff7ff;
          color: #172554;
        }

        .hr-payment-wrap {
          max-width: 1000px;
          margin: auto;
        }

        .hr-payment-toolbar {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          margin-bottom: 12px;
        }

        .hr-payment-toolbar button {
          background: white;
          border: 1px solid #64748b;
          padding: 7px 13px;
          border-radius: 5px;
          font-size: 11px;
          cursor: pointer;
        }

        .hr-payment-title {
          font-size: 18px;
          font-weight: 700;
          color: #142d66;
          margin: 0 0 12px;
        }

        .hr-payment-card {
          background: white;
          border: 1px solid #e2e8f0;
          border-left: 3px solid #1d4ed8;
          border-radius: 10px;
          padding: 17px;
        }

        .hr-payment-section-title {
          display: flex;
          justify-content: space-between;
          border-bottom: 1px solid #64748b;
          padding-bottom: 9px;
          margin-bottom: 13px;
          color: #1e40af;
          font-size: 13px;
          font-weight: 700;
        }

        .hr-payment-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }

        .hr-payment-employee {
          margin-top: 20px;
          padding-top: 13px;
          border-top: 1px solid #64748b;
        }

        .hr-payment-actions {
          display: flex;
          gap: 7px;
          margin-top: 18px;
        }

        .hr-payment-actions button {
          border: 0;
          border-radius: 5px;
          padding: 8px 14px;
          color: white;
          font-size: 11px;
          cursor: pointer;
        }

        .hr-payment-records {
          margin-top: 22px;
          background: white;
          border: 1px solid #e2e8f0;
          border-left: 3px solid #1d4ed8;
          border-radius: 10px;
          padding: 17px;
        }

        .hr-payment-table-wrap {
          overflow-x: auto;
        }

        .hr-payment-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 11px;
          min-width: 850px;
        }

        .hr-payment-table th {
          background: #2144b8;
          color: white;
          padding: 10px 8px;
          text-align: left;
          white-space: nowrap;
        }

        .hr-payment-table td {
          border-bottom: 1px solid #e2e8f0;
          padding: 10px 8px;
          color: #334155;
        }

        .hr-payment-table tr:hover td {
          background: #eff6ff;
        }

        .hr-payment-footer {
          background: #2144b8;
          color: white;
          text-align: center;
          border-radius: 5px;
          padding: 9px;
          font-size: 10px;
          margin-top: 13px;
        }

        @media (max-width: 700px) {
          .hr-payment-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          .hr-payment-print,
          .hr-payment-print * {
            visibility: visible !important;
          }

          .hr-payment-print {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 15px;
          }

          .hr-payment-toolbar,
          .hr-payment-actions {
            display: none !important;
          }

          .hr-payment-records {
            visibility: visible !important;
          }

          .hr-payment-page {
            background: white !important;
            padding: 0 !important;
          }

          .hr-payment-footer {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
        }
      `}</style>

      <div className="hr-payment-wrap">
        <div className="hr-payment-toolbar">
          <button type="button" onClick={() => window.print()}>
            Print Preview
          </button>

          <button type="button" onClick={() => router.back()}>
            Back to List
          </button>
        </div>

        <h1 className="hr-payment-title">HR Payment</h1>

        <form onSubmit={handleSave} className="hr-payment-print">
          <div className="hr-payment-card">
            <div className="hr-payment-section-title">
              <span>HR Payment Details</span>
              <span>Golden Lake ERP</span>
            </div>

            <div className="hr-payment-grid">
              <div>
                <label style={labelStyle}>Transaction Number</label>
                <input value="TO BE GENERATED" readOnly style={fieldStyle} />
              </div>

              <Field
                label="Status"
                name="status"
                options={["APPROVED", "PENDING"]}
              />

              <Field label="Payment Date *" name="paymentDate" type="date" />

              <Field
                label="Payment Type *"
                name="paymentType"
                options={["Salary", "Advance", "Loan"]}
              />

              {isSalary && (
                <div style={{ gridColumn: "span 2" }}>
                  <label style={labelStyle}>Salary JV *</label>
                  <select
                    value={salaryJvNo}
                    onChange={(e) => setSalaryJvNo(e.target.value)}
                    style={fieldStyle}
                  >
                    <option value="">Select Salary JV</option>
                    {vouchers.map((v) => (
                      <option key={v.jv_no} value={v.jv_no}>
                        {v.jv_no} | {formatDate(v.from_date)} -{" "}
                        {formatDate(v.to_date)} | {v.employees} emp |{" "}
                        {formatAmount(v.total_net)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!isSalary && (
                <Field
                  label="Payment Mode *"
                  name="paymentMode"
                  options={["Cash", "Bank", "Cheque"]}
                />
              )}

              {!isSalary &&
                (form.paymentMode === "Bank" ||
                  form.paymentMode === "Cheque") && (
                  <div>
                    <label style={labelStyle}>Bank Account *</label>

                    <select
                      required
                      value={form.bankAccount}
                      onChange={(e) => update("bankAccount", e.target.value)}
                      style={fieldStyle}
                    >
                      <option value="">Select Bank Account</option>

                      {banks.map((bank) => (
                        <option key={bank.account_id} value={bank.account_code}>
                          {bank.account_code} - {bank.account_name}
                        </option>
                      ))}
                    </select>

                    {banks.length === 0 && (
                      <small style={{ color: "#dc2626" }}>
                        Chart of Accounts mein bank account nahi mila.
                      </small>
                    )}
                  </div>
                )}

              {!isSalary && form.paymentMode === "Cheque" && (
                <>
                  <Field label="Cheque Number" name="chequeNumber" />
                  <Field label="Cheque Date" name="chequeDate" type="date" />
                </>
              )}

              <Field label="Department" name="department" />
              <Field label="Project" name="project" />
              <Field label="Reference Number" name="reference" />
              <Field label="Memo" name="memo" />
            </div>

            {isSalary ? (
              <div className="hr-payment-employee">
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 5 }}>
                  Salary Payment List
                </div>

                <p style={{ fontSize: 10, color: "#64748b", marginBottom: 12 }}>
                  Employee tick karein, Cash ya Bank account chunein aur amount
                  check karein.
                </p>

                <div className="hr-payment-table-wrap">
                  <table className="hr-payment-table" style={{ minWidth: 0 }}>
                    <thead>
                      <tr>
                        <th></th>
                        <th>Employee</th>
                        <th style={{ textAlign: "right" }}>Net Payable</th>
                        <th>Account</th>
                        <th>Pay Amount</th>
                      </tr>
                    </thead>

                    <tbody>
                      {payables.length === 0 && (
                        <tr>
                          <td colSpan={5} style={{ color: "#64748b" }}>
                            {salaryJvNo
                              ? "Is voucher ke tamam employees ki payment ho chuki hai."
                              : "Upar Salary JV select karein."}
                          </td>
                        </tr>
                      )}

                      {payables.map((p) => {
                        const id = String(p.employee_id);
                        const row = rows[id] || {};

                        return (
                          <tr key={id}>
                            <td>
                              <input
                                type="checkbox"
                                checked={!!row.checked}
                                onChange={(e) =>
                                  setRows((old) => ({
                                    ...old,
                                    [id]: {
                                      ...old[id],
                                      checked: e.target.checked,
                                    },
                                  }))
                                }
                              />
                            </td>

                            <td>{p.employee_name}</td>

                            <td style={{ textAlign: "right" }}>
                              {formatAmount(p.remaining)}
                            </td>

                            <td>
                              <select
                                value={row.account || "Cash"}
                                onChange={(e) =>
                                  setRows((old) => ({
                                    ...old,
                                    [id]: { ...old[id], account: e.target.value },
                                  }))
                                }
                                style={fieldStyle}
                              >
                                <option value="Cash">Cash</option>
                                {banks.map((bank) => (
                                  <option
                                    key={bank.account_id}
                                    value={bank.account_code}
                                  >
                                    {bank.account_name}
                                  </option>
                                ))}
                              </select>
                            </td>

                            <td>
                              <input
                                type="number"
                                min="0.01"
                                step="0.01"
                                value={row.amount ?? ""}
                                onChange={(e) =>
                                  setRows((old) => ({
                                    ...old,
                                    [id]: { ...old[id], amount: e.target.value },
                                  }))
                                }
                                style={fieldStyle}
                              />
                            </td>
                          </tr>
                        );
                      })}

                      <tr>
                        <td colSpan={4} style={{ fontWeight: 700 }}>
                          Total (ticked)
                        </td>
                        <td style={{ fontWeight: 700 }}>
                          {formatAmount(
                            payables.reduce(
                              (sum, p) =>
                                sum +
                                (rows[String(p.employee_id)]?.checked
                                  ? Number(
                                      rows[String(p.employee_id)]?.amount || 0
                                    )
                                  : 0),
                              0
                            )
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="hr-payment-employee">
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 5 }}>
                  Employee Payment List
                </div>

                <p style={{ fontSize: 10, color: "#64748b", marginBottom: 12 }}>
                  Employee select karein aur payment amount enter karein.
                </p>

                <div className="hr-payment-grid">
                  <div style={{ gridColumn: "span 2" }}>
                    <label style={labelStyle}>Select Employee *</label>

                    <select
                      required
                      value={form.employeeId}
                      onChange={(e) => update("employeeId", e.target.value)}
                      style={fieldStyle}
                    >
                      <option value="">
                        {loading ? "Loading Employees..." : "Select Employee"}
                      </option>

                      {employees.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={labelStyle}>Payment Amount *</label>

                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={form.amount}
                      onChange={(e) => update("amount", e.target.value)}
                      style={fieldStyle}
                    />
                  </div>

                  {selectedEmployee && (
                    <div>
                      <label style={labelStyle}>Basic Salary</label>

                      <input
                        readOnly
                        value={selectedEmployee.basicSalary ?? 0}
                        style={fieldStyle}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="hr-payment-actions">
              <button
                type="button"
                onClick={() => router.back()}
                style={{ background: "#dc2626" }}
              >
                ✕ Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                style={{
                  background: "#2144b8",
                  opacity: saving ? 0.6 : 1,
                }}
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>

          <div className="hr-payment-footer">
            © 2026 Golden Lake ERP. All Rights Reserved.
          </div>
        </form>

        {isSalary && salaryJvNo && (
          <div className="hr-payment-records">
            <div className="hr-payment-section-title">
              <span>Payments of {salaryJvNo}</span>
              <span>
                {payments.filter((x) => x.salary_jv_no === salaryJvNo).length}{" "}
                Records
              </span>
            </div>

            {payments.filter((x) => x.salary_jv_no === salaryJvNo).length ===
            0 ? (
              <p style={{ fontSize: 12, color: "#64748b" }}>
                Is voucher ki abhi koi payment nahi hui.
              </p>
            ) : (
              <div className="hr-payment-table-wrap">
                <table className="hr-payment-table" style={{ minWidth: 0 }}>
                  <thead>
                    <tr>
                      <th>Transaction No.</th>
                      <th>Date</th>
                      <th>Employee</th>
                      <th>Account</th>
                      <th style={{ textAlign: "right" }}>Amount</th>
                      <th>Voucher</th>
                    </tr>
                  </thead>

                  <tbody>
                    {payments
                      .filter((x) => x.salary_jv_no === salaryJvNo)
                      .map((x) => (
                        <tr key={x.id}>
                          <td>{x.transaction_number || "-"}</td>
                          <td>{formatDate(x.payment_date)}</td>
                          <td>{x.employee_name}</td>
                          <td>{x.bank_account || "Cash"}</td>
                          <td style={{ textAlign: "right" }}>
                            {formatAmount(x.amount)}
                          </td>
                          <td>
                            {x.journal_id ? (
                              <button
                                type="button"
                                onClick={() => loadJournals([x.journal_id])}
                                style={{
                                  background: "none",
                                  border: 0,
                                  color: "#1d4ed8",
                                  textDecoration: "underline",
                                  cursor: "pointer",
                                  fontSize: 11,
                                  padding: 0,
                                }}
                              >
                                View Voucher
                              </button>
                            ) : (
                              "-"
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {vouchersView.map((v) => (
          <div className="hr-payment-records" key={v.header.journal_number}>
            <div className="hr-payment-section-title">
              <span>Salary Voucher {v.header.journal_number}</span>

              <button
                type="button"
                onClick={() =>
                  setVouchersView((old) =>
                    old.filter(
                      (x) => x.header.journal_number !== v.header.journal_number
                    )
                  )
                }
                style={{
                  background: "#dc2626",
                  color: "white",
                  border: 0,
                  borderRadius: 5,
                  padding: "4px 10px",
                  fontSize: 11,
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>

            <p style={{ fontSize: 11, margin: "0 0 4px" }}>
              <b>Date:</b> {formatDate(v.header.journal_date)} &nbsp;|&nbsp;{" "}
              <b>Status:</b> {v.header.status}
            </p>

            <p style={{ fontSize: 11, margin: "0 0 12px" }}>
              <b>Description:</b> {v.header.description}
            </p>

            <table className="hr-payment-table" style={{ minWidth: 0 }}>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Employee</th>
                  <th style={{ textAlign: "right" }}>Debit</th>
                  <th style={{ textAlign: "right" }}>Credit</th>
                </tr>
              </thead>

              <tbody>
                {v.lines.map((line, index) => (
                  <tr key={index}>
                    <td>
                      {line.account_code} - {line.account_name}
                    </td>
                    <td>{line.entity_name || "-"}</td>
                    <td style={{ textAlign: "right" }}>
                      {Number(line.debit) > 0 ? formatAmount(line.debit) : ""}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      {Number(line.credit) > 0 ? formatAmount(line.credit) : ""}
                    </td>
                  </tr>
                ))}

                <tr>
                  <td colSpan={2} style={{ fontWeight: 700 }}>
                    Total
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>
                    {formatAmount(
                      v.lines.reduce((s, l) => s + Number(l.debit || 0), 0)
                    )}
                  </td>
                  <td style={{ textAlign: "right", fontWeight: 700 }}>
                    {formatAmount(
                      v.lines.reduce((s, l) => s + Number(l.credit || 0), 0)
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}