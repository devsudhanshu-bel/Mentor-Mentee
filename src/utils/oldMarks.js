// Marks typed in the form used before December 2026 can hold wrong grade points.
// Until the student updates such a semester, nobody is shown a GPA based on it.
import prisma from "../config/prisma.hod.js";
import { getCurrentSemesterNumber } from "./academicValidation.js";

/** Adds oldSemesters to each student; when there are any, the CGPA and standing are left out. */
export const hideOldGpa = async (students) => {
  const rows = await prisma.academic_semesters.findMany({
    where: {
      studentId: { in: students.map((student) => student.id) },
      subjects: {
        some: {
          grade: { notIn: [""] },
          attempts: { none: {} },
          OR: [{ courseCategory: null }, { NOT: { courseCategory: { contains: "additional credit", mode: "insensitive" } } }],
        },
      },
    },
    select: { studentId: true, semesterNumber: true, students: { select: { semester: true } } },
    orderBy: { semesterNumber: "asc" },
  });
  // The current semester has no marks card yet, so it never counts.
  const old = Map.groupBy(rows.filter((row) => row.semesterNumber < getCurrentSemesterNumber(row.students.semester)), (row) => row.studentId);

  for (const student of students) {
    student.oldSemesters = (old.get(student.id) ?? []).map((row) => row.semesterNumber);
    if (!student.oldSemesters.length) continue;
    for (const field of ["currentCGPA", "academicStanding"]) if (field in student) student[field] = null;
  }
  return students;
};

/** The same semester without its GPA when it still has old marks. */
export const hideOldSgpa = (student, semester) =>
  !semester || !student.oldSemesters.includes(semester.semesterNumber) ? semester : {
    ...semester,
    sgpa: null,
    needsUpdate: true,
    ...(semester.subjects ? { subjects: semester.subjects.map((subject) => ({ ...subject, gradePoint: null })) } : {}),
  };
