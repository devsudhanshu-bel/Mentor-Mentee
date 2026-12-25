import { drawMentoringReportFooter, drawMentoringReportHeader, REPORT_COLORS } from "../utils/mentoringReportPdfTemplate";

const cell = (value) => (value === null || value === undefined || value === "" ? "-" : String(value));
const sum = (subjects, key) => subjects.reduce((total, subject) => total + (Number(subject[key]) || 0), 0);

/** Saves one semester's marks as a PDF. */
export const downloadMarksCard = async ({ student, semester, subjects, sgpa, cgpa }) => {
  if (!subjects.length) throw new Error(`Semester ${semester} has no marks to download.`);

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const header = REPORT_COLORS.navy;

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
    columnStyles: { 1: { halign: "left" }, 2: { halign: "left", cellWidth: 48 } },
    head: [["No", "Code", "Course", "Credits", "CIA 1", "MSE", "CIA 3", "ESE", "Total", "Max", "Grade"]],
    body: subjects.map((subject, index) => [index + 1, ...["courseCode", "courseName", "credits", "cia1", "mse", "cia3", "ese", "totalMarksObtained", "maximumMarks", "grade"].map((key) => cell(subject[key]))]),
    foot: [["", "", "Total", sum(subjects, "credits"), "", "", "", "", sum(subjects, "totalMarksObtained"), sum(subjects, "maximumMarks"), ""]],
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
