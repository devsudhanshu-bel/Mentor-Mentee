// Run with: node --test tests/ciaPaste.test.js
import assert from "node:assert/strict";
import test from "node:test";

import { parseCiaPage } from "../src/utils/ciaPaste.js";

const wrap = (body) => `Logo not availableWelcome :  1234567    Sign out
Home
Attendance
\tCIA-MID Sem Result\t
\t\t
Sl.No
Subject Name\t
${body}
\t\t
 \t
Copyright © 2015 - christuniversity.in`;

const head = (term, tail = "") =>
  [1, 2, 3].map((n) => `${term}-CIA${n}-UG-PG${tail}\nTheory Marks\tPractical Marks`).join("\n");

// Copied text of an older semester: one mark per line and no maximum.
const OLD = wrap(`${head("202411")}
1
ENGINEERING GRAPHICS\t
12/null\t
13/null\t
11/null\t
2
MATHEMATICS - I\t
10/null\t
6/null\t
20/null\t
3
BASIC ELECTRICAL ENGINEERING\t
09/null\t
10/null\t
17/null\t`);

// One line per table row, as in a newer semester.
const NEW = wrap(`${head("202610", "-BLR")}
1\tCLOUD COMPUTING\t13/20\t\t32/50\t\t19/20\t
2\tMACHINE LEARNING\t17/20\t9/10\t34/50\t\t20/20\t8/10`);

const marks = (component) => ["cia1", "cia2", "cia3"].map((key) => component[key] && [component[key].marks, component[key].maximum]);

test("reads an older semester without maximum marks", () => {
  const { subjects, problems } = parseCiaPage(OLD);
  assert.deepEqual(subjects.map((s) => s.name), ["ENGINEERING GRAPHICS", "MATHEMATICS - I", "BASIC ELECTRICAL ENGINEERING"]);
  assert.deepEqual(marks(subjects[0].theory), [[12, null], [13, null], [11, null]]);
  assert.deepEqual(marks(subjects[2].theory), [[9, null], [10, null], [17, null]]);
  assert.deepEqual(marks(subjects[0].practical), [null, null, null]);
  assert.deepEqual(problems, []);
});

test("reads a newer semester with maximum and practical marks", () => {
  const { subjects, problems } = parseCiaPage(NEW);
  assert.deepEqual(marks(subjects[0].theory), [[13, 20], [32, 50], [19, 20]]);
  assert.deepEqual(marks(subjects[1].practical), [[9, 10], null, [8, 10]]);
  assert.deepEqual(problems, []);
});

test("works while only CIA 1 has been published", () => {
  const { subjects } = parseCiaPage(wrap("202610-CIA1-UG-PG\nTheory Marks\tPractical Marks\n1\nCLOUD COMPUTING\t\n13/20\t"));
  assert.deepEqual(marks(subjects[0].theory), [[13, 20], undefined, undefined]);
});

test("reads CIA 1 when CIA 2 and 3 are still empty columns", () => {
  const { subjects, problems } = parseCiaPage(wrap(`${head("202610")}\n1\nCOMPILER DESIGN\t\n14/20\t\n2\nDEEP LEARNING\t\n18/20\t\n3\nPROJECT\t`));
  assert.deepEqual(marks(subjects[0].theory), [[14, 20], undefined, undefined]);
  assert.deepEqual(subjects[2].theory, {});
  assert.deepEqual(problems, []);
  assert.match(parseCiaPage(wrap(`${head("202610")}\n1\nCOMPILER DESIGN\t`)).error, /published/);
});

test("does not guess when a mark is missing", () => {
  assert.match(parseCiaPage(OLD.replace("6/null\t\n", "")).error, /MATHEMATICS - I could not be matched/);
});

test("flags impossible and non-number marks", () => {
  const { problems } = parseCiaPage(NEW.replace("13/20", "23/20").replace("32/50", "AB/50"));
  assert.equal(problems.length, 2);
});

test("refuses other pages", () => {
  assert.match(parseCiaPage("STATEMENT OF MARKS\nSI NO\tSUBJECT\tCIA").error, /not the CIA page/);
  assert.match(parseCiaPage("").error, /not the CIA page/);
  assert.match(parseCiaPage(OLD + NEW).error, /one semester at a time/);
});
