// Cancelling meetings: a group is cancelled as one, and past meetings are not.
// The meetings table is replaced in memory; no database is used.
// Run: npm test
import "dotenv/config";
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";

const { default: db } = await import("../src/config/prisma.hod.js");
const { default: MeetingsService } = await import("../src/modules/mentor/services/meetings.service.js");

const user = { id: "account" };
const startAt = new Date("2030-01-01T10:00:00Z");
let meetings;

const fits = (row, where) =>
  Object.entries(where).every(([key, value]) =>
    value instanceof Date ? row[key].getTime() === value.getTime() : row[key] === value);

db.teachers.findFirst = async () => ({ id: "mentor" });
db.mentor_meetings.findFirst = async ({ where }) => meetings.find((row) => fits(row, where)) || null;
db.mentor_meetings.updateMany = async ({ where, data }) => {
  const rows = meetings.filter((row) => fits(row, where));
  rows.forEach((row) => Object.assign(row, data));
  return { count: rows.length };
};
db.mentor_meetings.update = async ({ where, data }) =>
  Object.assign(meetings.find((row) => row.id === where.id), data);

beforeEach(() => {
  const row = (id, extra = {}) => ({ id, mentorTeacherId: "mentor", groupId: "g", startAt, endAt: new Date("2030-01-01T11:00:00Z"), status: "SCHEDULED", ...extra });
  meetings = [
    row("a"),
    row("b"),
    row("done", { status: "COMPLETED" }),
    row("moved", { startAt: new Date("2030-01-02T10:00:00Z") }),
    row("other-group", { groupId: "h" }),
    row("other-mentor", { mentorTeacherId: "someone" }),
    row("single", { groupId: null }),
  ];
});

const cancelled = () => meetings.filter((row) => row.status === "CANCELLED").map((row) => row.id);

test("cancels every scheduled student in that group slot and nothing else", async () => {
  const result = await MeetingsService.cancelMeeting(user, "a", { wholeGroup: true });
  assert.equal(result.cancelledCount, 2);
  assert.deepEqual(cancelled(), ["a", "b"]);
  await assert.rejects(MeetingsService.cancelMeeting(user, "a", { wholeGroup: true }), { statusCode: 409 });
});

test("a one-to-one meeting is cancelled on its own, even if wholeGroup is sent", async () => {
  await MeetingsService.cancelMeeting(user, "single", { wholeGroup: true });
  assert.deepEqual(cancelled(), ["single"]);
});

test("a meeting whose time has passed cannot be cancelled, alone or as a group", async () => {
  const over = { endAt: new Date(Date.now() - 60_000) };
  Object.assign(meetings.find((row) => row.id === "single"), over);
  Object.assign(meetings.find((row) => row.id === "a"), over);
  await assert.rejects(MeetingsService.cancelMeeting(user, "single"), { statusCode: 409, message: /already passed/ });
  await assert.rejects(MeetingsService.cancelMeeting(user, "a", { wholeGroup: true }), { statusCode: 409 });
  assert.deepEqual(cancelled(), []);
});

test("a meeting still running can be cancelled until it ends", async () => {
  Object.assign(meetings.find((row) => row.id === "single"), {
    startAt: new Date(Date.now() - 60_000),
    endAt: new Date(Date.now() + 60_000),
  });
  await MeetingsService.cancelMeeting(user, "single");
  assert.deepEqual(cancelled(), ["single"]);
});

test("another mentor's meeting cannot be cancelled", async () => {
  await assert.rejects(MeetingsService.cancelMeeting(user, "other-mentor", { wholeGroup: true }), { statusCode: 404 });
  assert.deepEqual(cancelled(), []);
});
