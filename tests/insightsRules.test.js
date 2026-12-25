import test from "node:test";
import assert from "node:assert/strict";

import {
  getAttentionReasons,
  getIstMonthRange,
  getIstWeekRange,
} from "../src/modules/admin/insights/insights.rules.js";

const NOW = new Date("2026-12-22T12:00:00Z");
const daysAgo = (days) => new Date(NOW.getTime() - days * 86400000);
const healthy = {
  attendance: 90,
  activeBacklogs: 0,
  semesters: [{ semesterNumber: 1, sgpa: 8 }, { semesterNumber: 2, sgpa: 8.1 }],
  mentor: { assignedAt: daysAgo(90) },
  lastMeetingAt: daysAgo(3),
};
const codes = (changes) =>
  getAttentionReasons({ ...healthy, ...changes }, NOW).map((reason) => reason.code);

test("a healthy student is not flagged, and missing data is not a problem", () => {
  assert.deepEqual(codes({}), []);
  assert.deepEqual(codes({ attendance: null, semesters: [] }), []);
});

test("each rule flags at its limit", () => {
  assert.deepEqual(codes({ attendance: 75 }), []);
  assert.deepEqual(codes({ attendance: 74.9 }), ["LOW_ATTENDANCE"]);
  assert.deepEqual(codes({ activeBacklogs: 1 }), ["BACKLOGS"]);
  assert.deepEqual(codes({ mentor: null }), ["NO_MENTOR"]);
  assert.deepEqual(codes({ lastMeetingAt: daysAgo(31) }), ["NO_RECENT_MEETING"]);
});

test("SGPA drop compares the two latest graded semesters, in any input order", () => {
  const semesters = [
    { semesterNumber: 3, sgpa: 7.5 },
    { semesterNumber: 1, sgpa: 9.5 },
    { semesterNumber: 4, sgpa: null },
    { semesterNumber: 2, sgpa: 8 },
  ];
  assert.deepEqual(codes({ semesters }), ["SGPA_DROP"]);
});

test("a newly assigned student is not flagged for having no meeting", () => {
  assert.deepEqual(codes({ mentor: { assignedAt: daysAgo(5) }, lastMeetingAt: null }), []);
});

test("weeks and months use India time", () => {
  // Sunday 20:00 UTC is already Monday in India.
  const { start } = getIstWeekRange(0, new Date("2026-12-20T20:00:00Z"));
  assert.equal(start.toISOString(), "2026-12-20T18:30:00.000Z");
  assert.equal(getIstMonthRange("2026-12").end.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(getIstMonthRange("2026-13"), null);
});
