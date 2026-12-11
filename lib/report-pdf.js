/**
 * Shared PDF builder for report print forms.
 *
 * Every report passes a "spec" object:
 *
 * {
 *   fileName: "items-closing-2026-12-04.pdf",
 *   companyName: "Golden Lake ERP",            // optional
 *   title: "Items Closing As On Date",
 *   badge: "ITEMS CLOSING REPORT",             // optional
 *   detailLabel: "CLOSING STOCK DETAIL",       // optional
 *   periodTitle: "Report Period:",             // optional
 *   summaryTitle: "Summary:",                  // optional
 *   periodRows:  [["As on date:", "04-Dec-2026"], ...],
 *   summaryRows: [["Total Rows:", "12"], ...],
 *   columns: [{ header: "Name", align: "left" | "right", width: 22 (mm, optional) }],
 *   rows: [
 *     { type: "row",   cells: [...one value per column], tones: [null, "neg", "warn"] },
 *     { type: "sub",   label: "Customer Total:", span: 7, cells: [...values for the columns after the span] },
 *     { type: "total", label: "Report Total:",   span: 7, cells: [...] },
 *   ],
 *   note: "Optional italic note under the table",
 *   fontSize: 7,                                // optional table font size
 *   orientation: "landscape" | "portrait",      // optional, default landscape
 *   printedBy: "my_ (ADMIN)",                   // filled in by ReportPrintPreview
 *   printDate: "05-12-2026",                    // filled in by ReportPrintPreview
 * }
 */

const NAVY = [30, 58, 138];
const TONE_COLORS = { neg: [220, 38, 38], warn: [180, 83, 9] };

// Common "smart" characters become plain ones so they do not turn into "?".
const CHAR_MAP = {
  "\u2013": "-",
  "\u2014": "-",
  "\u2018": "'",
  "\u2019": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u2026": "...",
};

// The built-in PDF font cannot draw non-Latin letters (for example Urdu).
// They become "?" here. To support Urdu later, this is the one place to change.
export const pdfText = (v) =>
  String(v ?? "")
    .replace(/[\u2013\u2014\u2018\u2019\u201C\u201D\u2026]/g, (m) => CHAR_MAP[m])
    .replace(/[^\u0000-\u00FF]/g, "?");

// Print date as DD-MM-YYYY (taken from the browser clock, it is not report data).
export function printDateText() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
}

export async function downloadReportPdf(spec) {
  const columns = spec.columns || [];
  const rows = spec.rows || [];
  if (columns.length === 0 || rows.length === 0) {
    throw new Error("There are no rows to print.");
  }

  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const txt = pdfText;

  const company = spec.companyName || "Golden Lake ERP";
  const periodRows = spec.periodRows || [];
  const summaryRows = spec.summaryRows || [];

  const doc = new jsPDF({
    orientation: spec.orientation || "landscape",
    unit: "mm",
    format: "a4",
  });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 10;

  // ---- Header ----
  doc.setFont("times", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...NAVY);
  doc.text(txt(company), M, 14);

  doc.setFontSize(18);
  doc.text(txt(spec.title), W / 2, 16, { align: "center" });

  doc.setDrawColor(245, 158, 11);
  doc.setLineWidth(0.8);
  doc.line(W / 2 - 9, 19.5, W / 2 + 9, 19.5);

  if (spec.badge) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(30, 64, 175);
    const badge = txt(spec.badge);
    const bw = doc.getTextWidth(badge) + 9;
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(191, 219, 254);
    doc.setLineWidth(0.2);
    doc.roundedRect(W / 2 - bw / 2, 22, bw, 5, 2.5, 2.5, "FD");
    doc.text(badge, W / 2, 25.5, { align: "center" });
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Printed by: ${txt(spec.printedBy || "-")}`, W - M, 14, { align: "right" });
  doc.text(`Print Date: ${txt(spec.printDate || "")}`, W - M, 18.5, { align: "right" });

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.2);
  doc.line(M, 29.5, W - M, 29.5);

  // ---- Two information boxes (long values wrap instead of running out) ----
  const boxY = 33;
  const boxW = (W - 2 * M - 6) / 2;
  const valueX = 34;
  const valueW = boxW - valueX - 4;
  const LINE = 3.6;
  const GAP = 1.1;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  const layout = (items) =>
    items.map(([k, v]) => ({ k, lines: doc.splitTextToSize(txt(v), valueW) }));
  const periodLayout = layout(periodRows);
  const summaryLayout = layout(summaryRows);
  const bodyHeight = (L) => L.reduce((s, it) => s + Math.max(1, it.lines.length) * LINE + GAP, 0);
  const boxH = 13 + Math.max(bodyHeight(periodLayout), bodyHeight(summaryLayout), 4) + 2;

  const drawBox = (x, title, L) => {
    doc.setFillColor(247, 250, 255);
    doc.setDrawColor(219, 234, 254);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, boxY, boxW, boxH, 2, 2, "FD");
    doc.setFillColor(226, 236, 252);
    doc.roundedRect(x, boxY, boxW, 8, 2, 2, "F");
    doc.rect(x, boxY + 4, boxW, 4, "F");
    doc.setFont("times", "bold");
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text(txt(title), x + 4, boxY + 5.5);
    doc.setFontSize(7.5);
    let y = boxY + 13;
    L.forEach(({ k, lines }) => {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(txt(k), x + 4, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(lines, x + valueX, y);
      y += Math.max(1, lines.length) * LINE + GAP;
    });
  };

  drawBox(M, spec.periodTitle || "Report Period:", periodLayout);
  drawBox(M + boxW + 6, spec.summaryTitle || "Summary:", summaryLayout);

  let tableTop = boxY + boxH + 5;
  if (spec.detailLabel) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(30, 64, 175);
    doc.text(txt(spec.detailLabel), M, tableTop + 1);
    tableTop += 3;
  }

  // ---- Detail table (ALL rows, header repeats on every page) ----
  const body = rows.map((r) => {
    if (r.type === "sub" || r.type === "total") {
      return [
        { content: txt(r.label), colSpan: r.span || 1 },
        ...(r.cells || []).map((c) => txt(c)),
      ];
    }
    return (r.cells || []).map((c) => txt(c));
  });

  const columnStyles = {};
  columns.forEach((c, i) => {
    columnStyles[i] = {
      halign: c.align === "right" ? "right" : "left",
      cellWidth: c.width || "auto",
    };
  });

  const baseFont = spec.fontSize || (columns.length > 14 ? 6 : 7);

  autoTable(doc, {
    startY: tableTop,
    head: [columns.map((c) => txt(c.header))],
    body,
    theme: "plain",
    showHead: "everyPage",
    rowPageBreak: "avoid",
    margin: { left: M, right: M, top: 14, bottom: 14 },
    styles: {
      font: "helvetica",
      fontSize: baseFont,
      cellPadding: 1.6,
      textColor: [30, 41, 59],
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [226, 236, 252],
      textColor: NAVY,
      fontStyle: "bold",
      fontSize: baseFont - 0.2,
    },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === "head") {
        data.cell.styles.halign = columns[data.column.index]?.align === "right" ? "right" : "left";
        return;
      }
      if (data.section !== "body") return;
      const r = rows[data.row.index];
      if (!r) return;

      if (r.type === "sub") {
        data.cell.styles.fillColor = [240, 246, 255];
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = NAVY;
      } else if (r.type === "total") {
        data.cell.styles.fillColor = [219, 234, 254];
        data.cell.styles.fontStyle = "bold";
        data.cell.styles.textColor = NAVY;
      } else {
        const tone = r.tones?.[data.column.index];
        if (tone && TONE_COLORS[tone]) data.cell.styles.textColor = TONE_COLORS[tone];
      }
    },
    didDrawCell: (data) => {
      if (data.section !== "body") return;
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.15);
      doc.line(
        data.cell.x,
        data.cell.y + data.cell.height,
        data.cell.x + data.cell.width,
        data.cell.y + data.cell.height,
      );
    },
  });

  if (spec.note) {
    let y = doc.lastAutoTable.finalY + 5;
    if (y > H - 18) {
      doc.addPage();
      y = 16;
    }
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.setTextColor(180, 83, 9);
    doc.text(doc.splitTextToSize(txt(spec.note), W - 2 * M), M, y);
  }

  // ---- Footer on every page ----
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`${txt(company)} - ${txt(spec.title)}`, W / 2, H - 6, { align: "center" });
    doc.text(`Page ${i} of ${pages}`, W - M, H - 6, { align: "right" });
  }

  doc.save(spec.fileName || "report.pdf");
  return true;
}