import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  drawMentoringReportFooter,
  drawMentoringReportHeader,
  REPORT_COLORS,
} from "./mentoringReportPdfTemplate";

// PDF report of every mentor in the list passed in (the Mentors page passes
// all mentors matching the current filters, not just the visible page).
export const generateMentorsReport = async (mentors = [], { filtersLabel = "" } = {}) => {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const generatedAt = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const { navy, blueLight, rowFill, border, pageMargin } = REPORT_COLORS;

  await drawMentoringReportHeader(doc, "Mentors Report");
  doc.setFont("times", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...REPORT_COLORS.muted);
  doc.text(`Generated ${generatedAt} · ${mentors.length} mentors`, pageMargin * (72 / 25.4), 122);
  if (filtersLabel) doc.text(`Filters: ${filtersLabel}`, pageMargin * (72 / 25.4), 136);

  const totalStudents = mentors.reduce((n, m) => n + (Number(m.currentMentees) || 0), 0);
  const totalMeetings = mentors.reduce((n, m) => n + (Number(m.meetings) || 0), 0);

  autoTable(doc, {
    startY: filtersLabel ? 153 : 139,
    head: [[
      "#", "Mentor", "Email", "Department", "Designation", "Students", "Meetings",
    ]],
    body: mentors.map((m, index) => [
      index + 1,
      m.fullName || "—",
      m.email || "—",
      m.department?.name || "—",
      m.designation || "—",
      `${Number(m.currentMentees) || 0}/${Number(m.maxMentees) || 0}`,
      m.meetings ?? "—",
    ]),
    foot: [["", "Total", "", "", "", String(totalStudents), String(totalMeetings)]],
    styles: {
      font: "times",
      fontSize: 7.5,
      cellPadding: 4,
      overflow: "linebreak",
      textColor: [36, 50, 71],
      lineColor: border,
      lineWidth: 0.35,
    },
    headStyles: { fillColor: navy, textColor: [255, 255, 255], fontStyle: "bold" },
    footStyles: { fillColor: blueLight, textColor: navy, fontStyle: "bold" },
    alternateRowStyles: { fillColor: rowFill },
    columnStyles: { 0: { cellWidth: 22 }, 2: { cellWidth: 170 } },
    margin: {
      top: 48 * (72 / 25.4),
      left: pageMargin * (72 / 25.4),
      right: pageMargin * (72 / 25.4),
      bottom: 17 * (72 / 25.4),
    },
    showHead: "everyPage",
  });

  for (let page = 1; page <= doc.getNumberOfPages(); page += 1) {
    doc.setPage(page);
    await drawMentoringReportHeader(doc, "Mentors Report");
    drawMentoringReportFooter(doc, generatedAt);
  }

  doc.save(`mentors-report-${new Date().toISOString().slice(0, 10)}.pdf`);
};

export default generateMentorsReport;
