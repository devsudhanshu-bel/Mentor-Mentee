import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import assert from "node:assert/strict";

// Configure an isolated canonical temp UPLOAD_ROOT before importing services that use localStorage.
const tempUploadRoot = fs.mkdtempSync(
  path.join(fs.realpathSync(os.tmpdir()), "mm-a4a5-"),
);
process.env.UPLOAD_ROOT = tempUploadRoot;

const { default: prisma } = await import("../src/config/prisma.hod.js");
const menteeInternshipService = await import(
  "../src/modules/Mentee/internships/services/internship.service.js"
);
const { default: mentorInternshipService } = await import(
  "../src/modules/mentor/services/internships.service.js"
);
const { default: studentProfileService } = await import(
  "../src/modules/admin/student-profile/studentProfile.service.js"
);
const { default: studentProjectsService } = await import(
  "../src/modules/Mentee/projects/services/projects.service.js"
);
const { default: mentorProjectsService } = await import(
  "../src/modules/mentor/services/projects.service.js"
);
const localStorage = await import("../src/utils/localStorage.js");

after(() => {
  fs.rmSync(tempUploadRoot, { recursive: true, force: true });
});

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
// Helper: In-memory matcher and internship/project store
// =========================================================================

function matchesWhere(row, where = {}) {
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (value && typeof value === "object" && !(value instanceof Date)) {
      if (Array.isArray(value.in)) {
        return value.in.includes(row[key]);
      }
      if (Object.prototype.hasOwnProperty.call(value, "not")) {
        return row[key] !== value.not;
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

const T0 = new Date("2026-12-01T10:00:00.000Z");

const makeInternship = (overrides = {}) => ({
  id: "int-1",
  studentId: "stu-1",
  internshipType: "ONGOING",
  companyName: "Acme",
  internshipTitle: "Backend Intern",
  startDate: new Date("2026-11-01T00:00:00.000Z"),
  endDate: new Date("2026-12-30T00:00:00.000Z"),
  status: "PENDING_INITIAL_VERIFICATION",
  verificationStatus: "PENDING",
  completionVerificationStatus: "NOT_SUBMITTED",
  mentorRemark: null,
  verifiedAt: null,
  completionMentorRemark: null,
  completionVerifiedAt: null,
  completionRequestedAt: null,
  rating: null,
  createdAt: T0,
  updatedAt: T0,
  internship_documents: [],
  internship_reviews: [],
  ...overrides,
});

const makeCompletionDocs = (internshipId = "int-1", stage = "COMPLETION") => [
  { id: "doc-c1", internshipId, documentType: "COMPLETION_CERTIFICATE", submissionStage: stage, cloudinaryPublicId: `private/internships/${internshipId}/cert.pdf`, uploadedAt: T0, updatedAt: T0 },
  { id: "doc-c2", internshipId, documentType: "COMPLETION_LETTER", submissionStage: stage, cloudinaryPublicId: `private/internships/${internshipId}/letter.pdf`, uploadedAt: T0, updatedAt: T0 },
  { id: "doc-c3", internshipId, documentType: "FINAL_REPORT", submissionStage: stage, cloudinaryPublicId: `private/internships/${internshipId}/report.pdf`, uploadedAt: T0, updatedAt: T0 },
];

function createInternshipStore({ internships = [], docs = [] } = {}) {
  const state = {
    internships: internships.map(({ internship_documents, internship_reviews, ...rest }) => ({ ...rest })),
    docs: docs.map((d) => ({ ...d })),
    reviews: [],
    students: [{ id: "stu-1", userAccountId: "usr-stu-1", fullName: "Student One", registerNumber: "2560001" }],
    teachers: [{ id: "tch-1", userAccountId: "usr-tch-1", fullName: "Mentor One", isActive: true }],
    assignments: [{ id: "asg-1", teacherId: "tch-1", studentId: "stu-1", status: "ACTIVE" }],
    uploads: [],
    deletes: [],
  };

  const hydrate = (row, include) => {
    if (!row) return null;
    const out = { ...row };
    if (!include || include.internship_documents) {
      out.internship_documents = state.docs.filter((d) => d.internshipId === row.id).map((d) => ({ ...d }));
    }
    if (!include || include.internship_reviews) {
      out.internship_reviews = state.reviews.filter((r) => r.internshipId === row.id).map((r) => ({ ...r }));
    }
    if (include?.student) {
      out.student = { ...state.students[0] };
    }
    return out;
  };

  const makeClient = () => ({
    students: {
      findUnique: async ({ where }) => state.students.find((s) => matchesWhere(s, where)) || null,
    },
    teachers: {
      findUnique: async ({ where }) => state.teachers.find((t) => matchesWhere(t, where)) || null,
    },
    mentor_assignments: {
      findFirst: async ({ where }) => state.assignments.find((a) => matchesWhere(a, where)) || null,
      findMany: async ({ where }) => state.assignments.filter((a) => matchesWhere(a, where)),
    },
    student_internships: {
      findUnique: async ({ where, include }) =>
        hydrate(state.internships.find((i) => matchesWhere(i, where)), include),
      findFirst: async ({ where, include }) =>
        hydrate(state.internships.find((i) => matchesWhere(i, where)), include),
      findMany: async ({ where, include }) =>
        state.internships.filter((i) => matchesWhere(i, where)).map((i) => hydrate(i, include)),
      update: async ({ where, data, include }) => {
        const row = state.internships.find((i) => matchesWhere(i, where));
        if (!row) throw Object.assign(new Error("Not found"), { code: "P2025" });
        Object.assign(row, data);
        return hydrate(row, include);
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const row of state.internships) {
          if (matchesWhere(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
    },
    internship_documents: {
      findFirst: async ({ where }) => {
        const d = state.docs.find((x) => matchesWhere(x, where));
        return d ? { ...d } : null;
      },
      findMany: async ({ where }) =>
        state.docs.filter((x) => matchesWhere(x, where)).map((d) => ({ ...d })),
      create: async ({ data }) => {
        const row = { ...data };
        state.docs.push(row);
        return { ...row };
      },
      update: async ({ where, data }) => {
        const row = state.docs.find((x) => matchesWhere(x, where));
        if (!row) throw Object.assign(new Error("Not found"), { code: "P2025" });
        Object.assign(row, data);
        return { ...row };
      },
      updateMany: async ({ where, data }) => {
        let count = 0;
        for (const row of state.docs) {
          if (matchesWhere(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
      delete: async ({ where }) => {
        const idx = state.docs.findIndex((x) => matchesWhere(x, where));
        if (idx === -1) throw Object.assign(new Error("Not found"), { code: "P2025" });
        return state.docs.splice(idx, 1)[0];
      },
      deleteMany: async ({ where }) => {
        const before = state.docs.length;
        state.docs = state.docs.filter((x) => !matchesWhere(x, where));
        return { count: before - state.docs.length };
      },
    },
    internship_reviews: {
      create: async ({ data }) => {
        const row = { ...data };
        state.reviews.push(row);
        return { ...row };
      },
    },
  });

  const g = makeClient();
  stubMethod(prisma.academic_semesters, "findMany", async () => []); // no old marks
  stubMethod(prisma.students, "findUnique", g.students.findUnique);
  stubMethod(prisma.teachers, "findUnique", g.teachers.findUnique);
  stubMethod(prisma.mentor_assignments, "findFirst", g.mentor_assignments.findFirst);
  stubMethod(prisma.mentor_assignments, "findMany", g.mentor_assignments.findMany);
  stubMethod(prisma.student_internships, "findUnique", g.student_internships.findUnique);
  stubMethod(prisma.student_internships, "findFirst", g.student_internships.findFirst);
  stubMethod(prisma.student_internships, "findMany", g.student_internships.findMany);
  stubMethod(prisma.student_internships, "update", g.student_internships.update);
  stubMethod(prisma.student_internships, "updateMany", g.student_internships.updateMany);
  stubMethod(prisma.internship_documents, "findFirst", g.internship_documents.findFirst);
  stubMethod(prisma.internship_documents, "findMany", g.internship_documents.findMany);
  stubMethod(prisma.internship_documents, "create", g.internship_documents.create);
  stubMethod(prisma.internship_documents, "update", g.internship_documents.update);
  stubMethod(prisma.internship_documents, "updateMany", g.internship_documents.updateMany);
  stubMethod(prisma.internship_documents, "delete", g.internship_documents.delete);
  stubMethod(prisma.internship_documents, "deleteMany", g.internship_documents.deleteMany);
  stubMethod(prisma.internship_reviews, "create", g.internship_reviews.create);
  stubMethod(prisma, "$transaction", async (fn) => {
    const snap = {
      internships: state.internships.map((i) => ({ ...i })),
      docs: state.docs.map((d) => ({ ...d })),
      reviews: state.reviews.map((r) => ({ ...r })),
    };
    try {
      return await fn(makeClient());
    } catch (err) {
      state.internships = snap.internships;
      state.docs = snap.docs;
      state.reviews = snap.reviews;
      throw err;
    }
  });

  // Note: ESM module namespace is read-only; stub via wrapper test hooks when uploadLocalFile isn't stubbable.
  return state;
}

// =========================================================================
// F-031 & F-032: Admin internship review requires revision & stage guard
// =========================================================================

test("F-032: admin reviewInternship rejects missing/stale expectedUpdatedAt and preserves pending stage", async () => {
  const offerDoc = {
    id: "doc-offer",
    internshipId: "int-1",
    documentType: "OFFER_LETTER",
    submissionStage: "INITIAL",
    cloudinaryPublicId: "private/internships/int-1/offer.pdf",
    uploadedAt: T0,
    updatedAt: T0,
  };
  const state = createInternshipStore({
    internships: [makeInternship()],
    docs: [offerDoc],
  });

  // Missing expectedUpdatedAt -> 400
  await assert.rejects(
    () =>
      studentProfileService.reviewInternship(
        "int-1",
        "initial",
        { decision: "APPROVED", remarks: "ok" },
        "usr-admin-1",
      ),
    (err) => err?.statusCode === 400,
  );

  // Stale expectedUpdatedAt -> 409
  await assert.rejects(
    () =>
      studentProfileService.reviewInternship(
        "int-1",
        "initial",
        {
          decision: "APPROVED",
          remarks: "stale ok",
          expectedUpdatedAt: "2026-11-01T00:00:00.000Z",
        },
        "usr-admin-1",
      ),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.internships[0].verificationStatus, "PENDING");

  // Matching expectedUpdatedAt -> APPROVED, advances updatedAt
  const ok = await studentProfileService.reviewInternship(
    "int-1",
    "initial",
    {
      decision: "APPROVED",
      remarks: "approved",
      expectedUpdatedAt: T0.toISOString(),
    },
    "usr-admin-1",
  );
  assert.equal(ok.data.verificationStatus, "APPROVED");
  assert.equal(ok.data.status, "ONGOING");
  assert.ok(ok.data.updatedAt.getTime() > T0.getTime());
});

test("F-035: admin initial rejection must keep status PENDING_INITIAL_VERIFICATION (not ONGOING)", async () => {
  const offerDoc = {
    id: "doc-offer",
    internshipId: "int-1",
    documentType: "OFFER_LETTER",
    submissionStage: "INITIAL",
    cloudinaryPublicId: "private/internships/int-1/offer.pdf",
    uploadedAt: T0,
    updatedAt: T0,
  };
  const state = createInternshipStore({
    internships: [makeInternship()],
    docs: [offerDoc],
  });

  await studentProfileService.reviewInternship(
    "int-1",
    "initial",
    {
      decision: "REJECTED",
      remarks: "Offer letter unreadable",
      expectedUpdatedAt: T0.toISOString(),
    },
    "usr-admin-1",
  );

  assert.equal(state.internships[0].verificationStatus, "REJECTED");
  assert.equal(state.internships[0].status, "PENDING_INITIAL_VERIFICATION");
});

// =========================================================================
// F-033 & F-034: Mentor review requires revision & rechecks docs atomically
// =========================================================================

test("F-033/F-034: mentor reviewInitial rejects missing/stale expectedUpdatedAt and checks docs inside tx", async () => {
  const offerDoc = {
    id: "doc-offer",
    internshipId: "int-1",
    documentType: "OFFER_LETTER",
    submissionStage: "INITIAL",
    cloudinaryPublicId: "private/internships/int-1/offer.pdf",
    uploadedAt: T0,
    updatedAt: T0,
  };
  const state = createInternshipStore({
    internships: [makeInternship()],
    docs: [offerDoc],
  });

  // Missing revision -> 400
  await assert.rejects(
    () =>
      mentorInternshipService.reviewInitial("usr-tch-1", "int-1", {
        decision: "APPROVED",
        remarks: "ok",
      }),
    (err) => err?.statusCode === 400,
  );

  // Stale revision -> 409, no review row written
  await assert.rejects(
    () =>
      mentorInternshipService.reviewInitial("usr-tch-1", "int-1", {
        decision: "APPROVED",
        remarks: "stale",
        expectedUpdatedAt: "2026-11-15T00:00:00.000Z",
      }),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.reviews.length, 0);

  // Matching revision -> succeeds and creates review row
  const res = await mentorInternshipService.reviewInitial("usr-tch-1", "int-1", {
    decision: "APPROVED",
    remarks: "looks good",
    expectedUpdatedAt: T0.toISOString(),
  });
  assert.equal(res.verificationStatus, "APPROVED");
  assert.equal(state.reviews.length, 1);
  assert.ok(res.updatedAt.getTime() > T0.getTime());
});

test("F-033: uploadInternshipDocument aborts insert and replace with 409 when mentor approves during upload", async () => {
  const runCase = async (existingDocs) => {
    const state = createInternshipStore({
      internships: [makeInternship()],
      docs: existingDocs,
    });

    const origTx = prisma.$transaction;
    stubMethod(prisma, "$transaction", async (fn) => {
      // Simulate mentor approving the internship while uploadLocalFile was in flight
      state.internships[0].verificationStatus = "APPROVED";
      state.internships[0].status = "ONGOING";
      state.internships[0].updatedAt = new Date(T0.getTime() + 5000);
      return origTx(fn);
    });

    const fakeFile = {
      originalname: "replacement-offer.pdf",
      mimetype: "application/pdf",
      size: 128,
      buffer: Buffer.from("%PDF-1.4\n%fake\n"),
    };

    await assert.rejects(
      () =>
        menteeInternshipService.uploadInternshipDocument(
          "usr-stu-1",
          "int-1",
          { documentType: "OFFER_LETTER" },
          fakeFile,
        ),
      (err) => err?.statusCode === 409,
    );

    assert.equal(state.docs.length, existingDocs.length);
    if (existingDocs.length > 0) {
      assert.equal(
        state.docs[0].cloudinaryPublicId,
        existingDocs[0].cloudinaryPublicId,
      );
    }
    assert.equal(state.internships[0].verificationStatus, "APPROVED");
  };

  // Case 1: insert racing with approval
  await runCase([]);

  // Case 2: replace racing with approval
  await runCase([
    {
      id: "doc-offer",
      internshipId: "int-1",
      documentType: "OFFER_LETTER",
      submissionStage: "INITIAL",
      cloudinaryPublicId: "private/internships/int-1/original-offer.pdf",
      uploadedAt: T0,
      updatedAt: T0,
    },
  ]);
});

test("F-034: deleteInternshipDocument rejects with 409 when parent changed concurrently and leaves doc intact", async () => {
  const offerDoc = {
    id: "doc-offer",
    internshipId: "int-1",
    documentType: "OFFER_LETTER",
    submissionStage: "INITIAL",
    cloudinaryPublicId: "private/internships/int-1/offer.pdf",
    uploadedAt: T0,
    updatedAt: T0,
  };
  const state = createInternshipStore({
    internships: [makeInternship()],
    docs: [offerDoc],
  });

  // Simulate mentor approval committing right before deleteInternshipDocument's transaction runs
  const origTx = prisma.$transaction;
  stubMethod(prisma, "$transaction", async (fn) => {
    state.internships[0].verificationStatus = "APPROVED";
    state.internships[0].status = "ONGOING";
    state.internships[0].updatedAt = new Date(T0.getTime() + 5000);
    return origTx(fn);
  });

  await assert.rejects(
    () => menteeInternshipService.deleteInternshipDocument("usr-stu-1", "int-1", "doc-offer"),
    (err) => err?.statusCode === 409,
  );
  assert.equal(state.docs.length, 1);
});

// =========================================================================
// F-035 & F-036: Require initial approval & guard completion submission
// =========================================================================

test("F-035: requestCompletion rejects ONGOING internship when initial verification is REJECTED or PENDING", async () => {
  for (const verificationStatus of ["REJECTED", "PENDING"]) {
    const state = createInternshipStore({
      internships: [
        makeInternship({
          status: "ONGOING",
          verificationStatus,
          completionVerificationStatus: "NOT_SUBMITTED",
        }),
      ],
      docs: makeCompletionDocs("int-1", "COMPLETION"),
    });

    await assert.rejects(
      () =>
        menteeInternshipService.requestCompletion("usr-stu-1", "int-1", {
          expectedUpdatedAt: T0.toISOString(),
        }),
      (err) => err?.statusCode === 400 || err?.statusCode === 409,
    );
    assert.equal(state.internships[0].status, "ONGOING");
    assert.equal(state.internships[0].completionVerificationStatus, "NOT_SUBMITTED");
  }
});

test("F-035: mentor and admin completion queues exclude unapproved initial records", async () => {
  createInternshipStore({
    internships: [
      makeInternship({
        id: "int-bad",
        status: "PENDING_COMPLETION_VERIFICATION",
        verificationStatus: "REJECTED",
        completionVerificationStatus: "PENDING",
      }),
      makeInternship({
        id: "int-good",
        status: "PENDING_COMPLETION_VERIFICATION",
        verificationStatus: "APPROVED",
        completionVerificationStatus: "PENDING",
      }),
    ],
    docs: [
      ...makeCompletionDocs("int-bad", "COMPLETION"),
      ...makeCompletionDocs("int-good", "COMPLETION"),
    ],
  });

  const mentorQueue = await mentorInternshipService.getCompletionQueue("usr-tch-1");
  const adminQueue = await studentProfileService.getInternshipQueue("stu-1", "completion", "usr-admin-1");

  assert.deepEqual(mentorQueue.map((i) => i.id), ["int-good"]);
  assert.deepEqual(adminQueue.data.map((i) => i.id), ["int-good"]);
});

test("F-036: late duplicate requestCompletion fails with 409 and preserves approved completion", async () => {
  const state = createInternshipStore({
    internships: [
      makeInternship({
        status: "ONGOING",
        verificationStatus: "APPROVED",
        completionVerificationStatus: "NOT_SUBMITTED",
      }),
    ],
    docs: makeCompletionDocs("int-1", "COMPLETION"),
  });

  // Missing expectedUpdatedAt -> 400
  await assert.rejects(
    () => menteeInternshipService.requestCompletion("usr-stu-1", "int-1", {}),
    (err) => err?.statusCode === 400,
  );

  // Valid submission succeeds
  const submitted = await menteeInternshipService.requestCompletion("usr-stu-1", "int-1", {
    expectedUpdatedAt: T0.toISOString(),
  });
  assert.equal(submitted.status, "PENDING_COMPLETION_VERIFICATION");
  assert.equal(submitted.completionVerificationStatus, "PENDING");

  // Simulate mentor approving completion
  state.internships[0].status = "COMPLETED";
  state.internships[0].completionVerificationStatus = "APPROVED";
  state.internships[0].completionMentorRemark = "Great job";
  state.internships[0].rating = 5;
  state.internships[0].updatedAt = new Date(T0.getTime() + 5000);

  // Late duplicate carrying T0 fails with 409 and leaves approval intact
  await assert.rejects(
    () =>
      menteeInternshipService.requestCompletion("usr-stu-1", "int-1", {
        expectedUpdatedAt: T0.toISOString(),
      }),
    (err) => err?.statusCode === 400 || err?.statusCode === 409,
  );
  assert.equal(state.internships[0].status, "COMPLETED");
  assert.equal(state.internships[0].completionMentorRemark, "Great job");
  assert.equal(state.internships[0].rating, 5);
});

// =========================================================================
// F-037: Freeze project submission at completion
// =========================================================================

test("F-037: submitProject aborts with 409 and creates no message if project completes during upload", async () => {
  const project = {
    id: "proj-1",
    studentId: "stu-1",
    mentorId: "tch-1",
    status: "ONGOING",
    submissionPublicId: "private/projects/proj-1/old.pdf",
    submissionFilename: "old.pdf",
    updatedAt: T0,
  };
  const messages = [];
  const cleanedKeys = [];

  stubMethod(prisma.students, "findUnique", async () => ({ id: "stu-1", fullName: "Student One" }));
  stubMethod(prisma.mentor_projects, "findFirst", async () => ({ ...project }));
  stubMethod(studentProjectsService, "cleanupStoredFile", async (key) => {
    cleanedKeys.push(key);
    if (typeof key === "string" && key.startsWith("private/projects/")) {
      await localStorage.deleteLocalFile(key).catch(() => {});
    }
  });

  // Simulate mentor marking project COMPLETED right before submission tx runs
  stubMethod(prisma, "$transaction", async (fn) => {
    project.status = "COMPLETED";
    project.updatedAt = new Date(T0.getTime() + 2000);

    const tx = {
      mentor_projects: {
        update: async ({ data }) => {
          Object.assign(project, data);
          return { ...project };
        },
        updateMany: async ({ where, data }) => {
          if (matchesWhere(project, where)) {
            Object.assign(project, data);
            return { count: 1 };
          }
          return { count: 0 };
        },
        findFirst: async () => ({ ...project }),
      },
      mentor_project_messages: {
        create: async ({ data }) => {
          messages.push(data);
          return data;
        },
      },
    };
    return fn(tx);
  });

  const fakeFile = {
    originalname: "late-upload.pdf",
    mimetype: "application/pdf",
    size: 1024,
    buffer: Buffer.from("%PDF-1.4\n%fake\n"),
  };

  await assert.rejects(
    () => studentProjectsService.submitProject("usr-stu-1", "proj-1", fakeFile, "Late submission note"),
    (err) => err?.statusCode === 409,
  );

  assert.equal(project.status, "COMPLETED");
  assert.equal(project.submissionPublicId, "private/projects/proj-1/old.pdf");
  assert.equal(messages.length, 0);
  // Cleanup removes only the newly uploaded temp file, never old.pdf
  assert.equal(cleanedKeys.length, 1);
  assert.notEqual(cleanedKeys[0], "private/projects/proj-1/old.pdf");
  assert.ok(localStorage);
});

test("F-037: mentor updateProjectStatus to COMPLETED requires expectedUpdatedAt and rejects stale revision", async () => {
  const project = {
    id: "proj-1",
    studentId: "stu-1",
    mentorId: "tch-1",
    status: "ONGOING",
    updatedAt: T0,
  };

  stubMethod(prisma.teachers, "findUnique", async () => ({ id: "tch-1", userAccountId: "usr-tch-1", isActive: true }));
  stubMethod(prisma.mentor_assignments, "findFirst", async () => ({ id: "asg-1" }));
  stubMethod(prisma.mentor_projects, "findFirst", async () => ({ ...project }));
  stubMethod(prisma.mentor_projects, "updateMany", async ({ where, data }) => {
    if (matchesWhere(project, where)) {
      Object.assign(project, data);
      return { count: 1 };
    }
    return { count: 0 };
  });
  stubMethod(prisma.mentor_projects, "update", async ({ data }) => {
    Object.assign(project, data);
    return { ...project };
  });

  // Missing expectedUpdatedAt when marking COMPLETED -> 400
  await assert.rejects(
    () => mentorProjectsService.updateProjectStatus("usr-tch-1", "proj-1", "COMPLETED"),
    (err) => err?.statusCode === 400,
  );

  // Stale expectedUpdatedAt -> 409
  await assert.rejects(
    () =>
      mentorProjectsService.updateProjectStatus(
        "usr-tch-1",
        "proj-1",
        "COMPLETED",
        "2026-11-01T00:00:00.000Z",
      ),
    (err) => err?.statusCode === 409,
  );
  assert.equal(project.status, "ONGOING");

  // Matching expectedUpdatedAt -> succeeds
  const done = await mentorProjectsService.updateProjectStatus(
    "usr-tch-1",
    "proj-1",
    "COMPLETED",
    T0.toISOString(),
  );
  assert.equal(done.status, "COMPLETED");
  assert.ok(done.updatedAt.getTime() > T0.getTime());
});
