import { CIA_KEYS, componentsOf, courseCodeOf, summarise } from "../utils/marksCard";
import { drawMentoringReportFooter, drawMentoringReportHeader, REPORT_COLORS } from "../utils/mentoringReportPdfTemplate";

const cell = (value) => (value === null || value === undefined || value === "" ? "-" : String(value));

/** One line per Theory / Practical part; the subject's own values span them. */
const rowsOf = (subject, index) => {
  const parts = componentsOf(subject);
  const whole = (content) => ({ content: cell(content), rowSpan: parts.length });
  return parts.map((part, line) => {
    const marks = [{ THEORY: "Theory", PRACTICAL: "Practical" }[part.componentType], ...CIA_KEYS.map((key) => part[key]), part.ciaMarks, part.attendanceMarks, part.eseMarks].map(cell);
    if (line) return marks;
    return [whole(index + 1), whole([subject.courseName, courseCodeOf(subject)].filter(Boolean).join("\n")), ...marks, ...["totalMarksObtained", "maximumMarks", "credits", "grade"].map((key) => whole(subject[key]))];
  });
};

/** Saves one semester's marks as a PDF. */
export const downloadMarksCard = async ({ student, semester, subjects, sgpa, cgpa }) => {
  if (!subjects.length) throw new Error(`Semester ${semester} has no marks to download.`);

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const header = REPORT_COLORS.navy;
  const { total, maximum, credits } = summarise(subjects);

  autoTable(pdf, {
    startY: 46,
    margin: { top: 46, left: 14, right: 14, bottom: 18 },
    theme: "plain",
    styles: { font: "times", fontSize: 10, cellPadding: 1.2 },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 32 }, 2: { fontStyle: "bold", cellWidth: 28 } },
    body: [
      ["Student name", cell(student.fullName), "Register no.", cell(student.registerNumber)],
      ["Programme", cell(student.programme), "Semester", String(semester)],
    ],
  });
  autoTable(pdf, {
    startY: pdf.lastAutoTable.finalY + 6,
    margin: { top: 46, left: 14, right: 14, bottom: 18 },
    styles: { font: "times", fontSize: 8.5, halign: "center", valign: "middle" },
    headStyles: { fillColor: header },
    footStyles: { fillColor: [240, 243, 248], textColor: header },
    columnStyles: { 1: { halign: "left", cellWidth: 48 } },
    head: [["No", "Course", "Type", "CIA 1", "CIA 2", "CIA 3", "CIA", "Att", "ESE", "Total", "Max", "Credits", "Grade"]],
    body: subjects.flatMap(rowsOf),
    foot: [["", "Total", "", "", "", "", "", "", "", total, maximum, credits, ""]],
    showFoot: "lastPage",
  });

  pdf.setFont("times", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(...header);
  pdf.text(`SGPA ${sgpa ? Number(sgpa).toFixed(2) : "-"} of 4     CGPA ${cgpa ? cgpa.toFixed(2) : "-"} of 4`, 14, pdf.lastAutoTable.finalY + 10);

  const generatedAt = new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  for (let page = 1; page <= pdf.getNumberOfPages(); page += 1) {
    pdf.setPage(page);
    await drawMentoringReportHeader(pdf, "Academic Marks Card");
    drawMentoringReportFooter(pdf, generatedAt);
  }
  pdf.save(`Semester_${semester}_Marks_Card.pdf`);
};
