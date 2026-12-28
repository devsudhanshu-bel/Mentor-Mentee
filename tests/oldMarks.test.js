// GPAs based on marks from the old form are shown to nobody until the student updates them.
// The table is replaced in memory; no database is used.
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";

const { default: db } = await import("../src/config/prisma.hod.js");
const { hideOldGpa, hideOldSgpa } = await import("../src/utils/oldMarks.js");

test("mentors and admins get no GPA based on old marks", async () => {
  let asked;
  db.academic_semesters.findMany = async ({ where }) => {
    asked = where.studentId.in;
    return [
      { studentId: "old", semesterNumber: 1, students: { semester: "4" } },
      { studentId: "old", semesterNumber: 3, students: { semester: "4" } },
      { studentId: "current", semesterNumber: 4, students: { semester: "Semester IV" } }, // no marks card yet
    ];
  };
  const make = (id) => ({ id, currentCGPA: 9.8, academicStanding: "Needs Improvement", overallAttendance: 90 });
  const [old, current, updated] = await hideOldGpa([make("old"), make("current"), make("updated")]);

  assert.deepEqual(asked, ["old", "current", "updated"]);
  assert.deepEqual(old, { id: "old", currentCGPA: null, academicStanding: null, overallAttendance: 90, oldSemesters: [1, 3] });
  assert.deepEqual([current.currentCGPA, current.oldSemesters], [9.8, []]);
  assert.deepEqual([updated.currentCGPA, updated.oldSemesters], [9.8, []]);

  const semester = (semesterNumber) => ({ semesterNumber, sgpa: 9.6, subjects: [{ courseName: "Physics", grade: "O", gradePoint: 10 }] });
  assert.deepEqual(hideOldSgpa(old, semester(1)), {
    semesterNumber: 1, sgpa: null, needsUpdate: true, subjects: [{ courseName: "Physics", grade: "O", gradePoint: null }],
  });
  assert.deepEqual(hideOldSgpa(old, semester(2)), semester(2)); // already updated
  assert.equal(hideOldSgpa(old, null), null);
});
