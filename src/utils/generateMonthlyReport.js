import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  drawMentoringReportFooter,
  drawMentoringReportHeader,
  REPORT_COLORS,
} from "./mentoringReportPdfTemplate";

const TITLE = "Monthly Mentoring Report";
const MAX_STUDENT_ROWS = 40;
const MM = 72 / 25.4;

// Built-in PDF fonts only cover Latin text.
const formatDateTime = (value) =>
  new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

export const generateMonthlyReport = async (report) => {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const { navy, blueLight, rowFill, border, muted, pageMargin } = REPORT_COLORS;
  const margin = pageMargin * MM;
  const pageHeight = doc.internal.pageSize.getHeight();
  const top = 48 * MM;
  const bottom = 17 * MM;
  const generatedAt = formatDateTime(report.generatedAt);
  const monthLabel = new Date(`${report.month}-01T00:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
  const { summary, mentors, attention } = report;

  let y = top;
  const heading = (text, note = "") => {
    // Keep a heading together with the first rows of its table.
    if (y > pageHeight - bottom - 90) {
      doc.addPage();
      y = top;
    }
    doc.setFont("times", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...navy);
    doc.text(text, margin, y);
    if (note) {
      doc.setFont("times", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...muted);
      doc.text(note, margin, y + 13);
      y += 13;
    }
    y += 8;
  };
  const table = (options) => {
    autoTable(doc, {
      startY: y,
      theme: "grid",
      margin: { top, bottom, left: margin, right: margin },
      styles: {
        font: "times",
        fontSize: 9,
        cellPadding: 4,
        textColor: [36, 50, 71],
        lineColor: border,
        lineWidth: 0.35,
        overflow: "linebreak",
      },
      headStyles: { fillColor: navy, textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: rowFill },
      ...options,
    });
    y = doc.lastAutoTable.finalY + 26;
  };

  const labelStyle = { fontStyle: "bold", fillColor: blueLight };
  heading(monthLabel, "Meeting figures are for this month. Student, mentor and at-risk figures are as of the generated date.");
  table({
    body: [
      ["Meetings held", summary.meetingsHeld, "Marked completed", summary.meetingsMarkedCompleted],
      ["Students met", summary.studentsMet, "Mentors who held meetings", `${summary.mentorsWithMeetings} of ${summary.totalMentors}`],
      ["Active students", summary.totalStudents, "Students without a mentor", summary.unassignedStudents],
      ["Assigned students", summary.assignedStudents, "Student to mentor ratio", summary.studentsPerMentor === null ? "N/A" : `${summary.studentsPerMentor} : 1`],
    ],
    columnStyles: { 0: labelStyle, 2: labelStyle },
  });

  const counts = attention.counts;
  heading("Students who need attention");
  table({
    head: [["Reason", "Students"]],
    body: [
      [`Attendance below ${attention.rules.attendanceBelow}%`, counts.LOW_ATTENDANCE || 0],
      ["Active backlogs", counts.BACKLOGS || 0],
      [`SGPA down by ${attention.rules.sgpaDrop} or more`, counts.SGPA_DROP || 0],
      ["No mentor assigned", counts.NO_MENTOR || 0],
      [`No meeting in the last ${attention.rules.meetingWindowDays} days`, counts.NO_RECENT_MEETING || 0],
      ["Attendance not recorded", attention.missingAttendance],
      ["SGPA not recorded", attention.missingSgpa],
    ],
    columnStyles: { 1: { cellWidth: 80, halign: "right" } },
  });

  const priority = attention.students.filter((student) =>
    student.reasons.some((reason) => reason.code !== "NO_RECENT_MEETING"),
  );
  if (priority.length > 0) {
    heading(
      "Priority students",
      priority.length > MAX_STUDENT_ROWS
        ? `Highest priority ${MAX_STUDENT_ROWS} of ${priority.length}. The full list is on the admin dashboard.`
        : "",
    );
    table({
      head: [["Student", "Register no.", "Reasons", "Mentor"]],
      body: priority.slice(0, MAX_STUDENT_ROWS).map((student) => [
        student.fullName,
        student.registerNumber,
        student.reasons.map((reason) => reason.label).join(", "),
        student.mentor?.fullName || "Unassigned",
      ]),
    });
  }

  heading("Mentor activity and workload", "Mentors with the fewest meetings are listed first.");
  table({
    head: [["Mentor", "Students", "Capacity", "Meetings held", "Students met"]],
    body: [...mentors]
      .sort((a, b) => a.meetingsHeld - b.meetingsHeld || a.fullName.localeCompare(b.fullName))
      .map((mentor) => [
        mentor.fullName,
        mentor.students,
        mentor.capacity,
        mentor.meetingsHeld,
        mentor.studentsMet,
      ]),
    columnStyles: Object.fromEntries([1, 2, 3, 4].map((i) => [i, { halign: "right", cellWidth: 68 }])),
  });

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    await drawMentoringReportHeader(doc, TITLE);
    drawMentoringReportFooter(doc, generatedAt);
  }

  doc.save(`monthly-mentoring-report-${report.month}.pdf`);
};

export default generateMonthlyReport;
