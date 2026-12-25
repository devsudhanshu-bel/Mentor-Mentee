// NFA: approver logins are limited to NFA, and content/PDF rules.
// No database is used. Run: npm test
import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";

import { hashPassword } from "../src/utils/hash.js";
import { generateAccessToken } from "../src/utils/jwt.js";
import { NFA_ONLY_ROLES } from "../src/shared/constants.js";
import { buildNfaPdf } from "../src/modules/nfa/nfa.pdf.js";
import { parseContent, parseDecision } from "../src/modules/nfa/nfa.validation.js";

const { default: hodPrisma } = await import("../src/config/prisma.hod.js");
const { authenticate } = await import("../src/middleware/auth.middleware.js");

const password = await hashPassword("Correct-horse-1");

const visit = (role, originalUrl) => {
  const user = { id: "u1", role, isActive: true, password };
  hodPrisma.user_accounts.findUnique = async () => user;
  const req = { cookies: { accessToken: generateAccessToken(user, false) }, originalUrl };
  return new Promise((resolve) => authenticate(req, {}, (error) => resolve(error?.statusCode || 200)));
};

test("Dean and Directors reach only NFA and their own login routes", async () => {
  for (const role of NFA_ONLY_ROLES) {
    assert.equal(await visit(role, "/api/nfa?x=1"), 200);
    assert.equal(await visit(role, "/api/nfa/1/pdf"), 200);
    assert.equal(await visit(role, "/api/auth/change-password"), 200);
    for (const url of ["/api/chat", "/api/files/private?next=/api/nfa", "/api/nfa-other", "/api/admin/mentors"]) {
      assert.equal(await visit(role, url), 403, `${role} ${url}`);
    }
  }
  assert.equal(await visit("MENTOR", "/api/chat"), 200);
});

test("rejecting needs a reason", () => {
  assert.throws(() => parseDecision({ version: 1, decision: "REJECT", comment: "  " }), /reason/);
  assert.equal(parseDecision({ version: 1, decision: "APPROVE" }).decision, "APPROVE");
});

test("long text, long words and tables all fit in the PDF", async () => {
  const text = "word ".repeat(3000) + "x".repeat(500);
  const content = parseContent({
    title: "Test",
    nfaDate: "2026-11-06",
    body: [{ type: "p", runs: [{ text, b: true, u: true }] }],
    annexure: [{ type: "table", rows: Array(80).fill([[{ text: "1" }], [], [{ text: "y".repeat(400) }]]) }],
  });
  const pdf = await buildNfaPdf({ ...content, signers: Array(5).fill({ name: "A", designation: "B" }) });
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
});
