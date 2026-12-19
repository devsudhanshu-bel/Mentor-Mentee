import test from "node:test";
import assert from "node:assert/strict";

import {
  buildAcademicSubjects,
  detectSemester,
  extractAttendanceGroups,
  extractMarksGroups,
  textContainsRegisterNumber,
} from "../src/modules/Mentee/portalSync/portalSync.parsers.js";

test("detectSemester reads digits, roman numerals and ordinals, preferring table context", () => {
  assert.equal(detectSemester("Semester : 5"), 5);
  assert.equal(detectSemester("SEM IV results"), 4);
  assert.equal(detectSemester("3rd Semester marks"), 3);
  assert.equal(detectSemester("Semester II ... Semester III"), 3);
  assert.equal(detectSemester("Semester 2", "Semester 6"), 2);
  assert.equal(detectSemester("no semester here"), null);
});

test("attendance tables are parsed and total rows skipped", () => {
  const groups = extractAttendanceGroups({
    title: "ESPro",
    text: "Attendance",
    tables: [
      {
        context: "Attendance details Semester 5",
        rows: [
          ["Sl", "Course Code", "Subject Name", "Classes Held", "Classes Attended", "%"],
          ["1", "bca531", "Java Programming", "40", "36", "90"],
          ["2", "BCA532", "Computer Networks", "38", "30", "79"],
          ["", "", "Total", "78", "66", "84"],
        ],
      },
      { context: "menu", rows: [["Home", "Logout"], ["a", "b"]] },
    ],
  });

  assert.equal(groups.length, 1);
  assert.equal(groups[0].detectedSemester, 5);
  assert.deepEqual(groups[0].rows, [
    { subjectName: "Java Programming", courseCode: "BCA531", classesHeld: 40, classesAttended: 36 },
    { subjectName: "Computer Networks", courseCode: "BCA532", classesHeld: 38, classesAttended: 30 },
  ]);
});

test("marks card and CIA tables are told apart", () => {
  const { marksCards, cia } = extractMarksGroups({
    title: "Knowledge Pro",
    text: "",
    tables: [
      {
        context: "Marks Card Semester III",
        rows: [
          ["Course Code", "Course Name", "Credits", "ESE", "Total", "Max", "Grade", "Grade Point"],
          ["BCA331", "Data Structures", "4", "40", "78", "100", "A", "9"],
          ["BCA332", "Operating Systems", "3", "35", "66", "100", "B+", "7"],
        ],
      },
      {
        context: "CIA Marks Semester III",
        rows: [
          ["Course Code", "Course Name", "CIA I", "CIA II", "CIA III"],
          ["BCA331", "Data Structures", "18", "20", "19"],
          ["BCA332", "Operating Systems", "15", "17", "16"],
          ["BCA399", "Club Activity", "10", "10", "10"],
        ],
      },
    ],
  });

  assert.equal(marksCards.length, 1);
  assert.equal(cia.length, 1);
  assert.equal(marksCards[0].detectedSemester, 3);
  assert.equal(marksCards[0].rows[0].grade, "A");
  assert.equal(marksCards[0].rows[0].ese, 40);
  assert.equal(cia[0].rows[0].cia1, 18);
  assert.equal(cia[0].rows[0].mse, 20);
  assert.equal(cia[0].rows[0].cia3, 19);
});

test("academic subjects come only from the marks card; extra CIA subjects are ignored", () => {
  const marksCard = [
    { courseCode: "BCA331", courseName: "Data Structures", credits: 4, ese: 40, maximumMarks: 100, totalMarksObtained: 78, grade: "A", gradePoint: 9 },
    { courseCode: "", courseName: "Operating Systems", credits: 3.4, ese: 35, maximumMarks: 100, totalMarksObtained: 66, grade: "B+", gradePoint: 7 },
  ];
  const ciaRows = [
    { courseCode: "BCA331", courseName: "Data Structures", cia1: 18, mse: 20, cia3: 19 },
    { courseCode: "BCA332", courseName: "operating   systems", cia1: 15, mse: 17, cia3: 16 },
    { courseCode: "BCA399", courseName: "Club Activity", cia1: 10, mse: 10, cia3: 10 },
  ];

  const subjects = buildAcademicSubjects(marksCard, ciaRows);

  assert.equal(subjects.length, 2);
  assert.deepEqual(
    subjects.map((s) => [s.courseCode, s.cia1, s.mse, s.cia3, s.credits]),
    [
      ["BCA331", 18, 20, 19, 4],
      ["KP-OPERATINGSYSTEMS", 15, 17, 16, 3],
    ],
  );
  assert.ok(subjects.every((s) => s.ciaMatched));
});

test("ESPro course-wise attendance cards are read (made-up data in ESPro's format)", () => {
  const text =
    "Back 0 M Test Student 6BTCS AIML B attendence Semester SEMESTER - II [Semester Completed] Semester " +
    "Course-wise Attendance SAMPLE COURSE ONE Total 40 Present 38 Absent 2 Percent 95% " +
    "Theory 40.00 of 40.00 (95%) 95% SAMPLE COURSE-LEVEL-I Total 20 Present 20 Absent 0 Percent 100% " +
    "SAMPLE LAB/PRACTICE II Total 30 Present 27 Absent 3 Percent 90% Theory 10.00 of 10.00 (100%) 100% " +
    "Practical 20.00 of 20.00 (85%) 85% C A M P U S";

  const groups = extractAttendanceGroups({ title: "ESPro", text, tables: [] });

  assert.equal(groups.length, 1);
  assert.equal(groups[0].detectedSemester, 2);
  assert.deepEqual(groups[0].rows, [
    { subjectName: "SAMPLE COURSE ONE", courseCode: "", classesHeld: 40, classesAttended: 38 },
    { subjectName: "SAMPLE COURSE-LEVEL-I", courseCode: "", classesHeld: 20, classesAttended: 20 },
    { subjectName: "SAMPLE LAB/PRACTICE II", courseCode: "", classesHeld: 30, classesAttended: 27 },
  ]);
});

test("ESPro Course Overview LIST view as a table (Attended / Scheduled) is read", () => {
  const groups = extractAttendanceGroups({
    title: "ESPro",
    text: "attendence Semester SEMESTER - IV [Semester Completed] Semester Calendar View Course Overview Daily Log",
    tables: [
      {
        context: "SEMESTER - IV [Semester Completed] Calendar View Course Overview Daily Log DOWNLOAD REPORT",
        rows: [
          ["Course", "Attended / Scheduled", "Absent (hrs)", "Co-curricular", "Percentage", "Action"],
          ["SAMPLE ENHANCEMENT COURSE-V OEC571 Practical With Co-curricular", "27 / 27", "0", "1", "100%", "VIEW DETAILS"],
          ["SAMPLE BACKEND FRAMEWORKS (NODE.JS AND EXPRESS.JS) CSE5A2 Theory", "57 / 59", "2", "0", "96.61%", "VIEW DETAILS"],
          ["SAMPLE CONSTITUTION IC521", "0 / 0", "0", "0", "0%", "VIEW DETAILS"],
        ],
      },
    ],
  });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].detectedSemester, 4);
  assert.deepEqual(groups[0].rows, [
    { subjectName: "SAMPLE ENHANCEMENT COURSE-V", courseCode: "OEC571", classesHeld: 27, classesAttended: 27 },
    { subjectName: "SAMPLE BACKEND FRAMEWORKS (NODE.JS AND EXPRESS.JS)", courseCode: "CSE5A2", classesHeld: 59, classesAttended: 57 },
    { subjectName: "SAMPLE CONSTITUTION", courseCode: "IC521", classesHeld: 0, classesAttended: 0 },
  ]);
});

test("ESPro Course Overview LIST view drawn without a table is read from the page text", () => {
  const text =
    "Back attendence Semester SEMESTER - II [Semester Completed] Semester Last synced: Sep 26 Overall Attendance 98% " +
    "Calendar View Course Overview Daily Log DOWNLOAD REPORT Course Attended / Scheduled Absent (hrs) Co-curricular Percentage Action " +
    "SAMPLE ENHANCEMENT COURSE-V OEC571 Practical With Co-curricular 27 / 27 0 1 100% VIEW DETAILS " +
    "SAMPLE CLOUD COMPUTING CSE531 Theory 66 / 68 2 0 97.06% VIEW DETAILS";
  const groups = extractAttendanceGroups({ title: "ESPro", text, tables: [] });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].detectedSemester, 2);
  assert.deepEqual(groups[0].rows, [
    { subjectName: "SAMPLE ENHANCEMENT COURSE-V", courseCode: "OEC571", classesHeld: 27, classesAttended: 27 },
    { subjectName: "SAMPLE CLOUD COMPUTING", courseCode: "CSE531", classesHeld: 68, classesAttended: 66 },
  ]);
});

test("ESPro list view: sub-rows (\u21b3 breakdowns, 'Extracurricular N/A') are not taken as courses", () => {
  const text =
    "SEMESTER - V [Semester Completed] Course Overview Course Attended / Scheduled Absent (hrs) Co-curricular Percentage Action " +
    "SAMPLE ENHANCEMENT COURSE-V OEC571 Practical 27 / 27 0 1 100% VIEW DETAILS " +
    "SAMPLE BACKEND FRAMEWORKS BTOE561T5P Theory 57 / 59 2 0 96.61% VIEW DETAILS " +
    "\u21b3 Practical 29 / 29 0 0 100% VIEW DETAILS " +
    "SAMPLE CLOUD COMPUTING CSE532P 66 / 68 2 0 97.06% VIEW DETAILS " +
    "Extracurricular N/A 18 / 18 0 0 100% VIEW DETAILS";
  const [group] = extractAttendanceGroups({ title: "ESPro", text, tables: [] });
  assert.deepEqual(group.rows.map((r) => r.courseCode), ["OEC571", "BTOE561T5P", "CSE532P"]);
  assert.equal(group.detectedSemester, 5);
});

test("ESPro list view with sub-rows, '-' values and no-code category line (real layout, made-up names)", () => {
  // Mirrors ESPro's Course Overview list: main rows with code + tags + VIEW DETAILS,
  // "\u21b3" sub-rows without a button and with "-", "-" percentage for 0 / 0.
  const text =
    "SEMESTER - V [Semester Completed] Calendar View Course Overview Daily Log DOWNLOAD REPORT " +
    "Course Attended / Scheduled Absent (hrs) Co-curricular Percentage Action " +
    "MOCK COURSE ONE OEC571 Practical With Co-curricular 27 / 27 0 1 100% VIEW DETAILS " +
    "MOCK COURSE TWO (WITH BRACKETS) BTOE561T5P Multiple Types With Co-curricular 57 / 59 2 0 96.61% VIEW DETAILS " +
    "\u21b3 Practical 29 / 29 0 - 100% \u21b3 Theory 28 / 30 2 - 93.33% " +
    "MOCK COURSE THREE CSE532P Multiple Types With Co-curricular 66 / 68 2 0 97.06% VIEW DETAILS " +
    "\u21b3 Theory 38 / 40 2 - 95% \u21b3 Practical 28 / 28 0 - 100% " +
    "MOCK COURSE FOUR IC521 N/A With Co-curricular 0 / 0 0 0 - VIEW DETAILS " +
    "MOCK COURSE FIVE CSE522 Theory With Co-curricular 30 / 30 0 2 100% VIEW DETAILS " +
    "Extracurricular N/A With Co-curricular 18 / 18 0 2 100% VIEW DETAILS";
  const [group] = extractAttendanceGroups({ title: "ESPro", text, tables: [] });
  assert.equal(group.detectedSemester, 5);
  assert.deepEqual(
    group.rows.map((r) => [r.courseCode, r.subjectName, r.classesAttended, r.classesHeld]),
    [
      ["OEC571", "MOCK COURSE ONE", 27, 27],
      ["BTOE561T5P", "MOCK COURSE TWO (WITH BRACKETS)", 57, 59],
      ["CSE532P", "MOCK COURSE THREE", 66, 68],
      ["IC521", "MOCK COURSE FOUR", 0, 0],
      ["CSE522", "MOCK COURSE FIVE", 30, 30],
    ],
  );
});

test("ESPro list view as a real table with sub-rows keeps only the main courses", () => {
  const groups = extractAttendanceGroups({
    title: "ESPro",
    text: "SEMESTER - V [Semester Completed]",
    tables: [{
      context: "SEMESTER - V [Semester Completed] Course Overview",
      rows: [
        ["Course", "Attended / Scheduled", "Absent (hrs)", "Co-curricular", "Percentage", "Action"],
        ["MOCK COURSE THREE CSE532P Multiple Types With Co-curricular", "66 / 68", "2", "0", "97.06%", "VIEW DETAILS"],
        ["\u21b3 Theory", "38 / 40", "2", "-", "95%", ""],
        ["\u21b3 Practical", "28 / 28", "0", "-", "100%", ""],
        ["MOCK COURSE FOUR IC521 N/A With Co-curricular", "0 / 0", "0", "0", "-", "VIEW DETAILS"],
        ["Extracurricular N/A With Co-curricular", "18 / 18", "0", "2", "100%", "VIEW DETAILS"],
      ],
    }],
  });
  assert.deepEqual(groups[0].rows.map((r) => r.courseCode), ["CSE532P", "IC521"]);
});

test("ESPro current-semester calendar view has no course cards", () => {
  const text =
    "attendence Semester SEMESTER - VI [On Roll] Semester Overall Attendance 95% Calendar View Course Overview Daily Log";
  assert.deepEqual(extractAttendanceGroups({ title: "ESPro", text, tables: [] }), []);
});

test("register number check ignores spaces and case", () => {
  assert.equal(textContainsRegisterNumber("Welcome 23 12 345 | BCA", "2312345"), true);
  assert.equal(textContainsRegisterNumber("Welcome 2312346", "2312345"), false);
  assert.equal(textContainsRegisterNumber("anything", ""), false);
});
