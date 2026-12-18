import test from "node:test";
import assert from "node:assert/strict";

import {
  uploadDocumentSchema,
  updateDocumentSchema,
} from "../src/modules/Mentee/documents/validations/document.validation.js";

const upload = (body) => uploadDocumentSchema.safeParse({ body });
const today = new Date().toISOString().slice(0, 10);

test("award metadata is accepted and kept (not stripped) on upload", () => {
  const result = upload({
    documentName: "Hackathon winner",
    category: "AWARDS",
    achievementLevel: "National Level",
    achievementDate: "2026-03-14",
    organization: "Smart India Hackathon",
  });
  assert.equal(result.success, true);
  assert.equal(result.data.body.achievementLevel, "National Level");
  assert.equal(result.data.body.achievementDate, "2026-03-14");
  assert.equal(result.data.body.organization, "Smart India Hackathon");
});

test("certificate metadata is accepted and kept on upload", () => {
  const result = upload({
    documentName: "AWS Cloud Practitioner",
    category: "CERTIFICATES",
    certificateType: "Cloud Computing",
    issueDate: today,
    issuedBy: "Amazon Web Services",
  });
  assert.equal(result.success, true);
  assert.equal(result.data.body.certificateType, "Cloud Computing");
  assert.equal(result.data.body.issuedBy, "Amazon Web Services");
});

test("unknown achievement level, future date and impossible date are rejected", () => {
  assert.equal(upload({ documentName: "x", category: "AWARDS", achievementLevel: "Galaxy Level" }).success, false);
  assert.equal(upload({ documentName: "x", category: "AWARDS", achievementDate: "2999-01-01" }).success, false);
  assert.equal(upload({ documentName: "x", category: "CERTIFICATES", issueDate: "2026-02-30" }).success, false);
  assert.equal(upload({ documentName: "x", category: "CERTIFICATES", issueDate: "14/03/2026" }).success, false);
});

test("metadata stays optional, and empty strings are allowed (to clear a value)", () => {
  assert.equal(upload({ documentName: "Old certificate", category: "CERTIFICATES" }).success, true);
  const cleared = updateDocumentSchema.safeParse({
    body: { issuedBy: "", issueDate: "" },
    params: { documentId: "6f1c8a4e-2b3d-4c5e-8f9a-0b1c2d3e4f5a" },
  });
  assert.equal(cleared.success, true);
});
