"use client";

import { useEffect, useMemo, useState } from "react";

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const todayISO = () => {
  const d = new Date();
  const offset = d.getTimezoneOffset();

  return new Date(d.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10);
};

const prettyDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const DEFAULT_PERMISSIONS = {
  canView: false,
  canCreate: false,
  canUpdate: false,
  canDelete: false,
};

export default function CustomerClosingReportPage() {
  const [date, setDate] = useState(todayISO());
  const [location, setLocation] = useState("");
  const [zeroAllow, setZeroAllow] = useState(false);

  const [rows, setRows] = useState([]);

  const [facets, setFacets] = useState({
    locations: [],
  });

  const [permissions, setPermissions] = useState(
    DEFAULT_PERMISSIONS
  );

  const [permissionLoading, setPermissionLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  // Load permissions and dropdown data.
  useEffect(() => {
    let cancelled = false;

    async function loadInitialData() {
      try {
        const response = await fetch(
          "/api/customer-closing-report?facets=1",
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message ||
              data.error ||
              "Unable to load report permissions."
          );
        }

        if (cancelled) return;

        setPermissions({
          canView: Boolean(data.permissions?.canView),
          canCreate: Boolean(data.permissions?.canCreate),
          canUpdate: Boolean(data.permissions?.canUpdate),
          canDelete: Boolean(data.permissions?.canDelete),
        });

        setFacets({
          locations: data.locations || [],
        });
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
          setPermissions(DEFAULT_PERMISSIONS);
        }
      } finally {
        if (!cancelled) {
          setPermissionLoading(false);
        }
      }
    }

    loadInitialData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Search report.
  const handleSubmit = async () => {
    if (!permissions.canView) {
      setError("You do not have permission to view this report.");
      return;
    }

    if (!date) {
      setError("Date zaroori hai.");
      return;
    }

    setLoading(true);
    setError("");
    setSearched(false);
    setRows([]);
    setShowPreview(false);

    try {
      const qs = new URLSearchParams({
        date,
        location,
        zeroAllow: String(zeroAllow),
      });

      const res = await fetch(
        `/api/customer-closing-report?${qs.toString()}`,
        { cache: "no-store" }
      );

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(
          data.message || data.error || "Failed to load report."
        );
      }

      setRows(data.rows || []);

      if (data.permissions) {
        setPermissions({
          canView: Boolean(data.permissions.canView),
          canCreate: Boolean(data.permissions.canCreate),
          canUpdate: Boolean(data.permissions.canUpdate),
          canDelete: Boolean(data.permissions.canDelete),
        });
      }

      setSearched(true);
    } catch (err) {
      setRows([]);
      setSearched(false);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const total = useMemo(
    () =>
      rows.reduce(
        (sum, row) => sum + Number(row.closing_balance || 0),
        0
      ),
    [rows]
  );

  const label = (list, val) =>
    list.find((item) => String(item.id) === String(val))?.name ||
    "All";

  const locationLabel = label(facets.locations, location);

  const dateCls =
    "h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-400";

  // Open report preview.
  const handlePrintPreview = () => {
    if (!searched) {
      setError("Pehle SEARCH karein, phir print karein.");
      return;
    }

    if (!rows.length) {
      setError("There is no report data to print.");
      return;
    }

    setError("");
    setShowPreview(true);
  };

  // PRINT: Opens the printer dialog only.
  const handlePrint = () => {
    if (!searched || !rows.length) {
      setError("Please search the report before printing.");
      return;
    }

    window.print();
  };

  // DOWNLOAD PDF: Generates and downloads a separate PDF file.
  const handleDownloadPDF = async () => {
    if (!searched || !rows.length) {
      setError("Please search the report before downloading PDF.");
      return;
    }

    setPdfLoading(true);
    setError("");

    try {
      const { jsPDF } = await import("jspdf");
      const autoTableModule = await import("jspdf-autotable");

      const autoTable =
        autoTableModule.default || autoTableModule.autoTable;

      if (!autoTable) {
        throw new Error("PDF table generator could not be loaded.");
      }

      const doc = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      const pageWidth = doc.internal.pageSize.getWidth();

      // Company heading.
      doc.setFont("helvetica", "bold");
      doc.setFontSize(19);
      doc.setTextColor(25, 55, 110);
      doc.text("Golden Lake ERP", 14, 17);

      // Report title.
      doc.setFontSize(17);
      doc.setTextColor(25, 55, 110);

      doc.text(
        "Customer Closing Report",
        pageWidth / 2,
        17,
        { align: "center" }
      );

      // Print information.
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(80, 90, 105);

      doc.text(
        "Printed by: admin",
        pageWidth - 14,
        13,
        { align: "right" }
      );

      doc.text(
        `Print Date: ${new Date().toLocaleDateString("en-GB")}`,
        pageWidth - 14,
        18,
        { align: "right" }
      );

      doc.setDrawColor(210, 220, 235);
      doc.line(14, 23, pageWidth - 14, 23);

      // Report period.
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(35, 55, 90);
      doc.text("REPORT PERIOD", 14, 32);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(65, 75, 90);

      doc.text(`As On Date: ${prettyDate(date)}`, 14, 39);
      doc.text(`Location: ${locationLabel}`, 14, 45);
      doc.text(`Zero Allow: ${zeroAllow ? "Yes" : "No"}`, 14, 51);

      // Summary.
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(35, 55, 90);
      doc.text("SUMMARY", pageWidth / 2 + 10, 32);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(65, 75, 90);

      doc.text(
        `Total Customers: ${rows.length}`,
        pageWidth / 2 + 10,
        39
      );

      doc.text(
        `Total Closing Balance: ${fmt(total)}`,
        pageWidth / 2 + 10,
        45
      );

      // Detail heading.
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(35, 55, 90);
      doc.text("CUSTOMER CLOSING DETAIL", 14, 63);

      // PDF table.
      autoTable(doc, {
        startY: 68,

        head: [
          [
            "CUSTOMER CODE",
            "CUSTOMER NAME",
            "ADDRESS",
            "CLOSING BALANCE",
          ],
        ],

        body: rows.map((row) => [
          row.customer_code || "-",
          row.customer_name || "-",
          row.address || "-",
          fmt(row.closing_balance),
        ]),

        foot: [
          [
            {
              content: "Report Total:",
              colSpan: 3,
              styles: {
                halign: "left",
                fontStyle: "bold",
              },
            },
            {
              content: fmt(total),
              styles: {
                halign: "right",
                fontStyle: "bold",
              },
            },
          ],
        ],

        theme: "grid",

        headStyles: {
          fillColor: [232, 238, 251],
          textColor: [25, 55, 110],
          fontStyle: "bold",
          lineColor: [205, 215, 235],
          lineWidth: 0.2,
        },

        bodyStyles: {
          textColor: [35, 45, 60],
          lineColor: [220, 225, 235],
          lineWidth: 0.15,
          fontSize: 8,
          cellPadding: 3,
        },

        footStyles: {
          fillColor: [232, 238, 251],
          textColor: [25, 55, 110],
          lineColor: [205, 215, 235],
          lineWidth: 0.2,
        },

        columnStyles: {
          0: { cellWidth: 40 },
          1: { cellWidth: 65 },
          2: { cellWidth: 95 },
          3: { cellWidth: 45, halign: "right" },
        },

        margin: {
          left: 14,
          right: 14,
          bottom: 18,
        },

        didDrawPage: () => {
          const pageHeight = doc.internal.pageSize.getHeight();

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(130, 140, 155);

          doc.text(
            "Golden Lake ERP - Customer Closing Report",
            pageWidth / 2,
            pageHeight - 8,
            { align: "center" }
          );
        },
      });

      // Safe filename.
      const safeLocation = locationLabel
        .replace(/[^a-z0-9-_]/gi, "-")
        .replace(/-+/g, "-");

      const filename =
        `Customer-Closing-Report-${date}-${safeLocation}.pdf`;

      // Direct PDF download. Does not open the print dialog.
      doc.save(filename);
    } catch (err) {
      console.error("PDF download error:", err);

      setError(
        err.message || "Unable to generate PDF. Please try again."
      );
    } finally {
      setPdfLoading(false);
    }
  };

  // Permission loading screen.
  if (permissionLoading) {
    return (
      <div className="p-6">
        <div className="rounded-2xl border border-[#e3e7ee] bg-white p-10 text-center shadow-sm">
          <p className="text-sm font-medium text-slate-600">
            Loading Customer Closing Report...
          </p>
        </div>
      </div>
    );
  }

  // Hide report if View permission is disabled.
  if (!permissions.canView) {
    return (
      <div className="p-6">
        <div className="rounded-2xl border border-[#e3e7ee] bg-white p-10 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-slate-900">
            Customer Closing Report
          </h1>

          <p className="mt-3 text-sm text-red-600">
            You do not have permission to view this report.
            Please contact your administrator.
          </p>
        </div>
      </div>
    );
  }

  // ---------------- PRINT PREVIEW ----------------

  if (showPreview) {
    return (
      <div className="min-h-screen bg-[#eef2f7] p-6">
        <style>{`
          @page {
            size: A4 landscape;
            margin: 12mm;
          }

          @media print {
            html,
            body {
              background: #fff !important;
              margin: 0 !important;
              padding: 0 !important;
            }

            body * {
              visibility: hidden !important;
            }

            .print-report,
            .print-report * {
              visibility: visible !important;
            }

            .print-report {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: none !important;
              margin: 0 !important;
              padding: 0 !important;
              border: none !important;
              box-shadow: none !important;
            }

            .no-print {
              display: none !important;
            }

            .print-report table {
              width: 100% !important;
              border-collapse: collapse !important;
            }

            .print-report thead {
              display: table-header-group;
            }

            .print-report tr {
              break-inside: avoid;
            }

            .print-report th,
            .print-report td {
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
          }
        `}</style>

        {/* PREVIEW ACTION BUTTONS */}
        <div className="no-print mb-5 flex flex-wrap justify-center gap-3">

          {/* PRINT BUTTON */}
          <button
            type="button"
            onClick={handlePrint}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#1e5bd8] bg-white px-6 font-semibold text-[#1e5bd8] transition hover:bg-blue-50"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
            </svg>
            Print
          </button>

          {/* CLOSE BUTTON */}
          <button
            type="button"
            onClick={() => {
              setShowPreview(false);
              setError("");
            }}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1e5bd8] px-6 font-semibold text-white transition hover:bg-[#1748b4]"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
            Close
          </button>

          {/* DOWNLOAD PDF BUTTON */}
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={pdfLoading || !rows.length}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#15803d] px-6 font-semibold text-white transition hover:bg-[#166534] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pdfLoading ? (
              <>
                <svg
                  className="animate-spin"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    strokeOpacity="0.25"
                  />
                  <path d="M21 12a9 9 0 00-9-9" />
                </svg>
                Generating...
              </>
            ) : (
              <>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M12 3v12m0 0l-4-4m4 4l4-4M5 17v4h14v-4" />
                </svg>
                Download PDF
              </>
            )}
          </button>
        </div>

        {/* PDF ERROR MESSAGE */}
        {error && (
          <div className="no-print mx-auto mb-4 max-w-[1320px] rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* REPORT OUTPUT */}
        <div className="print-report sheet mx-auto max-w-[1320px] border-t-[5px] border-[#2f5fd0] bg-white px-8 py-7 shadow-md">
          <div className="flex justify-between">
            <div className="font-serif text-lg font-bold text-blue-900">
              Golden Lake ERP
            </div>

            <div className="text-center">
              <div className="font-serif text-3xl font-bold text-blue-900">
                Customer Closing Report
              </div>

              <div className="mx-auto my-2 h-[3px] w-[60px] bg-amber-500" />

              <span className="rounded-full border border-blue-200 px-4 py-1 text-xs font-semibold tracking-widest text-blue-700">
                CUSTOMER REPORT
              </span>
            </div>

            <div className="text-right text-sm leading-7 text-slate-600">
              <div>Printed by: admin</div>

              <div>
                Print Date: {new Date().toLocaleDateString("en-GB")}
              </div>
            </div>
          </div>

          <hr className="my-6 border-slate-200" />

          <div className="grid grid-cols-2 gap-5">
            <Box title="Report Period:">
              <Line k="As On Date:" v={prettyDate(date)} />
              <Line k="Location:" v={locationLabel} />
              <Line k="Zero Allow:" v={zeroAllow ? "Yes" : "No"} />
            </Box>

            <Box title="Summary:">
              <Line k="Total Customers:" v={rows.length} />
              <Line k="Total Closing Balance:" v={fmt(total)} />
            </Box>
          </div>

          <div className="my-6 text-xs font-bold tracking-widest text-blue-700">
            CUSTOMER CLOSING DETAIL
          </div>

          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b-2 border-blue-200 bg-blue-50">
                {[
                  "CUSTOMER CODE",
                  "CUSTOMER NAME",
                  "ADDRESS",
                ].map((heading) => (
                  <th key={heading} className="p-2 text-left">
                    {heading}
                  </th>
                ))}

                <th className="p-2 text-right">
                  CLOSING BALANCE
                </th>
              </tr>
            </thead>

            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.customer_id}
                  className="border-b border-slate-200"
                >
                  <td className="p-2">
                    {row.customer_code || "-"}
                  </td>

                  <td className="p-2">
                    {row.customer_name || "-"}
                  </td>

                  <td className="p-2">
                    {row.address || "-"}
                  </td>

                  <td className="p-2 text-right">
                    {fmt(row.closing_balance)}
                  </td>
                </tr>
              ))}

              {rows.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="p-5 text-center text-slate-500"
                  >
                    No data found
                  </td>
                </tr>
              )}

              <tr className="border-t-2 border-blue-200 bg-blue-50 font-bold">
                <td className="p-2" colSpan={3}>
                  Report Total:
                </td>

                <td className="p-2 text-right">
                  {fmt(total)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="mt-6 text-center text-xs text-slate-400">
            Golden Lake ERP — Customer Closing Report
          </div>
        </div>
      </div>
    );
  }

  // ---------------- MAIN SCREEN ----------------

  return (
    <div className="p-6 text-slate-900">
      <div className="rounded-2xl border border-[#e3e7ee] bg-white p-5 shadow-sm">
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Customer Closing Report
        </h1>

        <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#e3e7ee] bg-[#f8f9fc] p-4">
          <Field label="Date *">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={dateCls}
            />
          </Field>

          <Field label="Location">
            <Select
              value={location}
              onChange={setLocation}
              list={facets.locations}
            />
          </Field>

          <label className="flex h-10 items-center gap-2 rounded-lg px-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={zeroAllow}
              onChange={(e) => setZeroAllow(e.target.checked)}
              className="h-4 w-4 accent-blue-600"
            />
            Zero Allow
          </label>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading || !date || !permissions.canView}
            className="flex h-10 items-center gap-2 rounded-lg bg-[#1d4fd7] px-5 text-sm font-bold tracking-wide text-white hover:bg-[#1a44b8] disabled:opacity-60"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>

            {loading ? "LOADING..." : "SEARCH"}
          </button>

          <button
            type="button"
            onClick={handlePrintPreview}
            disabled={!searched || !rows.length}
            className="flex h-10 items-center gap-2 rounded-lg border border-[#d5dae3] bg-white px-5 text-sm font-bold tracking-wide text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />
            </svg>

            PRINT
          </button>
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-600">
            {error}
          </p>
        )}

        {!searched ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#cfd6e4] bg-[#f8f9fc] px-4 py-16 text-center">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#e8eefc] text-[#4f6bdc]">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </div>

            <p className="text-base font-semibold text-slate-800">
              Choose your filters to begin
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Set the options above, then click Search to load the report.
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <div className="mb-3 flex items-center justify-end">
              <span className="text-sm text-slate-600">
                Total Row Count {rows.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#e3e7ee]">
              <table className="w-full min-w-[750px] text-sm text-slate-900">
                <thead className="bg-[#f3f5fa] text-left text-slate-600">
                  <tr>
                    {[
                      "Customer Code",
                      "Customer Name",
                      "Address",
                    ].map((heading) => (
                      <th
                        key={heading}
                        className="px-3 py-2.5 font-semibold"
                      >
                        {heading}
                      </th>
                    ))}

                    <th className="px-3 py-2.5 text-right font-semibold">
                      Closing Balance
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-3 py-8 text-center text-slate-500"
                      >
                        No data found
                      </td>
                    </tr>
                  )}

                  {rows.map((row) => (
                    <tr
                      key={row.customer_id}
                      className="border-t border-[#e3e7ee] text-slate-900"
                    >
                      <td className="px-3 py-2">
                        {row.customer_code || "-"}
                      </td>

                      <td className="px-3 py-2">
                        {row.customer_name || "-"}
                      </td>

                      <td className="px-3 py-2">
                        {row.address || "-"}
                      </td>

                      <td className="px-3 py-2 text-right">
                        {fmt(row.closing_balance)}
                      </td>
                    </tr>
                  ))}

                  {rows.length > 0 && (
                    <tr className="border-t border-[#cfd6e4] bg-[#eaeef7] font-semibold text-slate-900">
                      <td className="px-3 py-2.5" colSpan={3}>
                        Report Total:
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        {fmt(total)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-lg bg-[#1e5bd8] px-4 py-3 text-center text-sm text-white">
        © 2026{" "}
        <span className="font-semibold text-yellow-300">
          Golden Lake ERP
        </span>
        . All Rights Reserved.
      </div>
    </div>
  );
}

// ---------------- HELPERS ----------------

function Field({ label, children }) {
  return (
    <div className="flex min-w-[150px] flex-1 flex-col gap-1.5">
      <label className="text-xs font-semibold text-slate-700">
        {label}
      </label>

      {children}
    </div>
  );
}

function Select({ value, onChange, list }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 w-full rounded-lg border border-[#d5dae3] bg-white px-3 text-sm text-slate-800 outline-none hover:border-[#b9c2d3] focus:border-blue-400"
    >
      <option value="">Select...</option>

      {list.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </select>
  );
}

function Box({ title, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#d6e0f5]">
      <div className="bg-[#e8eefb] px-4 py-3 font-serif font-bold text-blue-900">
        {title}
      </div>

      <div className="px-4 py-3">{children}</div>
    </div>
  );
}

function Line({ k, v }) {
  return (
    <div className="flex text-[13px] leading-[30px]">
      <span className="w-[170px] shrink-0 text-slate-500">
        {k}
      </span>

      <span className="font-bold">{v}</span>
    </div>
  );
}