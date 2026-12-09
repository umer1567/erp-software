"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download } from "lucide-react";

import { downloadReportPdf, printDateText } from "@/lib/report-pdf";

const TONE_CLASS = {
  neg: "text-red-600",
  warn: "text-amber-700",
};

/**
 * Paper-style print preview with a "Download PDF" button.
 * The spec shape is described at the top of lib/report-pdf.js.
 *
 *   {previewSpec && (
 *     <ReportPrintPreview spec={previewSpec} onClose={() => setPreviewSpec(null)} />
 *   )}
 *
 * "Printed by" is always loaded from the server (/api/reports/current-user)
 * each time the preview opens. Nothing is cached in the browser, so one user
 * can never see another user's name.
 */
export default function ReportPrintPreview({ spec, onClose }) {
  const [printedBy, setPrintedBy] = useState("");
  const [userError, setUserError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [printDate] = useState(() => printDateText());

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Esc closes the preview; the page behind it does not scroll.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") onCloseRef.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Load "Printed by" from the server: username (ROLE).
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const res = await fetch("/api/reports/current-user", {
          cache: "no-store",
          headers: { Accept: "application/json" },
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === false) throw new Error("not ok");
        const name = json.username || json.full_name || "";
        if (!name) throw new Error("no name");
        if (!cancelled) setPrintedBy(json.role_name ? `${name} (${json.role_name})` : name);
      } catch {
        if (!cancelled) {
          setUserError(
            "Could not confirm who is printing, so Download PDF is turned off. Close this window and try again, or sign in again.",
          );
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDownload() {
    setBusy(true);
    setError("");
    try {
      await downloadReportPdf({ ...spec, printedBy, printDate });
    } catch (err) {
      setError(err instanceof Error ? `PDF download failed: ${err.message}` : "PDF download failed.");
    } finally {
      setBusy(false);
    }
  }

  if (typeof document === "undefined") return null;

  const columns = spec.columns || [];
  const rows = spec.rows || [];
  const wide = columns.length > 14;
  const th = `px-2 py-2 font-bold uppercase text-blue-900 ${wide ? "text-[9px]" : "text-[10px]"}`;
  const td = "px-2 py-1.5";
  const tdr = `${td} text-right tabular-nums`;
  const cellClass = (i) => (columns[i]?.align === "right" ? tdr : td);

  const infoBox = (title, items) => (
    <section className="overflow-hidden rounded-lg border border-blue-100 bg-blue-50/40">
      <h3 className="bg-blue-100/70 px-4 py-2.5 font-serif text-sm font-bold text-blue-900">{title}</h3>
      <dl className="space-y-1.5 px-4 py-3 text-xs">
        {(items || []).map(([k, v]) => (
          <div key={k} className="grid grid-cols-[120px_1fr] gap-2">
            <dt className="text-slate-500">{k}</dt>
            <dd className="break-words font-bold text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[300] overflow-y-auto bg-slate-900/70"
      role="dialog"
      aria-modal="true"
      aria-label="Print preview"
    >
      {/* Buttons stay visible while the paper scrolls */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-center gap-3 bg-slate-900/80 px-3 py-3 backdrop-blur">
        <button
          type="button"
          onClick={handleDownload}
          disabled={busy || !printedBy}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow transition hover:bg-blue-700 disabled:opacity-60"
        >
          <Download className="h-4 w-4" />
          {busy ? "Preparing PDF..." : "Download PDF"}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-blue-200 bg-white px-5 py-2.5 text-sm font-bold text-blue-700 shadow transition hover:bg-blue-50"
        >
          Close
        </button>
      </div>

      <div className="mx-auto max-w-[1180px] p-3 pb-10 sm:px-8">
        {(error || userError) && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {error || userError}
          </div>
        )}

        <article className="overflow-hidden border-t-4 border-t-blue-500 bg-white p-5 text-slate-800 shadow-2xl sm:p-8">
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-3">
            <p className="font-serif text-base font-bold text-blue-900">{spec.companyName || "Golden Lake ERP"}</p>
            <div className="text-center">
              <h2 className="font-serif text-2xl font-bold text-blue-900">{spec.title}</h2>
              <div className="mx-auto mt-2 h-0.5 w-10 bg-amber-500" />
              {spec.badge && (
                <span className="mt-3 inline-block rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[9px] font-bold tracking-[0.2em] text-blue-700">
                  {spec.badge}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-600 sm:text-right">
              <p>Printed by: {printedBy || (userError ? "unavailable" : "...")}</p>
              <p>Print Date: {printDate}</p>
            </div>
          </div>

          <hr className="my-5 border-slate-200" />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {infoBox(spec.periodTitle || "Report Period:", spec.periodRows)}
            {infoBox(spec.summaryTitle || "Summary:", spec.summaryRows)}
          </div>

          {spec.detailLabel && (
            <p className="mb-2 mt-6 text-[10px] font-bold tracking-[0.2em] text-blue-700">{spec.detailLabel}</p>
          )}

          <div className="mt-4 overflow-x-auto">
            <table
              className={`w-full border-collapse text-left ${wide ? "text-[10px]" : "text-[11px]"}`}
              style={{ minWidth: Math.max(900, columns.length * 78) }}
            >
              <thead>
                <tr className="border-b-2 border-blue-300 bg-blue-100/70">
                  {columns.map((c, i) => (
                    <th key={i} className={`${th} ${c.align === "right" ? "text-right" : ""}`}>
                      {c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => {
                  if (r.type === "sub" || r.type === "total") {
                    const isTotal = r.type === "total";
                    const span = r.span || 1;
                    return (
                      <tr
                        key={ri}
                        className={
                          isTotal
                            ? "border-t-2 border-blue-300 bg-blue-100 font-bold text-blue-900"
                            : "border-b border-slate-200 bg-blue-50 font-bold text-blue-900"
                        }
                      >
                        <td className={td} colSpan={span}>
                          {r.label}
                        </td>
                        {(r.cells || []).map((c, ci) => (
                          <td key={ci} className={cellClass(span + ci)}>
                            {c}
                          </td>
                        ))}
                      </tr>
                    );
                  }
                  return (
                    <tr key={ri} className="border-b border-slate-200">
                      {(r.cells || []).map((c, ci) => (
                        <td key={ci} className={`${cellClass(ci)} ${TONE_CLASS[r.tones?.[ci]] || ""}`}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {spec.note && <p className="mt-3 text-[11px] italic text-amber-700">{spec.note}</p>}

          <p className="mt-6 text-center text-[10px] text-slate-400">
            {spec.companyName || "Golden Lake ERP"} &mdash; {spec.title}
          </p>
        </article>
      </div>
    </div>,
    document.body,
  );
}