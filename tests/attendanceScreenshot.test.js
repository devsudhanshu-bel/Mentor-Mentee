// Run with: node --test tests/attendanceScreenshot.test.js
// Covers the checks around the text recognition, which itself needs a browser.
import assert from "node:assert/strict";
import test from "node:test";

import { checkRow, mergeSubjects, resolveRow, splitColumns, tidyName } from "../src/utils/attendanceScreenshot.js";

test("accepts numbers that give the printed percentage", () => {
  assert.deepEqual(checkRow(["72", "63", "9", "87.5%"]), { held: 72, attended: 63 });
  assert.deepEqual(checkRow(["68", "57", "", "83.82%"]), { held: 68, attended: 57 });
  assert.deepEqual(checkRow(["68", "57", "1", "83.827"]), { held: 68, attended: 57 }); // % read as 7
  assert.deepEqual(checkRow(["20", "20", "0", "100%"]), { held: 20, attended: 20 });
});

test("works out one missing number only when there is one answer", () => {
  assert.deepEqual(checkRow(["82", "", "", "86.59"]), { held: 82, attended: 71 });
  assert.equal(checkRow(["83", "", "", "86.59"]), null); // a wrong total has no answer
  assert.equal(checkRow(["", "", "", "86.59"]), null);
  assert.deepEqual(checkRow(["", "57", "", "83.82%"]), { held: 68, attended: 57 });
  assert.equal(checkRow(["", "0", "", "0%"]), null);
});

test("leaves misread numbers for the student", () => {
  assert.equal(checkRow(["72", "68", "9", "87.5%"]), null);
  assert.equal(checkRow(["12", "63", "9", "87.5%"]), null);
  assert.equal(checkRow(["4643", "3", "93.48%"]), null);
  assert.equal(checkRow(["0", "0", "0", "-"]), null);
  assert.equal(checkRow([]), null);
});

test("combines several attempts at a row", () => {
  const right = { held: 82, attended: 71 };
  assert.deepEqual(resolveRow([["82", "", "", "86.59"], ["82", "7", "", "86.59%"]]), right); // 71 never read
  assert.deepEqual(resolveRow([["82", "7", "", "36.59"], ["", "71", "", "86.59"]]), right); // from different attempts
  assert.equal(resolveRow([["82", "71", "", "86.59"], ["41", "71", "", "86.59"], ["50", "25", "", "50%"]]), null); // two answers
  assert.equal(resolveRow([["88", "7", "", "36.59"]]), null);
  assert.equal(resolveRow([]), null);
});

test("tidies subject names", () => {
  assert.equal(tidyName("ABILITY ENHANCEMENT COURSE lll"), "ABILITY ENHANCEMENT COURSE III");
  assert.equal(tidyName("- HOLISTIC EDUCATION DEVELOPMENT |I ."), "HOLISTIC EDUCATION DEVELOPMENT II");
  assert.equal(tidyName("FRAMEWORKS (ANGULAR)"), "FRAMEWORKS (ANGULAR)");
  assert.equal(tidyName("Extracurricular"), "Extracurricular");
});

test("splits a row at the wide gaps only", () => {
  const row = "..##.##......#.#...........###".split("").map((c) => c === "#");
  assert.deepEqual(splitColumns(row, 5), [[2, 7], [13, 16], [27, 30]]);
  assert.deepEqual(splitColumns([], 5), []);
});

test("joins overlapping screenshots", () => {
  const row = (name, held, attended) => ({ name, held, attended });
  const { subjects, problems } = mergeSubjects(
    [row("COMPUTER NETWORKS", null, null), row("DATA BASE MANAGEMENT SYSTEM", 72, 69)],
    [row("Data Base Management System", 72, 69), row("COMPUTER NETWORKS", 68, 57), row("YOGA", 10, 9)],
  );
  assert.deepEqual(subjects, [row("COMPUTER NETWORKS", 68, 57), row("DATA BASE MANAGEMENT SYSTEM", 72, 69), row("YOGA", 10, 9)]);
  assert.deepEqual(problems, []);
  assert.equal(mergeSubjects([row("YOGA", 10, 9)], [row("YOGA", 10, 8)]).problems.length, 1);
});
