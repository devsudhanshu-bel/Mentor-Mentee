import "dotenv/config";
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";

import prisma from "../src/config/prisma.hod.js";
import documentService from "../src/modules/Mentee/documents/services/document.service.js";
import studentProfileService from "../src/modules/admin/student-profile/studentProfile.service.js";
import mentorCertificatesService from "../src/modules/mentor/services/certificates.service.js";
import mentorExtraCurricularService from "../src/modules/mentor/services/extraCurricular.service.js";

const restoreAll = [];
const stubMethod = (target, method, impl) => {
  const original = target[method];
  target[method] = impl;
  restoreAll.push(() => {
    target[method] = original;
  });
};

afterEach(() => {
  while (restoreAll.length > 0) {
    restoreAll.pop()();
  }
});

// =========================================================================
// Helper: In-memory student_documents store
// =========================================================================

function matchesWhere(row, where = {}) {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (value && typeof value === "object" && !(value instanceof Date)) {
      if (Array.isArray(value.in)) {
        return value.in.includes(row[key]);
      }
      return false;
    }
    const rowVal = row[key];
    if (rowVal instanceof Date && value instanceof Date) {
      return rowVal.getTime() === value.getTime();
    }
    return rowVal === value;
  });
}

function createDocumentStore({
  docs = [],
  students = [{ id: "stu-1", userAccountId: "usr-stu-1", fullName: "Student One" }],
  teachers = [{ id: "tch-1", userAccountId: "usr-tch-1", fullName: "Mentor One", isActive: true }],
  assignments = [{ id: "asg-1", teacherId: "tch-1", studentId: "stu-1", status: "ACTIVE" }],
} = {}) {
  const state = {
    docs: docs.map((d) => ({ ...d })),
    students: students.map((s) => ({ ...s })),
    teachers: teachers.map((t) => ({ ...t })),
    assignments: assignments.map((a) => ({ ...a })),
    cleanedKeys: [],
    updateWhereSeen: [],
    deleteWhereSeen: [],
    updateCalled: false,
    deleteCalled: false,
  };

  stubMethod(prisma.academic_semesters, "findMany", async () => []); // no old marks
  stubMethod(prisma.students, "findUnique", async ({ where }) =>
    state.students.find((s) => matchesWhere(s, where)) || null,
  );
  stubMethod(prisma.teachers, "findUnique", async ({ where }) =>
    state.teachers.find((t) => matchesWhere(t, where)) || null,
  );
  stubMethod(prisma.mentor_assignments, "findFirst", async ({ where }) =>
    state.assignments.find((a) => matchesWhere(a, where)) || null,
  );
  stubMethod(prisma.student_documents, "findFirst", async ({ where }) => {
    const found = state.docs.find((d) => matchesWhere(d, where));
    return found ? { ...found } : null;
  });
  stubMethod(prisma.student_documents, "update", async ({ where, data }) => {
    state.updateCalled = true;
    state.updateWhereSeen.push(where);
    const row = state.docs.find((d) => matchesWhere(d, where));
    if (!row) {
      const err = new Error("Record not found");
      err.code = "P2025";
      throw err;
    }
    Object.assign(row, data);
    return { ...row };
  });
  stubMethod(prisma.student_documents, "updateMany", async ({ where, data }) => {
    state.updateWhereSeen.push(where);
    let count = 0;
    for (const row of state.docs) {
      if (matchesWhere(row, where)) {
        Object.assign(row, data);
        count += 1;
      }
    }
    return { count };
  });
  stubMethod(prisma.student_documents, "delete", async ({ where }) => {
    state.deleteCalled = true;
    state.deleteWhereSeen.push(where);
    const idx = state.docs.findIndex((d) => matchesWhere(d, where));
    if (idx === -1) {
      const err = new Error("Record not found");
      err.code = "P2025";
      throw err;
    }
    return state.docs.splice(idx, 1)[0];
  });
  stubMethod(prisma.student_documents, "deleteMany", async ({ where }) => {
    state.deleteWhereSeen.push(where);
    const before = state.docs.length;
    state.docs = state.docs.filter((d) => !matchesWhere(d, where));
    return { count: before - state.docs.length };
  });
  stubMethod(documentService, "cleanupStoredFile", async (key) => {
    state.cleanedKeys.push(key);
  });

  return state;
}

const BASE_TIME = new Date("2026-12-01T10:00:00.000Z");
const REVIEWED_TIME = new Date("2026-12-02T10:00:00.000Z");

const makeDoc = (overrides = {}) => ({
  id: "doc-1",
  studentId: "stu-1",
  documentName: "Cloud Certificate",
  category: "CERTIFICATES",
  description: "Completed cloud fundamentals course",
  fileType: "application/pdf",
  fileSize: 12345,
  cloudinaryPublicId: "private/documents/stu-1/certificates/cert.pdf",
  fileUrl: null,
  resourceType: "raw",
  uploadedAt: BASE_TIME,
  updatedAt: REVIEWED_TIME,
  researchReviewStatus: "VERIFIED",
  reviewedByTeacherId: "tch-1",
  reviewedAt: REVIEWED_TIME,
  mentorRemark: "Verified ok",
  achievementLevel: null,
  achievementDate: null,
  organization: null,
  certificateType: "Completion",
  issueDate: new Date("2026-11-15T00:00:00.000Z"),
  issuedBy: "Cloud Academy",
  ...overrides,
});

// =========================================================================
// F-012: Invalidate reviews when document details change
// =========================================================================

test("F-012: changing reviewed certificate metadata clears review attribution and keeps uploadedAt", async () => {
  const state = createDocumentStore({ docs: [makeDoc()] });

  const res = await documentService.updateDocument("usr-stu-1", "doc-1", {
    issuedBy: "Different Issuer",
  });

  assert.equal(res.data.researchReviewStatus, "NOT_REVIEWED");
  assert.equal(res.data.reviewedByTeacherId, null);
  assert.equal(res.data.reviewedAt, null);
  assert.equal(res.data.mentorRemark, null);
  assert.equal(res.data.uploadedAt.getTime(), BASE_TIME.getTime());
  assert.equal(res.data.issuedBy, "Different Issuer");
  assert.ok(res.data.updatedAt.getTime() > REVIEWED_TIME.getTime());
  assert.equal(state.docs[0].researchReviewStatus, "NOT_REVIEWED");
});

test("F-012: changing reviewed award metadata clears review attribution", async () => {
  const state = createDocumentStore({
    docs: [
      makeDoc({
        category: "AWARDS",
        documentName: "Hackathon Prize",
        certificateType: null,
        issueDate: null,
        issuedBy: null,
        achievementLevel: "State Level",
        achievementDate: new Date("2026-10-10T00:00:00.000Z"),
        organization: "Tech Society",
      }),
    ],
  });

  const res = await documentService.updateDocument("usr-stu-1", "doc-1", {
    achievementLevel: "National Level",
  });

  assert.equal(res.data.researchReviewStatus, "NOT_REVIEWED");
  assert.equal(res.data.reviewedByTeacherId, null);
  assert.equal(res.data.reviewedAt, null);
  assert.equal(res.data.mentorRemark, null);
  assert.equal(state.docs[0].achievementLevel, "National Level");
});

test("F-012: resubmitting identical normalized data preserves existing review and updatedAt", async () => {
  const state = createDocumentStore({ docs: [makeDoc()] });

  const res = await documentService.updateDocument("usr-stu-1", "doc-1", {
    documentName: "  Cloud Certificate  ",
    description: "  Completed cloud fundamentals course  ",
    category: "CERTIFICATES",
    certificateType: "Completion",
    issueDate: "2026-11-15",
    issuedBy: "  Cloud Academy ",
  });

  assert.equal(res.data.researchReviewStatus, "VERIFIED");
  assert.equal(res.data.reviewedByTeacherId, "tch-1");
  assert.equal(res.data.mentorRemark, "Verified ok");
  assert.equal(res.data.updatedAt.getTime(), REVIEWED_TIME.getTime());
  assert.equal(state.docs[0].researchReviewStatus, "VERIFIED");
});

// =========================================================================
// F-013: Keep approval attached to the reviewed category
// =========================================================================

test("F-013: changing category without a file clears review and incompatible metadata", async () => {
  const state = createDocumentStore({ docs: [makeDoc()] });

  const res = await documentService.updateDocument("usr-stu-1", "doc-1", {
    category: "AWARDS",
    achievementLevel: "University Level",
    organization: "Campus Club",
  });

  assert.equal(res.data.category, "AWARDS");
  assert.equal(res.data.researchReviewStatus, "NOT_REVIEWED");
  assert.equal(res.data.reviewedByTeacherId, null);
  assert.equal(res.data.reviewedAt, null);
  assert.equal(res.data.mentorRemark, null);
  assert.equal(res.data.certificateType, null);
  assert.equal(res.data.issueDate, null);
  assert.equal(res.data.issuedBy, null);
  assert.equal(res.data.achievementLevel, "University Level");
  assert.equal(res.data.uploadedAt.getTime(), BASE_TIME.getTime());
  assert.equal(state.docs[0].certificateType, null);
});

test("F-013: round-trip category change never restores old verification", async () => {
  createDocumentStore({
    docs: [
      makeDoc({
        category: "RESEARCH",
        documentName: "Paper Draft",
        certificateType: null,
        issueDate: null,
        issuedBy: null,
      }),
    ],
  });

  await documentService.updateDocument("usr-stu-1", "doc-1", { category: "OTHER" });
  const roundTrip = await documentService.updateDocument("usr-stu-1", "doc-1", {
    category: "RESEARCH",
  });

  assert.equal(roundTrip.data.researchReviewStatus, "NOT_REVIEWED");
  assert.equal(roundTrip.data.reviewedByTeacherId, null);
  assert.equal(roundTrip.data.reviewedAt, null);
  assert.equal(roundTrip.data.mentorRemark, null);
});

// =========================================================================
// F-014: Consistent atomic deletion rules across all categories
// =========================================================================

test("F-014: verified ACADEMICS document cannot be deleted and uses atomic status guard", async () => {
  const state = createDocumentStore({
    docs: [
      makeDoc({
        category: "ACADEMICS",
        documentName: "Transcript",
        researchReviewStatus: "VERIFIED",
      }),
    ],
  });

  await assert.rejects(
    () => documentService.deleteDocument("usr-stu-1", "doc-1"),
    (err) => err?.statusCode === 409,
  );

  assert.equal(state.docs.length, 1);
  assert.equal(state.cleanedKeys.length, 0);
  assert.ok(state.deleteWhereSeen[0]?.researchReviewStatus?.in);
});

test("F-014: unreviewed ACADEMICS document can still be deleted cleanly", async () => {
  const state = createDocumentStore({
    docs: [
      makeDoc({
        category: "ACADEMICS",
        documentName: "Draft Transcript",
        researchReviewStatus: "NOT_REVIEWED",
        reviewedByTeacherId: null,
        reviewedAt: null,
        mentorRemark: null,
      }),
    ],
  });

  const res = await documentService.deleteDocument("usr-stu-1", "doc-1");
  assert.equal(res.success, true);
  assert.equal(state.docs.length, 0);
  assert.equal(state.cleanedKeys.length, 1);
});

// =========================================================================
// F-043: Admin review bound to previewed revision
// =========================================================================

test("F-043: admin review succeeds with matching expectedUpdatedAt and rejects stale/missing revisions", async () => {
  const state = createDocumentStore({
    docs: [
      makeDoc({
        researchReviewStatus: "NOT_REVIEWED",
        reviewedByTeacherId: null,
        reviewedAt: null,
        mentorRemark: null,
      }),
    ],
  });

  // Missing expectedUpdatedAt -> 400
  await assert.rejects(
    () =>
      studentProfileService.reviewDocument(
        "stu-1",
        "doc-1",
        "certificates",
        { status: "VERIFIED", mentorRemark: "Looks good" },
        "usr-admin-1",
      ),
    (err) => err?.statusCode === 400,
  );

  // Stale expectedUpdatedAt -> 409, doc unchanged
  await assert.rejects(
    () =>
      studentProfileService.reviewDocument(
        "stu-1",
        "doc-1",
        "certificates",
        {
          status: "VERIFIED",
          mentorRemark: "Stale approval",
          expectedUpdatedAt: "2026-12-01T00:00:00.000Z",
        },
        "usr-admin-1",
      ),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.docs[0].researchReviewStatus, "NOT_REVIEWED");

  // Matching expectedUpdatedAt -> succeeds and advances updatedAt
  const ok = await studentProfileService.reviewDocument(
    "stu-1",
    "doc-1",
    "certificates",
    {
      status: "VERIFIED",
      mentorRemark: "Fresh approval",
      expectedUpdatedAt: REVIEWED_TIME.toISOString(),
    },
    "usr-admin-1",
  );
  assert.equal(ok.data.researchReviewStatus, "VERIFIED");
  assert.equal(ok.data.reviewedByTeacherId, null);
  assert.ok(ok.data.updatedAt.getTime() > REVIEWED_TIME.getTime());
});

// =========================================================================
// F-053 & F-054: Shared revision guard for mentor & admin certificates
// =========================================================================

test("F-053/F-054: mentor certificate review rejects stale approve/reject, enforces assignment, and conflicts with admin", async () => {
  const state = createDocumentStore({
    docs: [
      makeDoc({
        researchReviewStatus: "NOT_REVIEWED",
        reviewedByTeacherId: null,
        reviewedAt: null,
        mentorRemark: null,
      }),
    ],
  });

  // Unassigned mentor denied -> 403
  state.teachers.push({ id: "tch-other", userAccountId: "usr-tch-other", fullName: "Other", isActive: true });
  await assert.rejects(
    () =>
      mentorCertificatesService.reviewDocument("usr-tch-other", "stu-1", "doc-1", {
        status: "VERIFIED",
        mentorRemark: "Unauthorized",
        expectedUpdatedAt: REVIEWED_TIME.toISOString(),
      }),
    (err) => err?.statusCode === 403,
  );

  // Stale approve and stale reject -> 409
  const staleVersion = "2026-11-30T00:00:00.000Z";
  await assert.rejects(
    () =>
      mentorCertificatesService.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
        status: "VERIFIED",
        mentorRemark: "Stale ok",
        expectedUpdatedAt: staleVersion,
      }),
    (err) => err?.statusCode === 409,
  );
  await assert.rejects(
    () =>
      mentorCertificatesService.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
        status: "CORRECTIONS_REQUESTED",
        mentorRemark: "Stale reject",
        expectedUpdatedAt: staleVersion,
      }),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.docs[0].researchReviewStatus, "NOT_REVIEWED");

  // Two reviewers open REVIEWED_TIME: mentor succeeds first, admin fails with 409
  const first = await mentorCertificatesService.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
    status: "VERIFIED",
    mentorRemark: "Mentor verified",
    expectedUpdatedAt: REVIEWED_TIME.toISOString(),
  });
  assert.equal(first.data.researchReviewStatus, "VERIFIED");
  assert.equal(first.data.reviewedByTeacherId, "tch-1");

  await assert.rejects(
    () =>
      studentProfileService.reviewDocument(
        "stu-1",
        "doc-1",
        "certificates",
        {
          status: "CORRECTIONS_REQUESTED",
          mentorRemark: "Admin stale reject",
          expectedUpdatedAt: REVIEWED_TIME.toISOString(),
        },
        "usr-admin-1",
      ),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.docs[0].researchReviewStatus, "VERIFIED");
  assert.equal(state.docs[0].reviewedByTeacherId, "tch-1");
});

// =========================================================================
// F-055: Extra-curricular evidence revision check
// =========================================================================

test("F-055: mentor extra-curricular review rejects missing/stale revisions and succeeds on fresh version", async () => {
  const state = createDocumentStore({
    docs: [
      makeDoc({
        category: "EXTRA_CURRICULAR",
        documentName: "Music Club",
        certificateType: null,
        issueDate: null,
        issuedBy: null,
        researchReviewStatus: "NOT_REVIEWED",
        reviewedByTeacherId: null,
        reviewedAt: null,
        mentorRemark: null,
      }),
    ],
  });

  // Missing expectedUpdatedAt -> 400
  await assert.rejects(
    () =>
      mentorExtraCurricularService.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
        status: "VERIFIED",
        mentorRemark: "Missing rev",
      }),
    (err) => err?.statusCode === 400,
  );

  // Student edits description -> advances updatedAt
  await documentService.updateDocument("usr-stu-1", "doc-1", {
    description: "Updated music club participation details",
  });

  // Old revision fails with 409
  await assert.rejects(
    () =>
      mentorExtraCurricularService.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
        status: "VERIFIED",
        mentorRemark: "Stale ok",
        expectedUpdatedAt: REVIEWED_TIME.toISOString(),
      }),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.docs[0].researchReviewStatus, "NOT_REVIEWED");

  // Fresh revision succeeds
  const latestVersion = state.docs[0].updatedAt.toISOString();
  const ok = await mentorExtraCurricularService.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
    status: "VERIFIED",
    mentorRemark: "Verified activity",
    expectedUpdatedAt: latestVersion,
  });
  assert.equal(ok.data.researchReviewStatus, "VERIFIED");
  assert.equal(ok.data.mentorRemark, "Verified activity");
  assert.equal(ok.data.reviewedByTeacherId, "tch-1");
});

test("F-013/F-053/F-055: concurrent update conflict leaves existing file intact and Zod validators require expectedUpdatedAt", async () => {
  const { reviewCertificateSchema } = await import(
    "../src/modules/mentor/validators/certificates.validation.js"
  );
  const { reviewExtraCurricularSchema } = await import(
    "../src/modules/mentor/validators/extraCurricular.validation.js"
  );

  // Validators reject missing expectedUpdatedAt
  assert.equal(
    reviewCertificateSchema.safeParse({
      params: { studentId: "stu-1", documentId: "doc-1" },
      body: { status: "VERIFIED", mentorRemark: "ok" },
    }).success,
    false,
  );
  assert.equal(
    reviewExtraCurricularSchema.safeParse({
      params: { studentId: "stu-1", documentId: "doc-1" },
      body: { status: "VERIFIED", mentorRemark: "ok", expectedUpdatedAt: "not-a-date" },
    }).success,
    false,
  );
  // Validators accept ISO timestamp
  assert.equal(
    reviewCertificateSchema.safeParse({
      params: { studentId: "stu-1", documentId: "doc-1" },
      body: {
        status: "VERIFIED",
        mentorRemark: "ok",
        expectedUpdatedAt: REVIEWED_TIME.toISOString(),
      },
    }).success,
    true,
  );

  // Concurrent write conflict on documentService.updateDocument -> 409, old file preserved
  const state = createDocumentStore({ docs: [makeDoc()] });
  stubMethod(prisma.student_documents, "updateMany", async () => ({ count: 0 }));

  await assert.rejects(
    () =>
      documentService.updateDocument("usr-stu-1", "doc-1", {
        documentName: "Renamed After Concurrent Review",
      }),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.cleanedKeys.length, 0);
  assert.equal(state.docs[0].documentName, "Cloud Certificate");
});
