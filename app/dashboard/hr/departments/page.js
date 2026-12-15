'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const empty = { id: null, name: '', description: '' };

export default function DepartmentsPage() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');

  const load = async () => {
    const res = await fetch('/api/hr/departments');
    setList(await res.json());
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setError('');
    const res = await fetch('/api/hr/departments', {
      method: form.id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const d = await res.json();
      return setError(d.error || 'Error');
    }
    setForm(empty);
    load();
  };

  const remove = async (id) => {
    if (!confirm('Delete this department?')) return;
    await fetch('/api/hr/departments', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    load();
  };

  return (
    <div className="p-6">
      <div className="bg-white rounded-xl p-6 max-w-[1500px] mx-auto">
        {/* Breadcrumb + Back button */}
        <div className="flex items-start justify-between print:hidden">
          <div>
            <div className="flex items-center gap-2 text-sm">
              <Link href="/dashboard" className="px-3 py-1 rounded-full bg-blue-50 text-blue-600">
                Dashboard
              </Link>
              <span className="text-gray-400">›</span>
              <span className="text-gray-500">HR & Payroll</span>
              <span className="text-gray-400">›</span>
              <span className="font-semibold text-gray-800">Departments</span>
            </div>
            <h1 className="text-3xl font-bold mt-3 text-gray-900">Departments</h1>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => window.print()}
              className="px-4 py-2 border border-blue-900 rounded-md text-blue-900 hover:bg-blue-50"
            >
              Print
            </button>
            <button
              onClick={() => window.history.back()}
              className="px-4 py-2 border border-blue-900 rounded-md text-blue-900 hover:bg-blue-50"
            >
              Back to List
            </button>
          </div>
        </div>

        {/* Details card */}
        <div className="mt-6 bg-white rounded-xl border-l-4 border-blue-600 shadow-sm p-6">
          <div className="flex items-center justify-between pb-4 border-b border-gray-800">
            <h2 className="text-2xl font-bold text-blue-700">Departments Details</h2>
            <span className="font-bold text-blue-700">Golden Lake ERP</span>
          </div>

          <form onSubmit={save} className="mt-5 print:hidden">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Name <span className="text-red-500">*</span>
                </label>
                <input
                  className="w-full h-12 border rounded-lg px-3 bg-white"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Description</label>
                <input
                  className="w-full h-12 border rounded-lg px-3 bg-white"
                  value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>
            {error && <p className="text-red-600 text-sm mt-3">{error}</p>}
            <div className="mt-5 flex gap-2">
              <button className="px-6 py-2.5 bg-blue-700 text-white rounded-lg font-semibold">
                {form.id ? 'Update' : 'Save'}
              </button>
              {form.id && (
                <button
                  type="button"
                  onClick={() => setForm(empty)}
                  className="px-6 py-2.5 border rounded-lg"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Section heading like Employees form */}
          <h3 className="mt-8 font-bold text-gray-900 pb-2 border-b border-gray-800">
            Department List
            <span className="ml-3 text-sm font-normal text-gray-600">
              Total Departments: <b>{list.length}</b>
            </span>
          </h3>

          <table className="w-full text-sm mt-3">
            <thead>
              <tr className="bg-gray-50 text-left">
                <th className="p-3 w-16">#</th>
                <th className="p-3">Name</th>
                <th className="p-3">Description</th>
                <th className="p-3 w-36 text-center print:hidden">Action</th>
              </tr>
            </thead>
            <tbody>
              {list.map((d, i) => (
                <tr key={d.id} className="border-t">
                  <td className="p-3">{i + 1}</td>
                  <td className="p-3">{d.name}</td>
                  <td className="p-3">{d.description}</td>
                  <td className="p-3 text-center print:hidden">
                    <button
                      onClick={() => { setForm(d); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                      className="text-blue-600 mr-3"
                    >
                      Edit
                    </button>
                    <button onClick={() => remove(d.id)} className="text-red-600">Delete</button>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={4} className="p-6 text-center text-gray-500">
                    No departments yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {/* Footer */}
<div className="mt-5 bg-blue-800 text-white text-center py-4 rounded-md text-sm print:hidden">
  © 2026 <span className="font-semibold text-yellow-400">Golden Lake ERP</span>. All Rights Reserved.
</div>
      </div>
    </div>
  );
}