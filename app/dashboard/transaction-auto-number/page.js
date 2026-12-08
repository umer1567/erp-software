
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const styles = {
  page: {
    padding: "24px",
    color: "#172554",
    minHeight: "100vh",
    background: "#f4f7fc",
  },
  card: {
    background: "#fff",
    border: "1px solid #dbe4f0",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "18px",
  },
  input: {
    width: "100%",
    minWidth: "90px",
    padding: "9px 10px",
    border: "1px solid #cbd5e1",
    borderRadius: "7px",
    outline: "none",
    color: "#172554",
    background: "#fff",
  },
  button: {
    padding: "10px 18px",
    border: "none",
    borderRadius: "7px",
    background: "#1d4ed8",
    color: "#fff",
    fontWeight: "600",
    cursor: "pointer",
  },
};

const makePreview = (config) => {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const number = String(config.starting_number || 1).padStart(
    Number(config.number_length) || 6,
    "0"
  );

  return String(config.auto_number_format || "#PREFIX##NUMBER#")
    .replaceAll("#PREFIX#", config.prefix || "")
    .replaceAll("#YEAR#", config.year_wise ? year : "")
    .replaceAll("#MONTH#", config.month_wise ? month : "")
    .replaceAll("#NUMBER#", number);
};

export default function TransactionAutoNumberPage() {
  const [configs, setConfigs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canUpdate, setCanUpdate] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadConfigurations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/transaction-auto-number", {
        method: "GET",
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || "Data load nahi hua.");
      }

      const rows = Array.isArray(data)
        ? data
        : data.configs || data.data || [];

      setConfigs(rows);
      setCanUpdate(data.canUpdate !== false);
    } catch (err) {
      setError(err.message || "Configurations load nahi ho sakin.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigurations();
  }, [loadConfigurations]);

  const filteredConfigs = useMemo(() => {
    const value = search.toLowerCase().trim();

    if (!value) return configs;

    return configs.filter((item) =>
      [
        item.transaction_type,
        item.form_type,
        item.prefix,
        item.subsidiary,
        item.location,
        item.department,
      ]
        .join(" ")
        .toLowerCase()
        .includes(value)
    );
  }, [configs, search]);

  const updateField = (configId, field, value) => {
    setConfigs((previous) =>
      previous.map((item) =>
        item.config_id === configId
          ? { ...item, [field]: value }
          : item
      )
    );
  };

  const saveConfigurations = async () => {
    try {
      setSaving(true);
      setError("");
      setMessage("");

      const response = await fetch("/api/transaction-auto-number", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ configs }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || "Save nahi hua.");
      }

      setConfigs(data.configs || configs);
      setMessage("Transaction Auto Number settings successfully save ho gayi.");
    } catch (err) {
      setError(err.message || "Settings save nahi ho sakin.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main style={styles.page}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "15px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <div>
          <h1 style={{ fontSize: "25px", fontWeight: "800", margin: 0 }}>
            Transaction Auto Number
          </h1>
          <p style={{ color: "#64748b", marginTop: "7px" }}>
            Manage automatic numbering for ERP transactions
          </p>
        </div>

        <button
          type="button"
          style={{
            ...styles.button,
            opacity: saving || !canUpdate ? 0.6 : 1,
          }}
          disabled={saving || !canUpdate}
          onClick={saveConfigurations}
        >
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {message && (
        <div
          style={{
            ...styles.card,
            color: "#166534",
            background: "#f0fdf4",
            marginBottom: "12px",
          }}
        >
          {message}
        </div>
      )}

      {error && (
        <div
          style={{
            ...styles.card,
            color: "#b91c1c",
            background: "#fef2f2",
            marginBottom: "12px",
          }}
        >
          {error}
        </div>
      )}

      {!canUpdate && !loading && (
        <div style={styles.card}>
          Aapke paas settings update karne ki permission nahi hai.
        </div>
      )}

      <section style={styles.card}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "12px",
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div>
            <h2 style={{ fontSize: "17px", margin: 0 }}>
              Numbering Configurations
            </h2>
            <p style={{ color: "#64748b", fontSize: "13px" }}>
              Total configurations: {configs.length}
            </p>
          </div>

          <input
            style={{ ...styles.input, maxWidth: "300px" }}
            placeholder="Search transaction..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </section>

      {loading ? (
        <div style={styles.card}>Loading configurations...</div>
      ) : filteredConfigs.length === 0 ? (
        <div style={styles.card}>Koi transaction configuration nahi mili.</div>
      ) : (
        <div
          style={{
            ...styles.card,
            padding: 0,
            overflowX: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              minWidth: "1450px",
              borderCollapse: "collapse",
              fontSize: "13px",
            }}
          >
            <thead>
              <tr style={{ background: "#eaf0fb", textAlign: "left" }}>
                {[
                  "Transaction Type",
                  "Form Type",
                  "Prefix",
                  "Number Length",
                  "Starting Number",
                  "Subsidiary",
                  "Location",
                  "Department",
                  "Year Wise",
                  "Month Wise",
                  "Format",
                  "Preview",
                  "Active",
                ].map((heading) => (
                  <th
                    key={heading}
                    style={{
                      padding: "13px 10px",
                      borderBottom: "1px solid #dbe4f0",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredConfigs.map((item) => (
                <tr
                  key={item.config_id}
                  style={{ borderBottom: "1px solid #e2e8f0" }}
                >
                  <td style={{ padding: "10px", fontWeight: "700" }}>
                    {item.transaction_type}
                  </td>

                  <td style={{ padding: "10px" }}>
                    {item.form_type}
                  </td>

                  <td style={{ padding: "8px" }}>
                    <input
                      style={styles.input}
                      value={item.prefix || ""}
                      disabled={!canUpdate}
                      onChange={(e) =>
                        updateField(item.config_id, "prefix", e.target.value)
                      }
                    />
                  </td>

                  <td style={{ padding: "8px" }}>
                    <input
                      style={{ ...styles.input, width: "75px" }}
                      type="number"
                      min="1"
                      max="20"
                      value={item.number_length ?? 6}
                      disabled={!canUpdate}
                      onChange={(e) =>
                        updateField(
                          item.config_id,
                          "number_length",
                          Number(e.target.value)
                        )
                      }
                    />
                  </td>

                  <td style={{ padding: "8px" }}>
                    <input
                      style={styles.input}
                      type="number"
                      min="1"
                      value={item.starting_number ?? 1}
                      disabled={!canUpdate}
                      onChange={(e) =>
                        updateField(
                          item.config_id,
                          "starting_number",
                          Number(e.target.value)
                        )
                      }
                    />
                  </td>

                  {["subsidiary", "location", "department"].map((field) => (
                    <td key={field} style={{ padding: "8px" }}>
                      <input
                        style={styles.input}
                        value={item[field] || ""}
                        disabled={!canUpdate}
                        onChange={(e) =>
                          updateField(item.config_id, field, e.target.value)
                        }
                      />
                    </td>
                  ))}

                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(item.year_wise)}
                      disabled={!canUpdate}
                      onChange={(e) =>
                        updateField(
                          item.config_id,
                          "year_wise",
                          e.target.checked
                        )
                      }
                    />
                  </td>

                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(item.month_wise)}
                      disabled={!canUpdate}
                      onChange={(e) =>
                        updateField(
                          item.config_id,
                          "month_wise",
                          e.target.checked
                        )
                      }
                    />
                  </td>

                  <td style={{ padding: "8px" }}>
                    <input
                      style={styles.input}
                      value={item.auto_number_format || "#PREFIX##NUMBER#"}
                      disabled={!canUpdate}
                      onChange={(e) =>
                        updateField(
                          item.config_id,
                          "auto_number_format",
                          e.target.value
                        )
                      }
                    />
                  </td>

                  <td
                    style={{
                      padding: "10px",
                      fontWeight: "700",
                      color: "#1d4ed8",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {makePreview(item)}
                  </td>

                  <td style={{ textAlign: "center" }}>
                    <input
                      type="checkbox"
                      checked={item.is_active !== false}
                      disabled={!canUpdate}
                      onChange={(e) =>
                        updateField(
                          item.config_id,
                          "is_active",
                          e.target.checked
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ color: "#64748b", fontSize: "12px", marginTop: "12px" }}>
        Format tokens: #PREFIX# &nbsp; #YEAR# &nbsp; #MONTH# &nbsp; #NUMBER#
      </div>
    </main>
  );
}
