// Run with: node --test tests/marksDraft.test.js
import assert from "node:assert/strict";
import test from "node:test";

import { readPage, toRequest } from "../src/utils/marksDraft.js";

const HEAD = "MAX MARKS\tMIN MARKS\tMARKS AWARDED\tMAX MARKS\tMARKS AWARDED\tMAX MARKS\tMIN MARKS\tMARKS AWARDED\tMAX MARKS\tMIN MARKS\tMARKS AWARDED";
const HONOURS = `HONOURS IN CYBER SECURITY
Candidate Name\tTEST STUDENT\tRegister No\t1234567
\t\t\t${HEAD}
1\tMOBILE AND NETWORK BASED ETHICAL HACKING\t4\t50\t0\t32\t5\t3\t50\t20\t27\t100\t40\t62\t4\tA\tPass
2\tETHICAL HACKING\t3\t50\t0\t29\t5\t0\t50\t20\t32\t100\t40\t61\t4\tA\tPass
Total Credit Earned : 8.0`;

const open = (semesterNumber) => readPage("honours", "HONOURS", HONOURS, { semesterNumber, subjects: [] });

test("honours: only the open semester's subjects are added", () => {
  for (const [semester, name, total] of [[3, "ETHICAL HACKING", 61], [4, "MOBILE AND NETWORK BASED ETHICAL HACKING", 62]]) {
    const { section } = open(semester);
    assert.deepEqual(section.rows.map((row) => [row.name, row.semester]), [[name, semester]]);
    assert.deepEqual(section.notes, []);
    const { subjects, registerNumber } = toRequest(section, [section]);
    assert.equal(registerNumber, "1234567");
    assert.deepEqual(subjects.map((subject) => [subject.semester, subject.totalMarks, subject.category]), [[semester, total, "Honours in Cyber Security"]]);
  }
});

test("honours: says where to paste it when this semester has none", () => {
  assert.equal(open(5).error, "This page has no subject for Semester 5. It has subjects for Semester 3 and 4, so paste it there.");
});
