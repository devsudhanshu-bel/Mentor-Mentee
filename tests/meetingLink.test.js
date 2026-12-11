// Unit tests for online meeting link validation.
// Run: npm test   (uses Node's built-in test runner, no extra packages)
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";

const { validateMeetingLink } = await import(
  "../src/modules/mentor/services/meetings.service.js"
);

const rejects = (link, messagePart) =>
  assert.throws(
    () => validateMeetingLink(link),
    (error) => error.statusCode === 400 && error.message.includes(messagePart),
    `expected "${link}" to be rejected`
  );

test("accepts https meeting links", () => {
  for (const link of [
    "https://meet.google.com/abc-defg-hij",
    "https://us02web.zoom.us/j/123456789",
    "https://teams.microsoft.com/l/meetup-join/xyz",
    "  https://meet.google.com/abc-defg-hij  ",
  ]) {
    assert.doesNotThrow(() => validateMeetingLink(link), link);
  }
});

test("rejects text that is not a URL", () => {
  rejects("meet.google.com/abc-defg-hij", "valid URL");
  rejects("hello world", "valid URL");
});

test("rejects links that are not https", () => {
  rejects("http://meet.google.com/abc-defg-hij", "https://");
  rejects("javascript:alert(1)", "https://");
  rejects("ftp://example.com/file", "https://");
});
