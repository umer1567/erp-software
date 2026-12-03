
'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

const TABS = ['Attendance Details', 'Company Details', 'Salary Calculation'];
const MAX_RANGE_DAYS = 92;
const pad = (n) => String(n).padStart(2, '0');

const fmt = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const now = new Date();
const defaultFrom = fmt(new Date(now.getFullYear(), now.getMonth(), 1));
const defaultTo = fmt(new Date(now.getFullYear(), now.getMonth() + 1, 0));

const buildDates = (from, to) => {
  if (!from || !to) return [];

  const start = new Date(`${from}T12:00:00`);
  const end = new Date(`${to}T12:00:00`);

  if (isNaN(start) || isNaN(end) || start > end) return [];

  const out = [];

  for (
    let d = new Date(start);
    d <= end && out.length <= 200;
    d.setDate(d.getDate() + 1)
  ) {
    out.push(fmt(d));
  }

  return out;
};

const buildMonthDates = (from, to) => {
  if (!from || !to) return [];

  const first = `${from.slice(0, 7)}-01`;
  const last = fmt(
    new Date(Number(to.slice(0, 4)), Number(to.slice(5, 7)), 0)
  );

  return buildDates(first, last);
};

const isSunday = (date) =>
  new Date(`${date}T12:00:00`).getDay() === 0;

const daysInMonthOf = (date) => {
  const [y, m] = date.split('-').map(Number);
  return new Date(y, m, 0).getDate();
};

const toTimeInput = (value) => {
  if (!value) return '';
  return String(value).slice(0, 5);
};

const makeAttendance = (monthList, rangeSet, saved = {}) => {
  const result = {};

  monthList.forEach((date) => {
    if (!isSunday(date)) {
      result[date] = saved[date] ?? rangeSet.has(date);
    }
  });

  return result;
};

export default function EmployeeAttendancePage() {
  const router = useRouter();

  const [tab, setTab] = useState(0);
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);

  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');

  const [employees, setEmployees] = useState([]);
  const [records, setRecords] = useState([]);
  const [leaveRecords, setLeaveRecords] = useState([]);
  const [selectedEmployees, setSelectedEmployees] = useState([]);

  const [attendanceByEmployee, setAttendanceByEmployee] = useState({});
  const [timeByEmployee, setTimeByEmployee] = useState({});

  const [openEmployee, setOpenEmployee] = useState(null);
  const [attendanceBeforeEdit, setAttendanceBeforeEdit] = useState(null);
  const [timeBeforeEdit, setTimeBeforeEdit] = useState(null);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [generatingJV, setGeneratingJV] = useState(false);
  const [createdJVNo, setCreatedJVNo] = useState('');

  const dates = useMemo(
    () => buildDates(fromDate, toDate),
    [fromDate, toDate]
  );

  const monthDates = useMemo(
    () => buildMonthDates(fromDate, toDate),
    [fromDate, toDate]
  );

  const totalDays = dates.length;
  const sundayCount = dates.filter(isSunday).length;
  const monthWorkingMax = monthDates.filter((d) => !isSunday(d)).length;
  const monthDays = fromDate ? daysInMonthOf(fromDate) : 30;
  const periodLabel = `${fromDate} to ${toDate}`;

  const rangeError = useMemo(() => {
    if (!fromDate || !toDate) {
      return 'Please select From Date and To Date.';
    }

    if (new Date(fromDate) > new Date(toDate)) {
      return 'To Date cannot be before From Date.';
    }

    if (dates.length > MAX_RANGE_DAYS) {
      return `Date range cannot be more than ${MAX_RANGE_DAYS} days.`;
    }

    return '';
  }, [fromDate, toDate, dates]);

  const input =
    'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';

  const readonly =
    'h-11 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700';

  const label = 'mb-1.5 block text-sm font-semibold text-slate-700';

  const outlineBtn =
    'rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50';

  // ---------- Departments ----------
  useEffect(() => {
    fetch('/api/hr/departments')
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d)
          ? d
          : d.data || d.departments || [];

        setDepartments(list);
      })
      .catch(() => setDepartments([]));
  }, []);

  // ---------- Load attendance ----------
  const load = async (from, to) => {
    const rangeSet = new Set(buildDates(from, to));
    const monthList = buildMonthDates(from, to);

    try {
      setError('');

      const response = await fetch(
        `/api/hr/attendance?from=${from}&to=${to}&month=${from.slice(0, 7)}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not load attendance.');
      }

      // Tamam employees list mein show honge.
      // JV pehle bana ho tab bhi employee hide nahi hoga.
      const empList = data.employees || [];
      const dayRecords = data.dayRecords || [];

      setEmployees(empList);
      setRecords(data.records || []);
      setLeaveRecords(data.leaveRecords || []);

      const savedAttendance = {};
      const savedTimes = {};

      dayRecords.forEach((item) => {
        const id = String(item.employeeId);
        const date = String(item.date).slice(0, 10);

        if (!savedAttendance[id]) savedAttendance[id] = {};
        if (!savedTimes[id]) savedTimes[id] = {};

        savedAttendance[id][date] = item.status === 'Present';

        savedTimes[id][date] = {
          inTime: toTimeInput(item.inTime),
          outTime: toTimeInput(item.outTime),
        };
      });

      const nextAttendance = {};
      const nextTimes = {};

      empList.forEach((emp) => {
        const id = String(emp.id);

        const empLeaveDates = new Set();

        (data.leaveRecords || []).forEach((lv) => {
          if (String(lv.employeeId) !== id) return;

          buildDates(
            String(lv.startDate).slice(0, 10),
            String(lv.endDate).slice(0, 10)
          ).forEach((d) => empLeaveDates.add(d));
        });

        const defaultSet = new Set(
          [...rangeSet].filter((d) => !empLeaveDates.has(d))
        );

        nextAttendance[id] = makeAttendance(
          monthList,
          defaultSet,
          savedAttendance[id] || {}
        );

        nextTimes[id] = {};

        monthList.forEach((date) => {
          nextTimes[id][date] = {
            inTime:
              savedTimes[id]?.[date]?.inTime ||
              toTimeInput(emp.shiftTimeIn),
            outTime:
              savedTimes[id]?.[date]?.outTime ||
              toTimeInput(emp.shiftTimeOut),
          };
        });
      });

      setAttendanceByEmployee(nextAttendance);
      setTimeByEmployee(nextTimes);
    } catch (err) {
      setError(err.message || 'Could not load attendance data.');
    }
  };

  // reload whenever the date range changes
  useEffect(() => {
    setOpenEmployee(null);
    setAttendanceBeforeEdit(null);
    setTimeBeforeEdit(null);
    setSuccess('');

    if (rangeError) {
      setError(rangeError);
      return;
    }

    load(fromDate, toDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate]);

  // ---------- Department filter ----------
  const selectedDepartment = departments.find(
    (d) => String(d.id) === String(departmentId)
  );

  const filteredEmployees = useMemo(() => {
    if (!departmentId) return employees;

    return employees.filter((e) => {
      const byId =
        String(e.departmentId ?? e.department_id ?? '') ===
        String(departmentId);

      const byName =
        selectedDepartment &&
        String(e.department || '').trim().toLowerCase() ===
          String(selectedDepartment.name || '').trim().toLowerCase();

      return byId || byName;
    });
  }, [employees, departmentId, selectedDepartment]);

  const changeDepartment = (value) => {
    setDepartmentId(value);
    setSelectedEmployees([]);
    setOpenEmployee(null);
  };

  // ---------- Selection ----------
  const toggleEmployee = (id) => {
    const key = String(id);

    setSelectedEmployees((old) =>
      old.includes(key)
        ? old.filter((item) => item !== key)
        : [...old, key]
    );
  };

  const toggleAllEmployees = () => {
    if (
      filteredEmployees.length > 0 &&
      selectedEmployees.length === filteredEmployees.length
    ) {
      setSelectedEmployees([]);
    } else {
      setSelectedEmployees(
        filteredEmployees.map((e) => String(e.id))
      );
    }
  };

  const toggleDay = (employeeId, date) => {
    if (isSunday(date)) return;

    const key = String(employeeId);

    setAttendanceByEmployee((old) => ({
      ...old,
      [key]: {
        ...old[key],
        [date]: !old[key]?.[date],
      },
    }));
  };

  const changeTime = (employeeId, date, field, value) => {
    const key = String(employeeId);

    setTimeByEmployee((old) => ({
      ...old,
      [key]: {
        ...old[key],
        [date]: {
          ...old[key]?.[date],
          [field]: value,
        },
      },
    }));
  };

  const selectAllDays = (employeeId) => {
    const next = {};

    monthDates.forEach((date) => {
      if (!isSunday(date)) next[date] = true;
    });

    setAttendanceByEmployee((old) => ({
      ...old,
      [String(employeeId)]: next,
    }));
  };

  const clearAllDays = (employeeId) => {
    const next = {};

    monthDates.forEach((date) => {
      if (!isSunday(date)) next[date] = false;
    });

    setAttendanceByEmployee((old) => ({
      ...old,
      [String(employeeId)]: next,
    }));
  };

  // Manual working days
  const setWorkingDaysManually = (employeeId, value) => {
    const requested = Math.min(
      monthWorkingMax,
      Math.max(0, Math.floor(Number(value) || 0))
    );

    const next = {};
    let count = 0;

    monthDates.forEach((date) => {
      if (!isSunday(date)) {
        next[date] = count < requested;
        count++;
      }
    });

    setAttendanceByEmployee((old) => ({
      ...old,
      [String(employeeId)]: next,
    }));
  };

  // ---------- Leave dates ----------
  const leaveDatesByEmployee = useMemo(() => {
    const map = {};

    leaveRecords.forEach((lv) => {
      const id = String(lv.employeeId);
      const start = String(lv.startDate).slice(0, 10);
      const end = String(lv.endDate).slice(0, 10);

      const from = start > fromDate ? start : fromDate;
      const to = end < toDate ? end : toDate;

      buildDates(from, to).forEach((date) => {
        if (isSunday(date)) return;

        if (!map[id]) map[id] = new Set();

        map[id].add(date);
      });
    });

    return map;
  }, [leaveRecords, fromDate, toDate]);

  const getWorking = (employeeId) =>
    Object.values(
      attendanceByEmployee[String(employeeId)] || {}
    ).filter(Boolean).length;

  const getLeave = (employeeId) => {
    const key = String(employeeId);
    const leaveSet = leaveDatesByEmployee[key];

    if (!leaveSet) return 0;

    let count = 0;

    leaveSet.forEach((date) => {
      if (!attendanceByEmployee[key]?.[date]) count++;
    });

    return count;
  };

  const getAbsent = (employeeId) =>
    Math.max(
      0,
      totalDays -
        sundayCount -
        getWorking(employeeId) -
        getLeave(employeeId)
    );

  const getPayDays = (employeeId) =>
    getWorking(employeeId) + getLeave(employeeId);

  const getEmployee = (id) =>
    employees.find((e) => String(e.id) === String(id));

  const getSalary = (employee) =>
    Number(employee?.basicSalary ?? employee?.salary ?? 0);

  const openAttendanceModal = (id) => {
    const key = String(id);

    setAttendanceBeforeEdit({
      ...(attendanceByEmployee[key] || {}),
    });

    setTimeBeforeEdit(
      JSON.parse(JSON.stringify(timeByEmployee[key] || {}))
    );

    setOpenEmployee(key);
  };

  const closeAttendanceModal = () => {
    if (openEmployee !== null && attendanceBeforeEdit !== null) {
      setAttendanceByEmployee((old) => ({
        ...old,
        [openEmployee]: attendanceBeforeEdit,
      }));

      setTimeByEmployee((old) => ({
        ...old,
        [openEmployee]: timeBeforeEdit || {},
      }));
    }

    setOpenEmployee(null);
    setAttendanceBeforeEdit(null);
    setTimeBeforeEdit(null);
  };

  const saveAttendanceModal = () => {
    setOpenEmployee(null);
    setAttendanceBeforeEdit(null);
    setTimeBeforeEdit(null);
  };

  // ---------- Save Attendance ----------
  const save = async () => {
    if (rangeError) {
      setError(rangeError);
      return;
    }

    if (!selectedEmployees.length) {
      setError('Please select at least one employee.');
      return;
    }

    setError('');
    setSuccess('');
    setSaving(true);

    try {
      for (const employeeId of selectedEmployees) {
        const attendance = monthDates.map((date) => {
          const sunday = isSunday(date);
          const times = timeByEmployee[employeeId]?.[date] || {};

          return {
            date,
            status: sunday
              ? 'Rest'
              : attendanceByEmployee[employeeId]?.[date]
                ? 'Present'
                : 'Absent',
            inTime: sunday ? null : times.inTime || null,
            outTime: sunday ? null : times.outTime || null,
          };
        });

        const response = await fetch('/api/hr/attendance', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            employeeIds: [employeeId],
            fromDate,
            toDate,
            month: fromDate.slice(0, 7),
            departmentId: departmentId || null,
            paidLeaves: 0,
            attendance,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || 'Attendance save failed.');
        }
      }

      setSuccess('Selected employees attendance saved successfully.');
      await load(fromDate, toDate);
    } catch (err) {
      setError(err.message || 'Could not save attendance.');
    } finally {
      setSaving(false);
    }
  };

  // ---------- Generate JV ----------
  const generateJV = async () => {
    if (rangeError) {
      setError(rangeError);
      return;
    }

    if (!selectedEmployees.length) {
      setError('Please select at least one employee.');
      return;
    }

    if (
      !confirm(
        `${selectedEmployees.length} employee(s) ka salary JV generate karna hai?`
      )
    ) {
      return;
    }

    setError('');
    setSuccess('');
    setGeneratingJV(true);

    try {
      const rows = selectedEmployees.map((id) => {
        const emp = getEmployee(id);

        if (!emp) {
          throw new Error(`Employee ${id} nahi mila.`);
        }

        const payDays = getWorking(id) + getLeave(id);
        const gross = Math.round(
          (getSalary(emp) / monthDays) * payDays
        );

        return {
          employeeId: Number(id),
          employeeName: emp.name,
          fromDate,
          toDate,
          gross,
          loan: Number(emp.loanAmount || 0),
          advance: Number(emp.advanceAmount || 0),
        };
      });

      const response = await fetch(
        '/api/hr/attendance/generate-jv',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ rows }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || data.error || 'JV generate nahi hua.'
        );
      }

     if (data.jvNo) {
  setCreatedJVNo(String(data.jvNo));
  setSuccess('Salary JV successfully created. Voucher No: ' + data.jvNo);
  return;
}

      setError(
        'JV create nahi hua. Mumkin hai selected employees ka JV pehle se bana hua ho.'
      );

      await load(fromDate, toDate);
    } catch (err) {
      setError(err.message || 'JV generate nahi hua.');
    } finally {
      setGeneratingJV(false);
    }
  };

  // ---------- Go to HR Payment ----------
  const goToPayment = () => {
    if (selectedEmployees.length !== 1) {
      setError('Go ke liye sirf ek employee tick karein.');
      return;
    }

    const id = selectedEmployees[0];
    const emp = getEmployee(id);

    if (!emp) {
      setError('Employee nahi mila.');
      return;
    }

    const payDays = getWorking(id) + getLeave(id);
    const gross = Math.round(
      (getSalary(emp) / monthDays) * payDays
    );

    const net =
      gross -
      Number(emp.loanAmount || 0) -
      Number(emp.advanceAmount || 0);

    const params = new URLSearchParams({
      type: 'Salary',
      employeeId: id,
      amount: String(net > 0 ? net : 0),
      dept: selectedDepartment?.name || '',
    });

    window.location.href = `/dashboard/hr/payment?${params.toString()}`;
  };

  // ---------- Salary ----------
  const selectedEmployee = getEmployee(selectedEmployees[0]);

  const perDay = selectedEmployee
    ? getSalary(selectedEmployee) / monthDays
    : 0;

  const selectedPayDays = selectedEmployee
    ? getPayDays(selectedEmployee.id)
    : 0;

  const netSalary = Math.round(perDay * selectedPayDays);

  const totals = useMemo(
    () =>
      filteredEmployees.reduce(
        (a, emp) => {
          const id = String(emp.id);
          const working = getWorking(id);
          const leave = getLeave(id);
          const absent = getAbsent(id);
          const payDays = working + leave;
          const gross = Math.round(
            (getSalary(emp) / monthDays) * payDays
          );
          const loan = Number(emp.loanAmount || 0);
          const advance = Number(emp.advanceAmount || 0);

          return {
            working: a.working + working,
            leave: a.leave + leave,
            absent: a.absent + absent,
            pay: a.pay + payDays,
            gross: a.gross + gross,
            loan: a.loan + loan,
            advance: a.advance + advance,
            net: a.net + (gross - loan - advance),
          };
        },
        {
          working: 0,
          leave: 0,
          absent: 0,
          pay: 0,
          gross: 0,
          loan: 0,
          advance: 0,
          net: 0,
        }
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      filteredEmployees,
      attendanceByEmployee,
      leaveDatesByEmployee,
      monthDays,
      totalDays,
      sundayCount,
    ]
  );

  const cancel = () => {
    setSelectedEmployees([]);
    setDepartmentId('');
    setOpenEmployee(null);
    setAttendanceBeforeEdit(null);
    setTimeBeforeEdit(null);
    setError('');
    setSuccess('');
    setTab(0);

    if (!rangeError) load(fromDate, toDate);
  };

  const modalEmployee =
    openEmployee !== null ? getEmployee(openEmployee) : null;

  const modalWorking =
    openEmployee !== null ? getWorking(openEmployee) : 0;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6 print:bg-white">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 print:hidden">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Dashboard</span>
            <span>&gt;</span>
            <span>HR &amp; Payroll</span>
            <span>&gt;</span>
            <span className="font-bold text-slate-800">
              Employee Attendance
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Employee Attendance
          </h1>
        </div>

        <div className="flex gap-2">
          <button
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white"
          >
            {saving ? 'Saving...' : '+ Add'}
          </button>

          <button
            onClick={() => window.print()}
            className={outlineBtn}
          >
            Print
          </button>

          <button
            onClick={goToPayment}
            className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
          >
            Go
          </button>

          <button
            onClick={generateJV}
            disabled={generatingJV}
            className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {generatingJV ? 'Generating...' : 'Generate JV'}
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 border-l-4 border-l-blue-700 bg-white shadow-sm">
        <div className="px-4 pt-5 md:px-8">
          <div className="border-b border-slate-200 pb-4">
            <h2 className="text-lg font-bold text-blue-800">
              Attendance Details
            </h2>
          </div>

          <div className="my-5 flex flex-wrap gap-2 rounded-xl border bg-slate-50 p-2 print:hidden">
            {TABS.map((t, i) => (
              <button
                key={t}
                onClick={() => setTab(i)}
                className={`rounded-lg px-5 py-2.5 text-sm font-semibold ${
                  tab === i
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {error && (
            <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}

          {success && (
            <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">
              {success}
            </p>
          )}
          {createdJVNo && (
  <div className="mb-5 rounded-lg border border-green-300 bg-green-50 p-4">
    <p className="mb-2 text-sm font-semibold text-green-800">
      Salary JV Created Successfully
    </p>

    <p className="mb-2 text-sm text-slate-700">
      Voucher No:
    </p>

    <button
      type="button"
      onClick={() =>
        router.push(
          `/dashboard/hr/salary-jv/${encodeURIComponent(createdJVNo)}`
        )
      }
      className="text-lg font-bold text-blue-700 underline hover:text-blue-900"
    >
      {createdJVNo}
    </button>

    <p className="mt-2 text-xs text-slate-600">
      Preview open karne ke liye Voucher No par click karein.
    </p>
  </div>
)}

          <div
            className={
              tab === 0
                ? 'grid gap-5 pb-8 md:grid-cols-4'
                : 'hidden'
            }
          >
            <div>
              <label className={label}>From Date</label>
              <input
                type="date"
                className={input}
                value={fromDate}
                max={toDate || undefined}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>

            <div>
              <label className={label}>To Date</label>
              <input
                type="date"
                className={input}
                value={toDate}
                min={fromDate || undefined}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>

            <div>
              <label className={label}>Total Days</label>
              <input
                className={readonly}
                value={totalDays}
                readOnly
              />
            </div>

            <div>
              <label className={label}>Department</label>
              <select
                className={input}
                value={departmentId}
                onChange={(e) => changeDepartment(e.target.value)}
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className={
              tab === 1
                ? 'grid gap-5 pb-8 md:grid-cols-3'
                : 'hidden'
            }
          >
            <div>
              <label className={label}>Department</label>
              <input
                className={readonly}
                value={selectedEmployee?.department || ''}
                readOnly
              />
            </div>

            <div>
              <label className={label}>Designation</label>
              <input
                className={readonly}
                value={selectedEmployee?.designation || ''}
                readOnly
              />
            </div>
          </div>

          <div
            className={
              tab === 2
                ? 'grid gap-5 pb-8 md:grid-cols-4'
                : 'hidden'
            }
          >
            <div>
              <label className={label}>Monthly Salary</label>
              <input
                className={readonly}
                value={
                  selectedEmployee
                    ? getSalary(selectedEmployee).toLocaleString()
                    : ''
                }
                readOnly
              />
            </div>

            <div>
              <label className={label}>Per Day Salary</label>
              <input
                className={readonly}
                value={
                  selectedEmployee
                    ? Math.round(perDay).toLocaleString()
                    : ''
                }
                readOnly
              />
            </div>

            <div>
              <label className={label}>Pay Days</label>
              <input
                className={readonly}
                value={selectedPayDays}
                readOnly
              />
            </div>

            <div>
              <label className={label}>Net Salary</label>
              <input
                className={readonly}
                value={
                  selectedEmployee
                    ? netSalary.toLocaleString()
                    : ''
                }
                readOnly
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-200 px-4 py-4 md:px-8 print:hidden">
          <button
            onClick={cancel}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Cancel
          </button>

          <button
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-blue-800 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <h2 className="font-bold text-slate-800">
            Employee Attendance Details
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Select employees and choose their working dates below.
          </p>
        </div>

        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left text-slate-700">
            <tr>
              <th className="px-3 py-3">
                <input
                  type="checkbox"
                  checked={
                    filteredEmployees.length > 0 &&
                    selectedEmployees.length === filteredEmployees.length
                  }
                  onChange={toggleAllEmployees}
                  className="h-4 w-4 accent-blue-700"
                />
              </th>

              {[
                'Employee Name',
                'Department',
                'Period',
                'Total Days',
                'Working Days',
                'Leave Days',
                'Absent Days',
                'Pay Days',
                'Gross Amount',
                'Employee Loans',
                'Employee Advances',
                'Net Amount',
              ].map((h) => (
                <th
                  key={h}
                  className="whitespace-nowrap px-4 py-3 font-semibold"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {filteredEmployees.length === 0 && (
              <tr>
                <td
                  colSpan={13}
                  className="px-4 py-6 text-center text-slate-500"
                >
                  No employees found.
                </td>
              </tr>
            )}

            {filteredEmployees.map((employee) => {
              const id = String(employee.id);
              const working = getWorking(id);
              const leave = getLeave(id);
              const absent = getAbsent(id);
              const salary = getSalary(employee);
              const payDays = working + leave;
              const gross = Math.round(
                (salary / monthDays) * payDays
              );
              const loan = Number(employee.loanAmount || 0);
              const advance = Number(employee.advanceAmount || 0);
              const net = gross - loan - advance;
              const open = openEmployee === id;

              return (
                <tr
                  key={id}
                  className="border-t border-slate-100 align-top"
                >
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selectedEmployees.includes(id)}
                      onChange={() => toggleEmployee(id)}
                      className="h-4 w-4 accent-blue-700"
                    />
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 font-medium">
                    {employee.name}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {employee.department || '-'}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    {periodLabel}
                  </td>

                  <td className="px-4 py-3">{totalDays}</td>

                  <td className="relative min-w-52 px-4 py-3">
                    <div className="flex h-9 w-full items-center overflow-hidden rounded-lg border border-slate-300 bg-white hover:border-blue-600">
                      <input
                        type="number"
                        min="0"
                        max={monthWorkingMax}
                        value={working}
                        onChange={(e) =>
                          setWorkingDaysManually(id, e.target.value)
                        }
                        className="h-full w-full min-w-0 border-0 bg-transparent px-3 text-sm text-slate-800 outline-none focus:ring-0"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          open
                            ? closeAttendanceModal()
                            : openAttendanceModal(id)
                        }
                        className="flex h-full w-9 shrink-0 items-center justify-center border-l border-slate-300 text-slate-600 hover:bg-slate-50"
                      >
                        {open ? '▲' : '▼'}
                      </button>
                    </div>
                  </td>

                  <td className="px-4 py-3">{leave}</td>
                  <td className="px-4 py-3">{absent}</td>
                  <td className="px-4 py-3">{payDays}</td>
                  <td className="px-4 py-3">{gross.toLocaleString()}</td>
                  <td className="px-4 py-3">{loan.toLocaleString()}</td>
                  <td className="px-4 py-3">{advance.toLocaleString()}</td>

                  <td
                    className={`px-4 py-3 font-semibold ${
                      net < 0 ? 'text-red-600' : ''
                    }`}
                  >
                    {net.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>

          <tfoot>
            <tr className="border-t-2 bg-slate-50 font-bold">
              <td colSpan={6} className="px-4 py-3">
                Total
              </td>

              <td className="px-4 py-3">{totals.leave}</td>
              <td className="px-4 py-3">{totals.absent}</td>
              <td className="px-4 py-3">{totals.pay}</td>
              <td className="px-4 py-3">
                {totals.gross.toLocaleString()}
              </td>
              <td className="px-4 py-3">
                {totals.loan.toLocaleString()}
              </td>
              <td className="px-4 py-3">
                {totals.advance.toLocaleString()}
              </td>

              <td
                className={`px-4 py-3 ${
                  totals.net < 0 ? 'text-red-600' : ''
                }`}
              >
                {totals.net.toLocaleString()}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {openEmployee !== null && modalEmployee && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3 md:p-5"
          onClick={closeAttendanceModal}
        >
          <div
            className="flex h-[85vh] w-[950px] max-w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-5 py-3">
              <div>
                <h3 className="font-bold text-slate-800">
                  Working Days
                </h3>

                <p className="text-xs text-slate-500">
                  {modalEmployee.name}
                </p>

                <p className="mt-1 text-xs text-blue-700">
                  Assigned Shift:{' '}
                  {modalEmployee.shiftName || 'No shift assigned'}
                </p>
              </div>

              <button
                type="button"
                onClick={closeAttendanceModal}
                className="text-xl text-slate-500 hover:text-red-600"
              >
                ×
              </button>
            </div>

            <div className="flex justify-between border-b px-5 py-2 text-sm">
              <span className="font-semibold text-slate-700">
                {modalWorking} Days Selected ({periodLabel})
              </span>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => selectAllDays(openEmployee)}
                  className="font-semibold text-blue-700"
                >
                  All
                </button>

                <button
                  type="button"
                  onClick={() => clearAllDays(openEmployee)}
                  className="font-semibold text-red-600"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700">
                  <tr>
                    <th className="w-[35%] px-5 py-3 text-left">
                      Day
                    </th>

                    <th className="w-[20%] px-4 py-3 text-left">
                      Attendance
                    </th>

                    <th className="w-[22%] px-4 py-3 text-left">
                      In Time
                    </th>

                    <th className="w-[23%] px-4 py-3 text-left">
                      Out Time
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {monthDates.map((date) => {
                    const sunday = isSunday(date);
                    const checked =
                      !!attendanceByEmployee[openEmployee]?.[date];

                    const onLeave =
                      !sunday &&
                      !!leaveDatesByEmployee[openEmployee]?.has(date);

                    const times =
                      timeByEmployee[openEmployee]?.[date] || {};

                    const dayLabel = new Date(
                      `${date}T12:00:00`
                    ).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      weekday: 'long',
                    });

                    return (
                      <tr
                        key={date}
                        className={`border-b ${
                          sunday
                            ? 'bg-slate-50 text-slate-400'
                            : 'hover:bg-blue-50'
                        }`}
                      >
                        <td className="px-5 py-2.5">
                          <label className="flex cursor-pointer items-center gap-3">
                            <input
                              type="checkbox"
                              disabled={sunday}
                              checked={sunday ? false : checked}
                              onChange={() =>
                                toggleDay(openEmployee, date)
                              }
                              className="h-4 w-4 accent-blue-700"
                            />

                            <span className="font-medium">
                              {dayLabel}
                            </span>
                          </label>
                        </td>

                        <td className="px-4 py-2.5">
                          <span
                            className={`font-semibold ${
                              sunday
                                ? 'text-slate-500'
                                : checked
                                  ? 'text-green-700'
                                  : onLeave
                                    ? 'text-amber-600'
                                    : 'text-red-600'
                            }`}
                          >
                            {sunday
                              ? 'Rest'
                              : checked
                                ? 'Present'
                                : onLeave
                                  ? 'Leave'
                                  : 'Absent'}
                          </span>
                        </td>

                        <td className="px-4 py-2">
                          <input
                            type="time"
                            disabled={sunday}
                            value={sunday ? '' : times.inTime || ''}
                            onChange={(e) =>
                              changeTime(
                                openEmployee,
                                date,
                                'inTime',
                                e.target.value
                              )
                            }
                            className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-100"
                          />
                        </td>

                        <td className="px-4 py-2">
                          <input
                            type="time"
                            disabled={sunday}
                            value={sunday ? '' : times.outTime || ''}
                            onChange={(e) =>
                              changeTime(
                                openEmployee,
                                date,
                                'outTime',
                                e.target.value
                              )
                            }
                            className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-sm disabled:bg-slate-100"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 border-t bg-slate-50 p-3">
              <button
                type="button"
                onClick={closeAttendanceModal}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={saveAttendanceModal}
                className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
