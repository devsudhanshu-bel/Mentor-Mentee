import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  drawMentoringReportFooter,
  drawMentoringReportHeader,
  REPORT_COLORS,
} from "./mentoringReportPdfTemplate";

const formatClassSection = (student) => {
  const semester = String(student.semester ?? "").trim();
  const section = String(student.section ?? "").trim();
  const classLabel = semester
    ? /^semester\b/i.test(semester)
      ? semester
      : `Semester ${semester}`
    : "";
  const sectionLabel = section
    ? /^section\b/i.test(section)
      ? section
      : `Section ${section}`
    : "";

  return [classLabel, sectionLabel].filter(Boolean).join(" / ") || "N/A";
};

const getSemesterLabel = (student) => {
  const semester = String(student.semester ?? "").trim();
  if (!semester) return "Semester not specified";
  return /^semester\b/i.test(semester) ? semester : `Semester ${semester}`;
};

export const generateProjectRosterReport = async (
  students,
  projectAssignment,
  mentorName = "All Mentors"
) => {
  const assigned = projectAssignment === "ASSIGNED";
  const selectedStudents = students.filter((student) => {
    const hasProjects = Array.isArray(student.projects) && student.projects.length > 0;
    return assigned ? hasProjects : !hasProjects;
  });

  if (selectedStudents.length === 0) {
    throw new Error(
      assigned
        ? "No students with assigned projects match the current filters."
        : "No students without projects match the current filters."
    );
  }

  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const { navy, rowFill, border, pageMargin } = REPORT_COLORS;
  const generatedAt = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  await drawMentoringReportHeader(pdf, "Project Assignment Report");

  pdf.setTextColor(...navy);
  pdf.setFont("times", "bold");
  pdf.setFontSize(12);
  pdf.text(
    assigned ? "Students with Assigned Projects" : "Students without Projects",
    pageMargin,
    47
  );
  pdf.setFont("times", "normal");
  pdf.setFontSize(9);
  pdf.text(`Mentor: ${mentorName}`, pageMargin, 55);
  pdf.setFont("times", "normal");
  pdf.setFontSize(9);
  pdf.text(`${selectedStudents.length} students`, pageWidth - pageMargin, 55, { align: "right" });

  const semesterGroups = new Map();
  selectedStudents.forEach((student) => {
    const semesterLabel = getSemesterLabel(student);
    if (!semesterGroups.has(semesterLabel)) semesterGroups.set(semesterLabel, []);
    semesterGroups.get(semesterLabel).push(student);
  });

  const sortedGroups = [...semesterGroups.entries()].sort(([left], [right]) => {
    if (left === "Semester not specified") return 1;
    if (right === "Semester not specified") return -1;
    const leftNumber = Number(left.match(/\d+/)?.[0]);
    const rightNumber = Number(right.match(/\d+/)?.[0]);
    if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
      return leftNumber - rightNumber;
    }
    return left.localeCompare(right, undefined, { numeric: true });
  });

  let cursorY = 62;
  sortedGroups.forEach(([semesterLabel, semesterStudents]) => {
    // Keep each semester label with at least the table heading and one row.
    if (cursorY + 22 > pageHeight - 17) {
      pdf.addPage();
      cursorY = 52;
    }

    pdf.setTextColor(...navy);
    pdf.setFont("times", "bold");
    pdf.setFontSize(11);
    pdf.text(semesterLabel, pageMargin, cursorY);

    const rows = semesterStudents.map((student) => {
      const projectNames = Array.isArray(student.projects)
        ? student.projects
            .map((project) => String(project.title ?? "").trim())
            .filter(Boolean)
            .join("\n")
        : "";

      return [
        student.fullName || "N/A",
        formatClassSection(student),
        student.registerNumber || "N/A",
        student.email || "N/A",
        projectNames || "N/A",
      ];
    });

    autoTable(pdf, {
      startY: cursorY + 4,
      head: [["Student Name", "Class / Section", "Register Number", "Email", "Project"]],
      body: rows,
      theme: "grid",
      margin: { top: 48, left: pageMargin, right: pageMargin, bottom: 17 },
      showHead: "everyPage",
      styles: {
        font: "times",
        fontSize: 9,
        cellPadding: 2.5,
        overflow: "linebreak",
        textColor: [30, 41, 59],
        lineColor: border,
        lineWidth: 0.2,
        valign: "middle",
      },
      headStyles: {
        fillColor: navy,
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      alternateRowStyles: { fillColor: rowFill },
      columnStyles: {
        0: { cellWidth: 48 },
        1: { cellWidth: 42 },
        2: { cellWidth: 37 },
        3: { cellWidth: "auto" },
        4: { cellWidth: 72 },
      },
    });

    cursorY = pdf.lastAutoTable.finalY + 8;
  });

  for (
    let pageNumber = 1;
    pageNumber <= pdf.getNumberOfPages();
    pageNumber += 1
  ) {
    pdf.setPage(pageNumber);
    await drawMentoringReportHeader(pdf, "Project Assignment Report");
    drawMentoringReportFooter(pdf, generatedAt);
  }

  const suffix = assigned ? "Assigned" : "Unassigned";
  pdf.save(
    `Project_Students_${suffix}_${new Date().toISOString().slice(0, 10)}.pdf`
  );
};
