// Run with: node --test tests/attendancePaste.test.js
// The layout is copied from the real attendance page; the person is made up.
import assert from "node:assert/strict";
import test from "node:test";

import { parseAttendancePage } from "../src/utils/attendancePaste.js";

const course = (name, code, type, hours, absent, co, percent) =>
  [name, code, type, "With Co-curricular", hours, "", absent, "", co, "", percent, ""].filter((v) => v !== null).join("\n");

const PAGE = `CHRIST University Logo - Go to homepage
0
Test Student

6BTCS AIML B
attendence
9
Semester
Last synced:
Sep 26, 2026, 06:53 PM
With Co-curricular
Overall Attendance

90.44%
369 / 408 hrs

Present

369
hrs

Absent

39
hrs

Course\tAttended / Scheduled\tAbsent (hrs)\tCo-curricular\tPercentage\tAction
${course("ABILITY ENHANCEMENT COURSE-V", "OEC571", "Practical", "27 / 27", "0", "3", "100%")}
${course("ADVANCED JAVASCRIPT BACKEND FRAMEWORKS (NODE.JS AND EXPRESS.JS)", "BTOE561T5P", "Multiple Types", "55 / 59", "4", "0", "93.22%")}
↳ Practical\t29 / 29\t0\t-\t100%\t
↳ Theory\t26 / 30\t4\t-\t86.67%\t
${course("CLOUD COMPUTING", "CSE532P", "Multiple Types", "63 / 68", "5", "0", "92.65%")}
↳ Theory\t35 / 40\t5\t-\t87.5%\t
↳ Practical\t28 / 28\t0\t-\t100%\t
${course("CRYPTOGRAPHY NETWORK SECURITY", "CSE535", "Theory", "40 / 46", "6", "5", "86.96%")}
${course("CYBER FORENSICS AND MALWARE DETECTION", "CSHO533CSP", "N/A", "0 / 0", "0", "0", "-")}
${course("DESIGN AND ANALYSIS OF ALGORITHMS", "CSE533", "Theory", "46 / 50", "4", "9", "92%")}
${course("DIGITAL VIDEO TECHNOLOGIES", "ADS541E08", "Theory", "34 / 43", "9", "3", "79.07%")}
${course("INDIAN CONSTITUTION", "IC521 ", "N/A", "0 / 0", "0", "0", "-")}
${course("INTERNSHIP - I", "CSE581", "N/A", "0 / 0", "0", "0", "-")}
${course("MACHINE LEARNING", "CSEAM531P", "Multiple Types", "63 / 67", "4", "0", "94.03%")}
↳ Theory\t40 / 42\t2\t-\t95.24%\t
↳ Practical\t23 / 25\t2\t-\t92%\t
${course("SOFTWARE ENGINEERING AND PROJECT MANAGEMENT", "CSE522", "Theory", "26 / 30", "4", "4", "86.67%")}
${course("Extracurricular", null, "N/A", "15 / 18", "3", "1", "83.33%")}`;

test("reads every subject with its course code and hours", () => {
  const { subjects, problems } = parseAttendancePage(PAGE);
  assert.deepEqual(problems, []);
  assert.deepEqual(subjects.map((s) => [s.courseCode, s.attended, s.held]), [
    ["OEC571", 27, 27], ["BTOE561T5P", 55, 59], ["CSE532P", 63, 68], ["CSE535", 40, 46],
    ["CSHO533CSP", 0, 0], ["CSE533", 46, 50], ["ADS541E08", 34, 43], ["IC521", 0, 0],
    ["CSE581", 0, 0], ["CSEAM531P", 63, 67], ["CSE522", 26, 30], ["", 15, 18],
  ]);
  assert.equal(subjects[1].name, "ADVANCED JAVASCRIPT BACKEND FRAMEWORKS (NODE.JS AND EXPRESS.JS)");
  assert.deepEqual(subjects[2].parts, [
    { type: "THEORY", attended: 35, held: 40 },
    { type: "PRACTICAL", attended: 28, held: 28 },
  ]);
});

test("counts Extracurricular hours, so the total matches the official page", () => {
  const { subjects } = parseAttendancePage(PAGE);
  const sum = (key) => subjects.reduce((total, subject) => total + subject[key], 0);
  assert.equal(subjects.at(-1).name, "Extracurricular");
  assert.equal(((sum("attended") / sum("held")) * 100).toFixed(2), "90.44");
});

test("reads Windows line endings and View details buttons", () => {
  const { subjects, problems } = parseAttendancePage(PAGE.replace("93.22%\n", "93.22%\n\nVIEW DETAILS\n").replace(/\n/g, "\r\n"));
  assert.equal(subjects.length, 12);
  assert.equal(subjects[2].name, "CLOUD COMPUTING");
  assert.deepEqual(problems, []);
});

test("notices a subject missing from the copy", () => {
  const start = PAGE.indexOf("CRYPTOGRAPHY");
  const { subjects, problems } = parseAttendancePage(PAGE.slice(0, start) + PAGE.slice(PAGE.indexOf("CYBER")));
  assert.equal(subjects.length, 11);
  assert.match(problems[0].message, /add up to 329 \/ 362, but the page says 369 \/ 408/);
});

test("flags a missing course code and changed hours", () => {
  const { problems } = parseAttendancePage(PAGE.replace("CSE535\n", "").replace("46 / 50", "45 / 50"));
  assert.ok(problems.some((p) => p.subject === "CRYPTOGRAPHY NETWORK SECURITY" && /code is missing/.test(p.message)));
  assert.ok(problems.some((p) => p.subject === "DESIGN AND ANALYSIS OF ALGORITHMS" && /does not match 92%/.test(p.message)));
});

test("refuses other pages and returns no personal details", () => {
  assert.match(parseAttendancePage("STATEMENT OF MARKS").error, /not the attendance page/);
  assert.match(parseAttendancePage(PAGE + PAGE).error, /one semester at a time/);
  assert.doesNotMatch(JSON.stringify(parseAttendancePage(PAGE)), /Test Student|6BTCS/);
});
