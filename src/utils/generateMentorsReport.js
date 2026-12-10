import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// PDF report of every mentor in the list passed in (the Mentors page passes
// all mentors matching the current filters, not just the visible page).
export const generateMentorsReport = (mentors = [], { filtersLabel = "" } = {}) => {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const generatedAt = new Date().toLocaleString();

  doc.setFontSize(16);
  doc.text("Mentors Report", 40, 40);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated ${generatedAt} · ${mentors.length} mentors`, 40, 56);
  if (filtersLabel) doc.text(`Filters: ${filtersLabel}`, 40, 69);

  const totalStudents = mentors.reduce((n, m) => n + (Number(m.currentMentees) || 0), 0);
  const totalMeetings = mentors.reduce((n, m) => n + (Number(m.meetings) || 0), 0);

  autoTable(doc, {
    startY: filtersLabel ? 80 : 68,
    head: [[
      "#", "Mentor", "Employee code", "Email", "Department", "Designation",
      "Students", "Meetings", "Attendance", "Workload", "Status",
    ]],
    body: mentors.map((m, index) => [
      index + 1,
      m.fullName || "—",
      m.employeeCode || "—",
      m.email || "—",
      m.department?.name || "—",
      m.designation || "—",
      `${Number(m.currentMentees) || 0}/${Number(m.maxMentees) || 0}`,
      m.meetings ?? "—",
      typeof m.attendance === "number" ? `${m.attendance}%` : "—",
      m.workload || "—",
      m.status || (m.isActive ? "Active" : "Inactive"),
    ]),
    foot: [["", "Total", "", "", "", "", String(totalStudents), String(totalMeetings), "", "", ""]],
    styles: { fontSize: 7.5, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [37, 99, 235] },
    footStyles: { fillColor: [241, 245, 249], textColor: 30, fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 22 }, 3: { cellWidth: 130 } },
    margin: { left: 40, right: 40 },
    didDrawPage: () => {
      const page = doc.internal.getNumberOfPages();
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(`Page ${page}`, doc.internal.pageSize.getWidth() - 70, doc.internal.pageSize.getHeight() - 20);
    },
  });

  doc.save(`mentors-report-${new Date().toISOString().slice(0, 10)}.pdf`);
};

export default generateMentorsReport;
