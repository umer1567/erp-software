'use client';

import { useEffect, useState } from 'react';

export default function DesignationsPage() {
  const [view, setView] = useState('list'); // 'list' or 'form'
  const [designations, setDesignations] = useState([]);
  const [editId, setEditId] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const input =
    'h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';

  const label = 'mb-1 block text-xs font-semibold text-slate-700';

  const load = async () => {
    try {
      const response = await fetch('/api/hr/designations');
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not load designations.');
      }

      setDesignations(data.data || []);
    } catch (err) {
      setError(err.message || 'Could not load designations.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setEditId(null);
    setName('');
    setDescription('');
  };

  const openAdd = () => {
    resetForm();
    setError('');
    setSuccess('');
    setView('form');
  };

  const openEdit = (item) => {
    setEditId(item.id);
    setName(item.name || '');
    setDescription(item.description || '');
    setError('');
    setSuccess('');
    setView('form');
  };

  const backToList = () => {
    resetForm();
    setError('');
    setView('list');
  };

  const save = async () => {
    if (!name.trim()) {
      setError('Designation name is required.');
      return;
    }

    setError('');
    setSuccess('');
    setSaving(true);

    try {
      const response = await fetch('/api/hr/designations', {
        method: editId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editId, name, description }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not save designation.');
      }

      setSuccess(
        editId
          ? 'Designation updated successfully.'
          : 'Designation saved successfully.'
      );
      resetForm();
      await load();
      setView('list');
    } catch (err) {
      setError(err.message || 'Could not save designation.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete designation "${item.name}"?`)) return;

    setError('');
    setSuccess('');

    try {
      const response = await fetch(`/api/hr/designations?id=${item.id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Could not delete designation.');
      }

      setSuccess('Designation deleted successfully.');
      await load();
    } catch (err) {
      setError(err.message || 'Could not delete designation.');
    }
  };

  const footer = (
    <div className="mt-4 rounded-md bg-blue-800 px-4 py-3 text-center text-[11px] font-semibold text-white">
      © 2026 <span className="text-yellow-300">Golden Lake ERP</span>. All Rights
      Reserved.
    </div>
  );

  const breadcrumb = (
    <div className="flex items-center gap-2 text-[11px] text-slate-500">
      <span className="rounded bg-blue-50 px-1.5 py-0.5 text-blue-700">
        Dashboard
      </span>
      <span>›</span>
      <span>HR &amp; Payroll</span>
      <span>›</span>
      <span className="font-semibold text-slate-800">Designations</span>
    </div>
  );

  const messages = (
    <>
      {error && (
        <p className="mb-3 rounded-md bg-red-50 p-2.5 text-xs text-red-700">
          {error}
        </p>
      )}

      {success && (
        <p className="mb-3 rounded-md bg-green-50 p-2.5 text-xs text-green-700">
          {success}
        </p>
      )}
    </>
  );

  // ---------------- FORM VIEW ----------------
  if (view === 'form') {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-6">
        <div className="mx-auto max-w-[1000px]">
          <div className="mb-4 flex items-start justify-between">
            <div>
              {breadcrumb}
              <h1 className="mt-2 text-xl font-bold text-slate-900">
                Designations
              </h1>
            </div>

            <button
              onClick={backToList}
              className="rounded-md border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Back to List
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 border-l-4 border-l-blue-700 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-700 pb-2">
              <h2 className="text-sm font-bold text-blue-700">
                {editId ? 'Edit Designation' : 'Designations Details'}
              </h2>
              <span className="text-xs font-semibold text-blue-700">
                Golden Lake ERP
              </span>
            </div>

            <div className="mt-4">{messages}</div>

            <div className="grid gap-4 pb-5 md:grid-cols-4">
              <div>
                <label className={label}>
                  Designation Name <span className="text-red-500">*</span>
                </label>
                <input
                  className={input}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="md:col-span-2">
                <label className={label}>Description</label>
                <input
                  className={input}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-2 border-t border-slate-700 pt-4">
              <button
                onClick={backToList}
                className="rounded-md bg-red-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Cancel
              </button>

              <button
                onClick={save}
                disabled={saving}
                className="rounded-md bg-blue-800 px-5 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
              >
                {saving ? 'Saving...' : editId ? 'Update' : 'Save'}
              </button>
            </div>
          </div>

          {footer}
        </div>
      </div>
    );
  }

  // ---------------- LIST VIEW ----------------
  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-[1000px]">
        <div className="mb-4 flex items-start justify-between">
          <div>
            {breadcrumb}
            <h1 className="mt-2 text-xl font-bold text-slate-900">
              Designations
            </h1>
          </div>

          <button
            onClick={openAdd}
            className="rounded-md bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white"
          >
            + Add Designation
          </button>
        </div>

        {messages}

        <div className="overflow-x-auto rounded-xl border border-slate-200 border-l-4 border-l-blue-700 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-bold text-blue-700">Designation List</h2>
            <span className="text-xs font-semibold text-blue-700">
              Golden Lake ERP
            </span>
          </div>

          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-left text-slate-700">
              <tr>
                <th className="px-4 py-2.5 font-semibold">#</th>
                <th className="px-4 py-2.5 font-semibold">Designation Name</th>
                <th className="px-4 py-2.5 font-semibold">Description</th>
                <th className="px-4 py-2.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody>
              {designations.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-6 text-center text-slate-500"
                  >
                    No designations found.
                  </td>
                </tr>
              )}

              {designations.map((item, index) => (
                <tr key={item.id} className="border-t border-slate-100">
                  <td className="px-4 py-2.5">{index + 1}</td>
                  <td className="px-4 py-2.5 font-medium">{item.name}</td>
                  <td className="px-4 py-2.5 text-slate-600">
                    {item.description || '-'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => openEdit(item)}
                      className="mr-3 font-semibold text-blue-700"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => remove(item)}
                      className="font-semibold text-red-600"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {footer}
      </div>
    </div>
  );
}