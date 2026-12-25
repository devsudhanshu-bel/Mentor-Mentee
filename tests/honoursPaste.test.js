// Run with: node --test tests/honoursPaste.test.js
// The layout is copied from the real Knowledge Pro page; the person is made up.
import assert from "node:assert/strict";
import test from "node:test";

import { parseHonoursPage } from "../src/utils/honoursPaste.js";

const PAGE = `Logo not availableWelcome :  1234567    Sign out
Home
Attendance
Downloads
\t
HONOURS IN CYBER SECURITY

\t\t
Candidate Name\tTEST STUDENT\tRegister No\t1234567
SI NO\tCOURSE\tSEM\tCIA\t\t\tATT\t\tESE\t\t\tTOTAL\t\t\tCREDITS\tGRADE\tSTATUS
\t\t\tMAX MARKS\tMIN MARKS\tMARKS AWARDED\tMAX MARKS\tMARKS AWARDED\tMAX MARKS\tMIN MARKS\tMARKS AWARDED\tMAX MARKS\tMIN MARKS\tMARKS AWARDED
1\tMOBILE AND NETWORK BASED ETHICAL HACKING\t4\t50\t0\t32\t5\t3\t50\t20\t27\t100\t40\t62\t4\tA\tPass
2\tETHICAL HACKING\t3\t50\t0\t29\t5\t0\t50\t20\t32\t100\t40\t61\t4\tA\tPass
Total Credit Earned : 8.0
\t\t
Copyright © 2015 - christuniversity.in`;

test("reads each subject with its semester", () => {
  const { registerNumber, subjects, problems } = parseHonoursPage(PAGE);
  assert.equal(registerNumber, "1234567");
  assert.deepEqual(problems, []);
  assert.deepEqual(subjects.map((s) => [s.semester, s.name, s.category, s.totalMarks, s.credits, s.grade]), [
    [4, "MOBILE AND NETWORK BASED ETHICAL HACKING", "Honours in Cyber Security", 62, 4, "A"],
    [3, "ETHICAL HACKING", "Honours in Cyber Security", 61, 4, "A"],
  ]);
  const [{ ciaMarks, attendanceMarks, eseMarks, ciaMinimum }] = subjects[1].components;
  assert.deepEqual([ciaMarks, attendanceMarks, eseMarks, ciaMinimum], [29, 0, 32, 0]);
});

test("reads minors pages, and pages with both", () => {
  assert.equal(parseHonoursPage(PAGE.replace("HONOURS IN CYBER SECURITY", "MINOR IN DATA SCIENCE")).subjects[0].category, "Minor in Data Science");
  const second = PAGE.slice(PAGE.indexOf("HONOURS")).replace("HONOURS IN CYBER SECURITY", "MINORS IN CLOUD COMPUTING");
  const both = parseHonoursPage(`${PAGE}\n${second}`);
  assert.deepEqual(both.subjects.map((s) => s.category.split(" ")[0]), ["Honours", "Honours", "Minors", "Minors"]);
  assert.deepEqual(both.problems, []);
});

test("notices a missing row and refuses other pages", () => {
  const short = PAGE.replace(/2\tETHICAL HACKING.*\n/, "");
  assert.match(parseHonoursPage(short).problems[0], /add up to 4 credits, but the page says 8/);
  assert.match(parseHonoursPage(PAGE.replace("\t62\t4\tA\tPass", "")).error, /could not be read/);
  assert.match(parseHonoursPage("STATEMENT OF MARKS").error, /This is a marks card/);
  assert.match(parseHonoursPage("").error, /not the honours/);
  assert.doesNotMatch(JSON.stringify(parseHonoursPage(PAGE)), /TEST STUDENT/);
});
