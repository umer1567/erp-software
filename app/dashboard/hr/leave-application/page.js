
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const API = '/api/hr/leave-application';
const COMPANY = 'Golden Lake ERP';

const emptyForm = {
  employeeId: '',
  leaveTypeId: '',
  startDate: '',
  endDate: '',
  reason: '',
};

export default function LeaveApplicationPage() {
  const [form, setForm] = useState(emptyForm);
  const [employees, setEmployees] = useState([]);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [applications, setApplications] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fileRef = useRef(null);
  const dropRef = useRef(null);

  const days = useMemo(() => {
    if (!form.startDate || !form.endDate) return 0;

    const start = new Date(form.startDate + 'T00:00:00');
    const end = new Date(form.endDate + 'T00:00:00');

    if (
      isNaN(start.getTime()) ||
      isNaN(end.getTime()) ||
      end < start
    ) return 0;

    return Math.round((end - start) / 86400000) + 1;
  }, [form.startDate, form.endDate]);

  async function loadData() {
    try {
      setLoading(true);
      setError('');

      const res = await fetch(API);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Data load failed');
      }

      setEmployees(data.employees || []);
      setLeaveTypes(data.leaveTypes || []);
      setApplications(data.applications || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function updateField(e) {
    const { name, value } = e.target;

    setForm(prev => ({
      ...prev,
      [name]: value,
    }));

    setError('');
    setSuccess('');
  }

  function selectPhoto(file) {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.');
      return;
    }

    setPhoto(file);
    setError('');
  }

  function handlePaste(e) {
    const items = e.clipboardData?.items || [];

    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();

        if (file) {
          selectPhoto(
            new File(
              [file],
              `leave-photo-${Date.now()}.png`,
              { type: file.type }
            )
          );

          e.preventDefault();
          return;
        }
      }
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    selectPhoto(file);
  }

  function resetForm() {
    setForm(emptyForm);
    setPhoto(null);
    setError('');
    setSuccess('');

    if (fileRef.current) {
      fileRef.current.value = '';
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (
      !form.employeeId ||
      !form.leaveTypeId ||
      !form.startDate ||
      !form.endDate
    ) {
      setError('Please fill all required fields.');
      return;
    }

    if (days < 1) {
      setError('End Date cannot be before Start Date.');
      return;
    }

    try {
      setSaving(true);

      const body = new FormData();

      body.append('employeeId', form.employeeId);
      body.append('leaveTypeId', form.leaveTypeId);
      body.append('startDate', form.startDate);
      body.append('endDate', form.endDate);
      body.append('reason', form.reason);

      if (photo) {
        body.append('photo', photo);
      }

      const res = await fetch(API, {
        method: 'POST',
        body,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Unable to save application');
      }

      resetForm();
      await loadData();
      setSuccess('Leave Application saved successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteApplication(id) {
    if (!window.confirm('Are you sure you want to delete this application?')) {
      return;
    }

    try {
      const res = await fetch(`${API}?id=${id}`, {
        method: 'DELETE',
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Delete failed');
      }

      setApplications(prev =>
        prev.filter(item => item.id !== id)
      );

      setSuccess('Application deleted successfully.');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  const inputClass =
    'h-[36px] w-full rounded-md border border-slate-300 bg-white px-2.5 text-[12px] text-slate-800 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200';

  const labelClass =
    'mb-1.5 block text-[11px] font-semibold text-slate-800';

  const sectionClass =
    'mb-3 border-b border-slate-300 pb-1 text-[12px] font-semibold text-slate-800';

  return (
    <div className="min-h-screen bg-[#f4f7fb] px-3 py-5 md:px-5">

      <div className="mx-auto max-w-[820px]">

        {/* Breadcrumb */}
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-blue-700">
            Dashboard
          </span>
          <span>›</span>
          <span>HR & Payroll</span>
          <span>›</span>
          <span>HR Setup</span>
          <span>›</span>
          <span className="font-semibold text-slate-800">
            Leave Application
          </span>
        </div>

        {/* Page Heading */}
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-[17px] font-bold text-slate-900">
            Leave Application
          </h1>
        </div>

        {/* Form Card */}
        <div className="rounded-xl border-l-[3px] border-blue-700 bg-white p-4 shadow-sm md:p-[17px]">

          <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-[13px] font-bold text-blue-800">
              Leave Application Details
            </h2>

            <span className="text-[11px] font-semibold text-blue-800">
              {COMPANY}
            </span>
          </div>

          {error && (
            <div className="mb-3 rounded-md border border-red-200 bg-red-50 p-2.5 text-[11px] text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-3 rounded-md border border-green-200 bg-green-50 p-2.5 text-[11px] text-green-700">
              {success}
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-sm text-slate-500">
              Loading data...
            </div>
          ) : (
            <form onSubmit={handleSave}>

              {/* Main Fields */}
              <div className="grid grid-cols-1 gap-x-3 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">

                <div className="lg:col-span-2">
                  <label className={labelClass}>
                    Employee <span className="text-red-600">*</span>
                  </label>

                  <select
                    name="employeeId"
                    value={form.employeeId}
                    onChange={updateField}
                    className={inputClass}
                    required
                  >
                    <option value="">Select Employee</option>
                    {employees.map(emp => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Leave Type <span className="text-red-600">*</span>
                  </label>

                  <select
                    name="leaveTypeId"
                    value={form.leaveTypeId}
                    onChange={updateField}
                    className={inputClass}
                    required
                  >
                    <option value="">Select Type</option>
                    {leaveTypes.map(type => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Days
                  </label>

                  <input
                    type="number"
                    value={days}
                    readOnly
                    className={`${inputClass} bg-slate-50 font-semibold text-blue-800`}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Start Date <span className="text-red-600">*</span>
                  </label>

                  <input
                    type="date"
                    name="startDate"
                    value={form.startDate}
                    onChange={updateField}
                    className={inputClass}
                    required
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    End Date <span className="text-red-600">*</span>
                  </label>

                  <input
                    type="date"
                    name="endDate"
                    min={form.startDate || undefined}
                    value={form.endDate}
                    onChange={updateField}
                    className={inputClass}
                    required
                  />
                </div>

              </div>

              {/* Reason */}
              <div className="mt-4">
                <h3 className={sectionClass}>Leave Reason</h3>

                <label className={labelClass}>
                  Reason
                </label>

                <textarea
                  name="reason"
                  value={form.reason}
                  onChange={updateField}
                  rows={2}
                  placeholder="Enter leave reason..."
                  className="w-full rounded-md border border-slate-300 bg-white p-2.5 text-[12px] outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-200"
                />
              </div>

              {/* Photo */}
              <div className="mt-4 max-w-[500px]">
                <h3 className={sectionClass}>Attachment</h3>

                <label className={labelClass}>
                  Photo
                </label>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={e => selectPhoto(e.target.files?.[0])}
                  className="w-full rounded-md border border-slate-300 bg-white p-1.5 text-[11px] file:mr-2 file:rounded-md file:border-0 file:bg-blue-700 file:px-3 file:py-1.5 file:text-[11px] file:font-semibold file:text-white"
                />

                <div
                  ref={dropRef}
                  tabIndex={0}
                  onPaste={handlePaste}
                  onDragOver={e => e.preventDefault()}
                  onDrop={handleDrop}
                  onClick={() => dropRef.current?.focus()}
                  className="mt-2 flex min-h-[65px] cursor-pointer items-center gap-3 rounded-lg border border-dashed border-blue-300 bg-blue-50/50 p-2.5 outline-none focus:ring-2 focus:ring-blue-200"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-blue-200 bg-white text-lg">
                    📷
                  </div>

                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-800">
                      Paste a screenshot or drop a file
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500">
                      Ctrl + V to paste here, or drag and drop an image
                    </p>

                    {photo && (
                      <p className="mt-1 truncate text-[10px] font-semibold text-green-700">
                        Selected: {photo.name}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Buttons */}
              <div className="mt-5 flex gap-2 border-t border-slate-300 pt-3">
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-md bg-red-600 px-4 py-2 text-[11px] font-semibold text-white hover:bg-red-700"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-blue-800 px-4 py-2 text-[11px] font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>

            </form>
          )}
        </div>

        {/* Applications Table */}
        <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">

          <div className="border-b border-slate-200 px-3.5 py-2.5">
            <h2 className="text-[12px] font-bold text-blue-800">
              Leave Applications
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-[11px]">

              <thead className="bg-blue-800 text-white">
                <tr>
                  <th className="p-2.5">S.No</th>
                  <th className="p-2.5">Employee</th>
                  <th className="p-2.5">Leave Type</th>
                  <th className="p-2.5">Start Date</th>
                  <th className="p-2.5">End Date</th>
                  <th className="p-2.5">Days</th>
                  <th className="p-2.5">Action</th>
                </tr>
              </thead>

              <tbody>
                {applications.length === 0 ? (
                  <tr>
                    <td
                      colSpan="7"
                      className="p-5 text-center text-slate-500"
                    >
                      No Leave Applications Found
                    </td>
                  </tr>
                ) : (
                  applications.map((item, index) => {
                    const employee = employees.find(
                      emp => Number(emp.id) === Number(item.employee_id)
                    );

                    const type = leaveTypes.find(
                      t => Number(t.id) === Number(item.leave_type_id)
                    );

                    return (
                      <tr
                        key={item.id}
                        className="border-b border-slate-100 hover:bg-blue-50"
                      >
                        <td className="p-2.5">{index + 1}</td>

                        <td className="p-2.5 font-medium">
                          {employee?.name || item.employee_name || item.employee_id}
                        </td>

                        <td className="p-2.5">
                          {type?.name || '-'}
                        </td>

                        <td className="p-2.5">
                          {String(item.start_date).slice(0, 10)}
                        </td>

                        <td className="p-2.5">
                          {String(item.end_date).slice(0, 10)}
                        </td>

                        <td className="p-2.5">
                          {item.days}
                        </td>

                        <td className="p-2.5">
                          <button
                            type="button"
                            onClick={() => deleteApplication(item.id)}
                            className="rounded bg-red-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-red-700"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-3 rounded-md bg-blue-800 px-3 py-2.5 text-center text-[10px] text-white">
          © 2026 <span className="font-bold text-yellow-300">Golden Lake ERP.</span> All Rights Reserved.
        </div>

      </div>
    </div>
  );
}
