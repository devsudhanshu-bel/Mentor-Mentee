// Run with: node --test tests/marksCardPaste.test.js
// The layout is copied from real Knowledge Pro pages; the person is made up.
import assert from "node:assert/strict";
import test from "node:test";

import { calculateGpa, parseMarksCard } from "../src/utils/marksCardPaste.js";

const D = "\t-\t-\t-\t-\t-";
const SUBHEAD =
  "MAX MARKS\tMIN MARKS\tMARKS AWARDED\tMAX MARKS\tMARKS AWARDED\tMAX MARKS\tMIN MARKS\tMARKS AWARDED\tMAX MARKS\tMIN MARKS\tMARKS AWARDED";

const page = ({ month, rows, foot }) => `Logo not availableWelcome :  1234567    Sign out
Home
Attendance
Downloads >> My Marks Card >>
\t
\tSTATEMENT OF MARKS
Degree\tBachelor of Technology\tDate\t10/12/2024
Semester\tI\tMonth & Year of Examination\t${month}
Name Of Candidate\tTEST STUDENT\tRegistration Number\t1234567
Father's Name\tMr. TEST FATHER\tMedium of Instruction\tEnglish
Mother's Name\tMs. TEST MOTHER\tAPAAR ID\t000000000000
SI NO
SUBJECT
STATUS
${SUBHEAD}
${rows}
${foot}
1)CIA-Continuous Internal Assessment. 4)Details of Grade: 80-Above (O, 4.0)
Copyright © 2015 - christuniversity.in`;

const REGULAR = page({
  month: "NOVEMBER 2024",
  rows: `Core Courses
1\tPHYSICS\tTheory\t30\t-\t11\t5\t3\t30\t12\t*5\t100\t40\t*44\t4\tF\t
Practical\t35\t14\t25${D}
2\tBASIC ELECTRICAL ENGINEERING\tTheory\t30\t-\t12\t5\t3\t30\t12\t*07\t100\t40\t*49\t4\tF\tMarks changed and updated
Practical\t35\t14\t27${D}
3\tBASICS OF CIVIL ENGINEERING AND ENGINEERING MECHANICS\tTheory\t30\t-\t14\t5\t3\t30\t12\t*09\t100\t40\t*53\t4\tF\tNo change in marks
Practical\t35\t14\t27${D}
4\tMATHEMATICS - I\tTheory\t45\t-\t18\t5\t3\t50\t20\t*14\t100\t40\t*35\t3\tF\tNo change in marks
5\tENGINEERING GRAPHICS\tTheory\t45\t-\t18\t5\t3\t50\t20\t21\t100\t40\t42\t3\tP\t
6\tBIOLOGY FOR ENGINEERS\tTheory\t20\t-\t11\t5\t3\t25\t10\t10\t50\t20\t24\t2\tC\t
Skill Enhancement Courses
7\tHOLISTIC EDUCATION\t\t-\t-\t-${D}\t-\t-\t-\t1\tB\t
Generic Elective Courses
8\tABILITY ENHANCEMENT COURSE-I\tPractical\t50\t20\t41${D}\t50\t20\t41\t1\tO\t`,
  foot: "Total Marks (In Words) : Two Hundred and Eighty Eight\t600\t-\t288\t\nResult : Failed\tTotal Credits Awarded : 7\tGrade Points Average : 0.69",
});

const SUPPLEMENTARY = page({
  month: "JANUARY 2025",
  rows: `Core Courses
1\tPHYSICS\tTheory\t30\t-\t11\t5\t3\t30\t12\t*08\t100\t40\t*47\t4\tF\t
Practical\t35\t14\t25${D}
2\tBASIC ELECTRICAL ENGINEERING\tTheory\t30\t-\t12\t5\t3\t30\t12\t13\t100\t40\t55\t4\tB+\t
Practical\t35\t14\t27${D}
3\tBASICS OF CIVIL ENGINEERING AND ENGINEERING MECHANICS\tTheory\t30\t-\t14\t5\t3\t30\t12\t16\t100\t40\t60\t4\tA\t
Practical\t35\t14\t27${D}
4\tMATHEMATICS - I\tTheory\t45\t-\t18\t5\t3\t50\t20\t20\t100\t40\t41\t3\tP\t`,
  foot: "Total Marks (In Words): Two Hundred and Three\t400\t-\t203\t\nSemester Result: Pending\nResult :Fail\nTotal Credits Awarded : 11\tGrade Points Average : 1.92",
});

const LAST = page({
  month: "OCTOBER 2025",
  rows: `Core Courses
1\tPHYSICS\tTheory\t30\t-\t11\t5\t3\t30\t12\t12\t100\t40\t51\t4\tB\t
Practical\t35\t14\t25${D}`,
  foot: "Total Marks (In Words): Fifty One\t100\t-\t51\t\nSemester Result: Completed\nResult :Pass\nTotal Credits Awarded : 4\tGrade Points Average : 2.4",
});

test("reads a regular card with failed subjects", () => {
  const { card } = parseMarksCard(REGULAR);
  assert.equal(card.semester, 1);
  assert.equal(card.examMonth, "2024-11");
  assert.equal(card.examType, "REGULAR");
  assert.equal(card.registerNumber, "1234567");
  assert.equal(card.subjects.length, 8);
  assert.deepEqual([card.maximumMarks, card.totalMarks, card.creditsAwarded, card.gpa], [600, 288, 7, 0.69]);
  assert.deepEqual(card.problems, []);

  const [physics, electrical] = card.subjects;
  assert.equal(physics.category, "Core Courses");
  assert.deepEqual(physics.components.map((c) => [c.type, c.ciaMarks, c.attendanceMarks, c.eseMarks]), [
    ["THEORY", 11, 3, 5],
    ["PRACTICAL", 25, null, null],
  ]);
  assert.deepEqual([physics.totalMarks, physics.minimumMarks, physics.credits, physics.grade], [44, 40, 4, "F"]);
  assert.equal(electrical.remark, "Marks changed and updated");

  const holistic = card.subjects[6];
  assert.deepEqual([holistic.category, holistic.components, holistic.totalMarks, holistic.credits, holistic.grade], [
    "Skill Enhancement Courses", [], null, 1, "B",
  ]);
});

test("reads supplementary cards", () => {
  const first = parseMarksCard(SUPPLEMENTARY).card;
  assert.deepEqual([first.examType, first.examMonth, first.subjects.length, first.gpa], ["SUPPLEMENTARY", "2025-01", 4, 1.92]);
  assert.deepEqual(first.subjects.map((s) => s.grade), ["F", "B+", "A", "P"]);
  assert.deepEqual(first.problems, []);

  const last = parseMarksCard(LAST).card;
  assert.deepEqual([last.examMonth, last.subjects.length, last.subjects[0].grade], ["2025-10", 1, "B"]);
  assert.deepEqual(last.problems, []);
});

test("works out the semester GPA after supplementary results", () => {
  const subjects = parseMarksCard(REGULAR).card.subjects;
  for (const text of [SUPPLEMENTARY, LAST]) {
    for (const result of parseMarksCard(text).card.subjects) {
      const subject = subjects.find((s) => s.name === result.name);
      if (result.grade !== "F") subject.grade = result.grade;
    }
  }
  assert.equal(calculateGpa(subjects), 2.44);
  const extra = { credits: 4, grade: "O", category: "Additional Credit Courses" };
  assert.equal(calculateGpa([...subjects, extra]), 2.44);
});

test("reports marks that do not add up", () => {
  const { card } = parseMarksCard(REGULAR.replace("\t42\t3\tP", "\t45\t3\tP"));
  assert.ok(card.problems.some((p) => p.subject === "ENGINEERING GRAPHICS"));
  assert.ok(card.problems.some((p) => p.subject === null));
});

test("refuses the wrong page, several cards and a half-copied table", () => {
  assert.match(parseMarksCard("").error, /not a marks card/);
  assert.match(parseMarksCard("Course\tAttended / Scheduled\nPHYSICS\nPHY101\n27 / 27").error, /not a marks card/);
  assert.match(parseMarksCard(SUPPLEMENTARY + LAST).error, /one card at a time/);
  assert.match(parseMarksCard(REGULAR.replace("\t42\t3\tP\t", "")).error, /could not be read/);
  assert.match(parseMarksCard(REGULAR.slice(0, REGULAR.indexOf("Core Courses"))).error, /not found/);
});

test("returns no personal details", () => {
  assert.doesNotMatch(JSON.stringify(parseMarksCard(REGULAR)), /TEST (STUDENT|FATHER|MOTHER)|000000000000/);
});
