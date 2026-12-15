"use client";

import { useEffect, useState } from "react";

const initialLead = {
  companyName: "",
  source: "",
  status: "New",
  salesRep: "",
  contactPerson: "",
  designation: "",
  city: "",
  email: "",
  addressOne: "",
  country: "",
  phone: "",
  addressTwo: "",
  state: "",
  zipcode: "",
  addressThree: "",
  subsidiary: "",
  department: "",
  className: "",
  location: "",
};

const initialTask = {
  taskName: "",
  taskType: "",
  assignee: "",
  taskDate: "",
  isComplete: false,
};

const taskTypes = [
  "Demo",
  "Email",
  "Follow up",
  "General Phone",
  "Quotation",
  "Visit",
];

const countries = [
  "Pakistan",
  "United States",
  "United Kingdom",
  "United Arab Emirates",
  "Saudi Arabia",
  "Canada",
  "Australia",
  "India",
  "China",
  "Germany",
  "France",
  "Turkey",
  "Malaysia",
  "Qatar",
  "Oman",
];

const tabs = [
  "Task",
  "Comments",
  "Detail Requirements",
  "System Information",
  "Attachments",
  "Related Records",
];

// Employees-style: rectangular, compact inputs
const inputClass =
  "w-full h-[42px] border border-gray-300 bg-white px-3 text-sm outline-none focus:border-teal-700";

const labelClass = "mb-1 block text-[13px] text-gray-600";

export default function LeadsPage() {
  const [showForm, setShowForm] = useState(false);
  const [activeTab, setActiveTab] = useState("Task");

  const [users, setUsers] = useState([]);
  const [leads, setLeads] = useState([]);

  const [formData, setFormData] = useState(initialLead);
  const [editingLeadId, setEditingLeadId] = useState(null);

  const [search, setSearch] = useState("");

  const [tasks, setTasks] = useState([]);
  const [taskData, setTaskData] = useState(initialTask);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);

  useEffect(() => {
    async function loadUsers() {
      try {
        const response = await fetch("/api/pos-terminals/options", {
          cache: "no-store",
        });

        const data = await response.json();

        if (response.ok) {
          setUsers(data.users || []);
        } else {
          console.error("Users loading failed:", data.message);
        }
      } catch (error) {
        console.error("Users loading error:", error);
      }
    }

    loadUsers();
  }, []);

  function updateField(field, value) {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  function updateTaskField(field, value) {
    setTaskData((prev) => ({
      ...prev,
      [field]: value,
    }));
  }

  function openCreateForm() {
    setFormData({ ...initialLead });
    setTasks([]);
    setEditingLeadId(null);
    setActiveTab("Task");
    setShowTaskForm(false);
    setShowForm(true);
  }

  function openEditForm(lead) {
    setFormData({ ...lead });
    setTasks(lead.tasks || []);
    setEditingLeadId(lead.id);
    setActiveTab("Task");
    setShowTaskForm(false);
    setShowForm(true);
  }

  function saveLead() {
    if (!formData.companyName.trim()) {
      alert("Please enter Company Name.");
      return;
    }

    if (editingLeadId !== null) {
      setLeads((prev) =>
        prev.map((lead) =>
          lead.id === editingLeadId
            ? { ...formData, id: editingLeadId, tasks }
            : lead
        )
      );
    } else {
      setLeads((prev) => [
        ...prev,
        {
          ...formData,
          id: Date.now(),
          tasks,
        },
      ]);
    }

    setShowForm(false);
    setEditingLeadId(null);
    setFormData({ ...initialLead });
    setTasks([]);
  }

  function openAddTask() {
    setTaskData({ ...initialTask });
    setEditingTaskId(null);
    setShowTaskForm(true);
  }

  function saveTask() {
    if (!taskData.taskName.trim()) {
      alert("Please enter Task Name.");
      return;
    }

    if (!taskData.taskType) {
      alert("Please select Task Type.");
      return;
    }

    if (editingTaskId !== null) {
      setTasks((prev) =>
        prev.map((task) =>
          task.id === editingTaskId
            ? { ...taskData, id: editingTaskId }
            : task
        )
      );
    } else {
      setTasks((prev) => [
        ...prev,
        {
          ...taskData,
          id: Date.now(),
        },
      ]);
    }

    setShowTaskForm(false);
    setEditingTaskId(null);
    setTaskData({ ...initialTask });
  }

  function editTask(task) {
    setTaskData({ ...task });
    setEditingTaskId(task.id);
    setShowTaskForm(true);
  }

  function deleteTask(id) {
    if (confirm("Are you sure you want to delete this task?")) {
      setTasks((prev) => prev.filter((task) => task.id !== id));
    }
  }

  function toggleTaskComplete(id) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id
          ? { ...task, isComplete: !task.isComplete }
          : task
      )
    );
  }

  function getTaskCount(lead, type) {
    const leadTasks = lead.tasks || [];

    if (type === "Total Task") {
      return leadTasks.length;
    }

    if (type === "Open Task") {
      return leadTasks.filter((task) => !task.isComplete).length;
    }

    return leadTasks.filter(
      (task) =>
        task.taskType?.toLowerCase() === type.toLowerCase()
    ).length;
  }

  function renderInput(label, field, type = "text", required = false) {
    return (
      <div key={field}>
        <label className={labelClass}>
          {required && <span className="text-red-600">* </span>}
          {label}
        </label>

        <input
          type={type}
          value={formData[field] || ""}
          onChange={(e) => updateField(field, e.target.value)}
          className={inputClass}
        />
      </div>
    );
  }

  function renderSelect(label, field, options) {
    return (
      <div key={field}>
        <label className={labelClass}>{label}</label>

        <select
          value={formData[field] || ""}
          onChange={(e) => updateField(field, e.target.value)}
          className={inputClass}
        >
          <option value="">Select {label}</option>

          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  function renderSection(title, colsClass, children) {
    return (
      <div className="mb-4 border border-gray-300 bg-white">
        <div className="border-b border-gray-300 bg-gray-100 px-4 py-2.5 font-semibold text-gray-800">
          {title}
        </div>
        <div className={`grid grid-cols-1 gap-4 p-4 ${colsClass}`}>
          {children}
        </div>
      </div>
    );
  }

  const userOptions = users.map((user) => ({
    value: String(user.user_id),
    label: user.full_name || user.username,
  }));

  const countryOptions = countries.map((country) => ({
    value: country,
    label: country,
  }));

  const filteredLeads = leads.filter((lead) =>
    [
      lead.companyName,
      lead.contactPerson,
      lead.designation,
      lead.phone,
      lead.country,
      lead.email,
      lead.city,
      lead.source,
      lead.className,
      lead.status,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  // Summary boxes (form preview)
  const totalLeads = leads.length;
  const newLeads = leads.filter((lead) => lead.status === "New").length;
  const openTasksTotal = leads.reduce(
    (sum, lead) =>
      sum + (lead.tasks || []).filter((task) => !task.isComplete).length,
    0
  );

  return (
    <div className="min-h-screen bg-gray-50 p-5">
      {!showForm ? (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-800">
                Leads
              </h1>
              <p className="text-sm text-gray-500">
                Manage your leads
              </p>
            </div>

            <button
              onClick={openCreateForm}
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700"
            >
              + Create
            </button>
          </div>

          <div className="mb-4 rounded-lg border bg-white p-4">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search: All Text Columns"
              className="w-full rounded-md border px-3 py-2 text-sm md:w-80"
            />
          </div>

          <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-100 text-gray-700">
                <tr>
                  {[
                    "Lead Name",
                    "Contact Person",
                    "Designation",
                    "Phone",
                    "Country",
                    "Email",
                    "City",
                    "Lead Source",
                    "Class",
                    "Status",
                    "Total Task",
                    "Open Task",
                    "Demo",
                    "Email Tasks",
                    "Follow up on",
                    "General Phone",
                    "Quotation",
                    "Visit...",
                    "Edit",
                  ].map((heading) => (
                    <th key={heading} className="whitespace-nowrap p-3">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredLeads.length === 0 ? (
                  <tr>
                    <td
                      colSpan={19}
                      className="p-8 text-center text-gray-500"
                    >
                      No leads found
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => (
                    <tr key={lead.id} className="border-t hover:bg-gray-50">
                      <td className="whitespace-nowrap p-3 font-medium">
                        {lead.companyName}
                      </td>
                      <td className="p-3">{lead.contactPerson}</td>
                      <td className="p-3">{lead.designation}</td>
                      <td className="p-3">{lead.phone}</td>
                      <td className="p-3">{lead.country}</td>
                      <td className="p-3">{lead.email}</td>
                      <td className="p-3">{lead.city}</td>
                      <td className="p-3">{lead.source}</td>
                      <td className="p-3">{lead.className}</td>
                      <td className="p-3">{lead.status}</td>

                      <td className="p-3 text-center">
                        {getTaskCount(lead, "Total Task")}
                      </td>
                      <td className="p-3 text-center">
                        {getTaskCount(lead, "Open Task")}
                      </td>
                      <td className="p-3 text-center">
                        {getTaskCount(lead, "Demo")}
                      </td>
                      <td className="p-3 text-center">
                        {getTaskCount(lead, "Email")}
                      </td>
                      <td className="p-3 text-center">
                        {getTaskCount(lead, "Follow up")}
                      </td>
                      <td className="p-3 text-center">
                        {getTaskCount(lead, "General Phone")}
                      </td>
                      <td className="p-3 text-center">
                        {getTaskCount(lead, "Quotation")}
                      </td>
                      <td className="p-3 text-center">
                        {getTaskCount(lead, "Visit")}
                      </td>

                      <td className="p-3">
                        <button
                          onClick={() => openEditForm(lead)}
                          className="font-medium text-blue-600 hover:text-blue-800"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-sm text-gray-500">
            Total: {filteredLeads.length}
          </p>
        </>
      ) : (
        <div className="mx-auto max-w-[1300px]">
          {/* Header (Employees style) */}
          <div className="mb-4 flex items-start justify-between border-b-2 border-teal-700 pb-3">
            <div>
              <div className="text-[13px] font-bold tracking-wide text-teal-700">
                Golden Lake ERP
              </div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
                <span className="rounded-sm bg-teal-700 px-2 py-0.5 text-xs text-white">
                  {editingLeadId !== null ? "Edit" : "Add"}
                </span>
              </div>
            </div>

            <div className="flex gap-2 print:hidden">
              <button
                onClick={() => window.print()}
                className="border border-gray-400 bg-white px-5 py-2 text-lg hover:bg-gray-50"
              >
                Print
              </button>
              <button
                onClick={() => setShowForm(false)}
                className="border border-gray-400 bg-white px-5 py-2 text-lg hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>

          {/* Summary boxes */}
          <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              ["Total Leads", totalLeads],
              ["New", newLeads],
              ["Open Tasks", openTasksTotal],
            ].map(([label, value]) => (
              <div key={label} className="border border-gray-300 bg-white px-4 py-3">
                <div className="text-[13px] text-gray-600">{label}</div>
                <div className="text-xl font-semibold text-gray-900">{value}</div>
              </div>
            ))}
          </div>

          {renderSection(
            "Lead - Primary Information",
            "md:grid-cols-3",
            <>
              {renderInput("Company Name", "companyName", "text", true)}

              {renderSelect("Source", "source", [
                { value: "Website", label: "Website" },
                { value: "Referral", label: "Referral" },
                { value: "Facebook", label: "Facebook" },
              ])}

              {renderSelect("Status", "status", [
                { value: "New", label: "New" },
                { value: "Contacted", label: "Contacted" },
                { value: "Qualified", label: "Qualified" },
              ])}

              {renderSelect("Sales Rep", "salesRep", userOptions)}
              {renderInput("Contact Person", "contactPerson")}
              {renderInput("Designation", "designation")}
            </>
          )}

          {renderSection(
            "Email / Phone / Address",
            "md:grid-cols-3",
            <>
              {renderInput("City", "city")}
              {renderInput("Email", "email", "email")}
              {renderInput("Address One", "addressOne")}

              {renderSelect("Country", "country", countryOptions)}

              {renderInput("Phone", "phone", "tel")}
              {renderInput("Address Two", "addressTwo")}
              {renderInput("State", "state")}
              {renderInput("Zipcode", "zipcode")}
              {renderInput("Address Three", "addressThree")}
            </>
          )}

          {renderSection(
            "Classifications",
            "md:grid-cols-4",
            <>
              {renderInput("Subsidiary", "subsidiary")}
              {renderInput("Department", "department")}
              {renderInput("Class", "className")}
              {renderInput("Location", "location")}
            </>
          )}

          <div className="mb-4 border border-gray-300 bg-white">
            <div className="flex flex-wrap border-b border-gray-300 bg-gray-100">
              {tabs.map((tab) => (
                <button
                  key={tab}
                  onClick={() => {
                    setActiveTab(tab);
                    setShowTaskForm(false);
                  }}
                  className={`border-b-2 px-4 py-2.5 text-sm font-medium ${
                    activeTab === tab
                      ? "border-teal-700 bg-white text-teal-700"
                      : "border-transparent text-gray-600 hover:text-teal-700"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="p-4">
              {activeTab === "Task" ? (
                <>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold text-gray-800">
                      Tasks
                    </h2>

                    <button
                      onClick={openAddTask}
                      className="bg-teal-700 px-4 py-2 text-sm text-white hover:bg-teal-800 print:hidden"
                    >
                      + Add Task
                    </button>
                  </div>

                  {showTaskForm && (
                    <div className="mb-5 border border-gray-300 bg-gray-50 p-4">
                      <h3 className="mb-4 font-semibold text-gray-800">
                        {editingTaskId !== null ? "Edit Task" : "Add Task"}
                      </h3>

                      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                        <div>
                          <label className={labelClass}>Task Name</label>
                          <input
                            type="text"
                            value={taskData.taskName}
                            onChange={(e) =>
                              updateTaskField("taskName", e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>

                        <div>
                          <label className={labelClass}>Task Type</label>
                          <select
                            value={taskData.taskType}
                            onChange={(e) =>
                              updateTaskField("taskType", e.target.value)
                            }
                            className={inputClass}
                          >
                            <option value="">Select Task Type</option>
                            {taskTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className={labelClass}>Assignee</label>
                          <select
                            value={taskData.assignee}
                            onChange={(e) =>
                              updateTaskField("assignee", e.target.value)
                            }
                            className={inputClass}
                          >
                            <option value="">Select Assignee</option>
                            {users.map((user) => (
                              <option
                                key={user.user_id}
                                value={String(user.user_id)}
                              >
                                {user.full_name || user.username}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className={labelClass}>Task Date</label>
                          <input
                            type="date"
                            value={taskData.taskDate}
                            onChange={(e) =>
                              updateTaskField("taskDate", e.target.value)
                            }
                            className={inputClass}
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-sm text-gray-700">
                          <input
                            type="checkbox"
                            checked={taskData.isComplete}
                            onChange={(e) =>
                              updateTaskField("isComplete", e.target.checked)
                            }
                          />
                          Is Complete
                        </label>

                        <div className="flex gap-2">
                          <button
                            onClick={() => setShowTaskForm(false)}
                            className="border border-gray-400 bg-white px-4 py-2 text-sm"
                          >
                            Cancel
                          </button>

                          <button
                            onClick={saveTask}
                            className="bg-teal-700 px-4 py-2 text-sm text-white hover:bg-teal-800"
                          >
                            Save Task
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto border border-gray-300">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-gray-100 text-gray-700">
                        <tr>
                          <th className="p-3">Task Name</th>
                          <th className="p-3">Task Type</th>
                          <th className="p-3">Assignee</th>
                          <th className="p-3">Task Date</th>
                          <th className="p-3">Is Complete</th>
                          <th className="p-3 print:hidden">Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {tasks.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-6 text-center text-gray-500">
                              No tasks added
                            </td>
                          </tr>
                        ) : (
                          tasks.map((task) => {
                            const assignedUser = users.find(
                              (user) =>
                                String(user.user_id) === task.assignee
                            );

                            return (
                              <tr key={task.id} className="border-t">
                                <td className="p-3">{task.taskName}</td>
                                <td className="p-3">{task.taskType}</td>
                                <td className="p-3">
                                  {assignedUser
                                    ? assignedUser.full_name || assignedUser.username
                                    : ""}
                                </td>
                                <td className="p-3">{task.taskDate}</td>
                                <td className="p-3">
                                  <input
                                    type="checkbox"
                                    checked={task.isComplete}
                                    onChange={() => toggleTaskComplete(task.id)}
                                  />
                                </td>
                                <td className="whitespace-nowrap p-3 print:hidden">
                                  <button
                                    onClick={() => editTask(task)}
                                    className="mr-3 text-teal-700 hover:text-teal-900"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    onClick={() => deleteTask(task.id)}
                                    className="text-red-600 hover:text-red-800"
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
                </>
              ) : (
                <div className="border border-dashed border-gray-300 p-8 text-center">
                  <h3 className="font-semibold text-gray-700">
                    {activeTab}
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">
                    {activeTab} section is ready for configuration.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mb-8 flex flex-wrap justify-end gap-3 print:hidden">
            <button
              onClick={() => setShowForm(false)}
              className="border border-gray-400 bg-white px-5 py-2.5 text-gray-700 hover:bg-gray-100"
            >
              Cancel
            </button>

            <button
              onClick={saveLead}
              className="bg-teal-700 px-6 py-2.5 text-white hover:bg-teal-800"
            >
              Save
            </button>
          </div>
        </div>
      )}
    </div>
  );
}