
"use client";

import { useState, useEffect } from "react";

const empty = {
  name: "",
  hiredDate: "",
  birthdate: "",
  gender: "Female",
  cnic: "",
  fatherHusband: "",
  email: "",
  phone: "",
  city: "",
  address: "",
  designation: "",
  department: "",
  employeeType: "",
  workingStatus: "Working",
  basicSalary: "",
  allowances: "",
  deductions: "",
  shiftId: "",
};

const readJson = async (res) => {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { message: text.slice(0, 200) };
  }
};

const num = (v) => parseFloat(v) || 0;
const money = (v) => num(v).toLocaleString();
const netOf = (e) =>
  num(e.basicSalary) + num(e.allowances) - num(e.deductions);

const boxCls =
  "w-full h-11 border border-gray-300 rounded-lg px-3 text-sm bg-white outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500";

function Field({ label, required, error, children, className = "" }) {
  return (
    <div className={className}>
      <div className="text-sm font-semibold text-gray-800 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
      </div>
      {children}
      {error && <div className="text-xs text-red-600 mt-1">{error}</div>}
    </div>
  );
}

function Crumb({ current }) {
  return (
    <div className="flex items-center gap-2 text-sm text-gray-500">
      <span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-full font-medium">
        Dashboard
      </span>
      <span>›</span>
      <span>HR &amp; Payroll</span>
      <span>›</span>
      <span className="font-semibold text-gray-800">{current}</span>
    </div>
  );
}

function Footer() {
  return (
    <div className="mt-5 bg-blue-800 text-white text-center text-sm py-3 rounded-lg">
      © 2026 <span className="text-yellow-300 font-semibold">Golden Lake ERP</span>.
      All Rights Reserved.
    </div>
  );
}

/* ===================== PRINT PREVIEW ===================== */
function EmployeePrintPreview({ employee, shiftLabel, onClose }) {
  const e = employee;
  const dash = (v) =>
    v === null || v === undefined || v === "" ? "-" : v;

  const printDate = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const Row = ({ label, value }) => (
    <div className="flex px-4 py-1.5 text-sm">
      <span className="w-40 shrink-0 text-gray-500">{label}</span>
      <span className="font-semibold text-gray-900">{dash(value)}</span>
    </div>
  );

  const Box = ({ title, children }) => (
    <div className="overflow-hidden rounded-lg border border-blue-100">
      <div
        className="bg-blue-50 px-4 py-3 font-bold text-[#1e3a8a]"
        style={{ fontFamily: "Georgia, serif" }}
      >
        {title}
      </div>
      <div className="py-2">{children}</div>
    </div>
  );

  const Divider = ({ text }) => (
    <div className="mt-6 flex items-center gap-3">
      <span className="text-[11px] font-semibold tracking-[0.3em] text-blue-700">
        {text}
      </span>
      <div className="h-px flex-1 bg-blue-100" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-100 print:bg-white">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          body * { visibility: hidden; }
          #print-area, #print-area * { visibility: visible; }
          #print-area { position: absolute; left: 0; top: 0; width: 100%; }
        }
      `}</style>

      <div className="flex justify-center gap-3 py-5 print:hidden">
        <button
          onClick={() => window.print()}
          className="rounded-md border border-blue-600 bg-white px-6 py-2 font-semibold text-blue-600 hover:bg-blue-50"
        >
          Print
        </button>
        <button
          onClick={onClose}
          className="rounded-md bg-blue-600 px-6 py-2 font-semibold text-white hover:bg-blue-700"
        >
          Close
        </button>
      </div>

      <div
        id="print-area"
        className="mx-auto mb-8 max-w-[1000px] border-t-4 border-blue-600 bg-white p-8 shadow print:shadow-none"
        style={{ fontFamily: "Arial, sans-serif" }}
      >
        <div className="relative border-b border-gray-200 pb-4">
          <div
            className="absolute left-0 top-1 text-lg font-bold text-[#1e3a8a]"
            style={{ fontFamily: "Georgia, serif" }}
          >
            Golden Lake ERP
          </div>

          <div className="text-center">
            <h1
              className="text-3xl font-bold text-[#1e3a8a]"
              style={{ fontFamily: "Georgia, serif" }}
            >
              Employee Details
            </h1>
            <div className="mx-auto mt-2 h-[3px] w-14 bg-amber-500" />
            <span className="mt-3 inline-block rounded-full border border-blue-300 bg-blue-50 px-4 py-1 text-[11px] font-semibold tracking-[0.25em] text-blue-800">
              HR REPORT
            </span>
          </div>

          <div className="absolute right-0 top-1 text-right text-xs text-gray-600">
            <div>Printed by: admin</div>
            <div>Print Date: {printDate}</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-5">
          <Box title="Employee:">
            <Row label="Employee Number:" value={e.number} />
            <Row label="Name:" value={e.name} />
            <Row label="Father / Husband:" value={e.fatherHusband} />
            <Row label="Hired Date:" value={e.hiredDate} />
          </Box>

          <Box title="Summary:">
            <Row label="Designation:" value={e.designation} />
            <Row label="Department:" value={e.department} />
            <Row label="Working Status:" value={e.workingStatus} />
            <Row label="Net Salary:" value={money(netOf(e))} />
          </Box>
        </div>

        <Divider text="EMPLOYEE DETAIL" />

        <div className="mt-3 grid grid-cols-2 gap-5">
          <Box title="Personal Information:">
            <Row label="Birthdate:" value={e.birthdate} />
            <Row label="CNIC:" value={e.cnic} />
            <Row label="Gender:" value={e.gender} />
            <Row label="Employee Type:" value={e.employeeType} />
            <Row label="Employee Shift:" value={shiftLabel} />
          </Box>

          <Box title="Contact Information:">
            <Row label="Email:" value={e.email} />
            <Row label="Phone:" value={e.phone} />
            <Row label="City:" value={e.city} />
            <Row label="Address:" value={e.address} />
          </Box>
        </div>

        <Divider text="SALARY DETAIL" />

        <table className="mt-2 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-gray-200 bg-blue-50 text-[11px] uppercase text-[#1e3a8a]">
              <th className="px-3 py-2 text-right">Basic Salary</th>
              <th className="px-3 py-2 text-right">Allowances</th>
              <th className="px-3 py-2 text-right">Deductions</th>
              <th className="px-3 py-2 text-right">Net Salary</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-y-2 border-blue-200 bg-blue-50 font-bold text-[#1e3a8a]">
              <td className="px-3 py-2 text-right">{money(e.basicSalary)}</td>
              <td className="px-3 py-2 text-right">{money(e.allowances)}</td>
              <td className="px-3 py-2 text-right">{money(e.deductions)}</td>
              <td className="px-3 py-2 text-right">{money(netOf(e))}</td>
            </tr>
          </tbody>
        </table>

        <div className="mt-6 text-center text-[11px] text-gray-400">
          Golden Lake ERP — Employee Details
        </div>
      </div>
    </div>
  );
}

export default function EmployeeFormPage() {
  const [screen, setScreen] = useState("list");
  const [form, setForm] = useState(empty);
  const [employees, setEmployees] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [editId, setEditId] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  // Employees, shifts aur departments load karein
  const load = async () => {
    try {
      const [employeeRes, shiftRes, departmentRes] = await Promise.all([
        fetch("/api/employee-form", { cache: "no-store" }),
        fetch("/api/hr/shift", { cache: "no-store" }),
        fetch("/api/hr/departments", { cache: "no-store" }),
      ]);

      if (employeeRes.ok) {
        const data = await readJson(employeeRes);
        setEmployees(Array.isArray(data) ? data : []);
      }

      if (shiftRes.ok) {
        const data = await readJson(shiftRes);
        setShifts(Array.isArray(data) ? data : []);
      }

      if (departmentRes.ok) {
        const data = await readJson(departmentRes);
        setDepartments(Array.isArray(data) ? data : []);
      } else {
        console.error("Departments load failed:", departmentRes.status);
      }
    } catch (error) {
      console.error("Load error:", error);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const change = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));

    if (errors[k]) {
      setErrors((e) => ({ ...e, [k]: undefined }));
    }
  };

  const input = (k, props = {}) => (
    <input
      className={boxCls}
      value={form[k] ?? ""}
      onChange={(e) => change(k, e.target.value)}
      {...props}
    />
  );

  const select = (k, options) => (
    <select
      className={boxCls}
      value={form[k] ?? ""}
      onChange={(e) => change(k, e.target.value)}
    >
      <option value="">Select</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );

  const net = netOf(form);

  const backToList = () => {
    setForm(empty);
    setEditId(null);
    setViewing(null);
    setErrors({});
    setScreen("list");
  };

  const createNew = () => {
    setForm(empty);
    setEditId(null);
    setErrors({});
    setScreen("form");
  };

  const edit = (e) => {
    setForm({
      ...empty,
      ...e,
      shiftId: e.shiftId ? String(e.shiftId) : "",
    });
    setEditId(e.id);
    setErrors({});
    setScreen("form");
  };

  const view = (e) => {
    setViewing(e);
    setScreen("view");
  };

  const validate = () => {
    const e = {};

    if (!form.name.trim()) e.name = "Name is required";
    if (!form.hiredDate) e.hiredDate = "Hired Date is required";
    if (!form.department.trim()) e.department = "Department is required";
    if (!form.employeeType) e.employeeType = "Employee Type is required";

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;

    setSaving(true);

    try {
      const editing = editId !== null;

      const res = await fetch(
        editing ? `/api/employee-form/${editId}` : "/api/employee-form",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );

      if (!res.ok) {
        const data = await readJson(res);
        alert("Save failed: " + (data.error || data.message || res.status));
        return;
      }

      await load();
      backToList();
    } catch (error) {
      alert("Save failed: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (e) => {
    if (!confirm(`Delete ${e.name}?`)) return;

    const res = await fetch(`/api/employee-form/${e.id}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      alert("Delete failed");
      return;
    }

    await load();
  };

  const shiftName = (id) =>
    shifts.find((s) => String(s.id) === String(id))?.shiftName || "";

  // 1) Saved Employees list
  const listing = (
    <div className="max-w-7xl mx-auto px-6 py-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <Crumb current="Employees" />
          <h1 className="text-2xl font-bold text-gray-900 mt-2">
            Saved Employees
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
            Saved Employees
          </h2>
          <div className="font-bold text-blue-800">Golden Lake ERP</div>
        </div>

        <div className="border rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-blue-700 text-white">
                <th className="p-3 text-left">Employee No</th>
                <th className="p-3 text-left">Employee Name</th>
                <th className="p-3 text-left">Department</th>
                <th className="p-3 text-left">Hired Date</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-right">Net Salary</th>
                <th className="p-3 text-center">Actions</th>
              </tr>
            </thead>

            <tbody>
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-gray-400">
                    Abhi koi saved employee nahi.
                  </td>
                </tr>
              ) : (
                employees.map((e) => (
                  <tr key={e.id} className="border-t hover:bg-blue-50">
                    <td className="p-3">
                      <button
                        onClick={() => view(e)}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {e.number}
                      </button>
                    </td>

                    <td className="p-3 font-medium">{e.name}</td>
                    <td className="p-3">{e.department || "-"}</td>
                    <td className="p-3">{e.hiredDate || "-"}</td>
                    <td className="p-3">{e.workingStatus || "-"}</td>
                    <td className="p-3 text-right font-semibold">
                      {money(netOf(e))}
                    </td>

                    <td className="p-3">
                      <div className="flex justify-center gap-2">
                        <button
                          onClick={() => view(e)}
                          className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-md text-xs"
                        >
                          View
                        </button>

                        <button
                          onClick={() => edit(e)}
                          className="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-md text-xs"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => remove(e)}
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

      <Footer />
    </div>
  );

  // 2) Create / Edit form
  const heading = (t) => (
    <div className="mt-6 mb-3 border-b pb-1 text-base font-semibold text-gray-900">
      {t}
    </div>
  );

  const formPage = (
    <div className="max-w-7xl mx-auto px-6 py-5">
      <div className="flex items-start justify-between mb-4">
        <div>
          <Crumb current="Employees" />
          <h1 className="text-2xl font-bold text-gray-900 mt-2">Employees</h1>
        </div>

        <button
          onClick={backToList}
          className="bg-white border px-5 py-2 rounded-lg text-sm font-medium"
        >
          Back to List
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow border-l-4 border-blue-700 p-6">
        <div className="flex items-center justify-between pb-3 border-b mb-5">
          <h2 className="text-xl font-semibold text-blue-800">
            Employees Details
          </h2>
          <div className="font-bold text-blue-800">Golden Lake ERP</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
          <Field label="Employee Number">
            <div className="h-11 border border-gray-200 bg-slate-50 rounded-lg px-3 flex items-center text-sm font-semibold text-gray-700">
              {editId === null
                ? "TO BE GENERATED"
                : employees.find((x) => x.id === editId)?.number}
            </div>
          </Field>

          <Field label="Name" required error={errors.name}>
            {input("name")}
          </Field>

          <Field label="Father / Husband">
            {input("fatherHusband")}
          </Field>

          <Field label="Hired Date" required error={errors.hiredDate}>
            {input("hiredDate", { type: "date" })}
          </Field>

          <Field label="Birthdate">
            {input("birthdate", { type: "date" })}
          </Field>

          <Field label="CNIC">
            {input("cnic", { placeholder: "00000-0000000-0" })}
          </Field>

          <Field label="Gender">
            <div className="flex gap-5 h-11 items-center text-sm">
              {["Female", "Male"].map((g) => (
                <label
                  key={g}
                  className="flex cursor-pointer items-center gap-1.5"
                >
                  <input
                    type="radio"
                    checked={form.gender === g}
                    onChange={() => change("gender", g)}
                  />
                  {g}
                </label>
              ))}
            </div>
          </Field>
        </div>

        {heading("Email / Phone / Address")}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
          <Field label="Email">
            {input("email", { type: "email" })}
          </Field>
          <Field label="Phone">{input("phone")}</Field>
          <Field label="City">{input("city")}</Field>
          <Field label="Address">{input("address")}</Field>
        </div>

        {heading("Job Detail")}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
          <Field label="Designation">
            {input("designation")}
          </Field>

          {/* Department dropdown: Departments page ki saved list */}
          <Field label="Department Name" required error={errors.department}>
            <select
              className={boxCls}
              value={form.department}
              onChange={(e) => change("department", e.target.value)}
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>

            {departments.length === 0 && (
              <div className="text-xs text-red-600 mt-1">
                No departments found. Please add a department first.
              </div>
            )}
          </Field>

          <Field label="Employee Type" required error={errors.employeeType}>
            {select("employeeType", [
              "Permanent",
              "Contract",
              "Daily Wages",
              "Probation",
            ])}
          </Field>

          <Field label="Working Status">
            {select("workingStatus", ["Working", "Resigned", "Terminated"])}
          </Field>

          <Field label="Employee Shift">
            <select
              className={boxCls}
              value={form.shiftId}
              onChange={(e) => change("shiftId", e.target.value)}
            >
              <option value="">Select Shift</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shiftName}
                </option>
              ))}
            </select>

            {shifts.length === 0 && (
              <div className="text-xs text-red-600 mt-1">
                No shifts found. Please create a shift first.
              </div>
            )}
          </Field>
        </div>

        {heading("Salary")}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
          <Field label="Basic Salary">
            {input("basicSalary", { type: "number", min: 0 })}
          </Field>

          <Field label="Allowances">
            {input("allowances", { type: "number", min: 0 })}
          </Field>

          <Field label="Deductions">
            {input("deductions", { type: "number", min: 0 })}
          </Field>

          <Field label="Net Salary">
            <div className="h-11 border border-gray-200 bg-slate-50 rounded-lg px-3 flex items-center text-sm font-semibold text-gray-800">
              {net.toLocaleString()}
            </div>
          </Field>
        </div>

        <div className="mt-6 flex items-center gap-2 border-t pt-4">
          <button
            onClick={backToList}
            className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium"
          >
            Cancel
          </button>

          <button
            onClick={save}
            disabled={saving}
            className="bg-blue-800 hover:bg-blue-900 text-white px-6 py-2.5 rounded-lg text-sm font-medium disabled:opacity-60"
          >
            {saving ? "Saving..." : editId === null ? "Save" : "Update"}
          </button>
        </div>
      </div>

      <Footer />
    </div>
  );

  // 3) View Employee Details
  const viewPage = (e) => {
    const fields = [
      { label: "Employee Number", value: e.number },
      { label: "Name", value: e.name },
      { label: "Father / Husband", value: e.fatherHusband },
      { label: "Hired Date", value: e.hiredDate },
      { label: "Birthdate", value: e.birthdate },
      { label: "CNIC", value: e.cnic },
      { label: "Gender", value: e.gender },
      { label: "Email", value: e.email },
      { label: "Phone", value: e.phone },
      { label: "City", value: e.city },
      { label: "Address", value: e.address },
      { label: "Designation", value: e.designation },
      { label: "Department Name", value: e.department },
      { label: "Employee Type", value: e.employeeType },
      { label: "Working Status", value: e.workingStatus },
      {
        label: "Employee Shift",
        value: e.shiftName || shiftName(e.shiftId),
      },
      { label: "Basic Salary", value: money(e.basicSalary) },
      { label: "Allowances", value: money(e.allowances) },
      { label: "Deductions", value: money(e.deductions) },
      { label: "Net Salary", value: money(netOf(e)) },
    ];

    return (
      <div className="max-w-7xl mx-auto px-6 py-5">
        <div className="flex items-start justify-between mb-4">
          <div>
            <Crumb current="Employees" />
            <h1 className="text-2xl font-bold text-gray-900 mt-2">
              Employees
            </h1>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setScreen("print")}
              className="bg-blue-700 hover:bg-blue-800 text-white px-5 py-2 rounded-lg text-sm font-medium"
            >
              Print
            </button>

            <button
              onClick={backToList}
              className="bg-white border px-5 py-2 rounded-lg text-sm font-medium"
            >
              Close
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow border-l-4 border-blue-700 p-6">
          <div className="flex items-center justify-between pb-3 border-b mb-5">
            <h2 className="text-xl font-semibold text-blue-800">
              Employees Details
            </h2>
            <div className="font-bold text-blue-800">Golden Lake ERP</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4">
            {fields.map((f) => (
              <div key={f.label}>
                <div className="text-sm font-semibold text-gray-800 mb-1">
                  {f.label}
                </div>

                <div className="min-h-11 border border-gray-300 rounded-lg px-3 py-3 text-sm bg-white">
                  {f.value || "-"}
                </div>
              </div>
            ))}
          </div>
        </div>

        <Footer />
      </div>
    );
  };

  return (
    <div className="bg-slate-50 min-h-screen">
      {screen === "list" && listing}
      {screen === "form" && formPage}
      {screen === "view" && viewing && viewPage(viewing)}
      {screen === "print" && viewing && (
        <EmployeePrintPreview
          employee={viewing}
          shiftLabel={viewing.shiftName || shiftName(viewing.shiftId)}
          onClose={() => setScreen("view")}
        />
      )}
    </div>
  );
}
