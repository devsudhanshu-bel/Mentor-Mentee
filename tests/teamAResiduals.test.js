import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { after, afterEach } from "node:test";
import assert from "node:assert/strict";

const tempUploadRoot = fs.mkdtempSync(
  path.join(fs.realpathSync(os.tmpdir()), "mm-ra-"),
);
process.env.UPLOAD_ROOT = tempUploadRoot;

const { default: prisma } = await import("../src/config/prisma.hod.js");
const { parseExpectedUpdatedAt } = await import("../src/utils/documentRevision.js");
const { default: studentProfileService } = await import(
  "../src/modules/admin/student-profile/studentProfile.service.js"
);
const menteeInternshipService = await import(
  "../src/modules/Mentee/internships/services/internship.service.js"
);
const { default: documentService } = await import(
  "../src/modules/Mentee/documents/services/document.service.js"
);
const { default: awardsService } = await import(
  "../src/modules/mentor/services/awardsAchievements.service.js"
);
const { default: cocurricularService } = await import(
  "../src/modules/mentor/services/cocurricular.service.js"
);
const { default: researchService } = await import(
  "../src/modules/mentor/services/research.service.js"
);
const { default: mentorProjectsService } = await import(
  "../src/modules/mentor/services/projects.service.js"
);
const { default: studentService } = await import(
  "../src/modules/admin/students/student.service.js"
);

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

const matchesWhere = (row, where = {}) =>
  Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (value && typeof value === "object" && !(value instanceof Date)) {
      if (Array.isArray(value.in)) return value.in.includes(row[key]);
      if (Object.prototype.hasOwnProperty.call(value, "not")) return row[key] !== value.not;
      return false;
    }
    const rowVal = row[key];
    if (rowVal instanceof Date && value instanceof Date) {
      return rowVal.getTime() === value.getTime();
    }
    return rowVal === value;
  });

const T0 = new Date("2026-12-01T10:00:00.000Z");

// =========================================================================
// RA-06: Strict calendar validation in parseExpectedUpdatedAt
// =========================================================================

test("RA-06: parseExpectedUpdatedAt rejects impossible calendar dates like Feb 31", () => {
  assert.throws(
    () => parseExpectedUpdatedAt("2026-02-31T00:00:00.000Z"),
    (err) => err?.statusCode === 400,
  );
  assert.throws(
    () => parseExpectedUpdatedAt("2026-13-01T00:00:00.000Z"),
    (err) => err?.statusCode === 400,
  );
  const valid = parseExpectedUpdatedAt("2026-12-01T10:00:00.123Z");
  assert.equal(valid.toISOString(), "2026-12-01T10:00:00.123Z");
});

// =========================================================================
// RA-02: Admin completion review rejects invalid rating values with 400
// =========================================================================

test("RA-02: admin reviewInternship rejects invalid completion ratings with 400", async () => {
  stubMethod(prisma, "$transaction", async () => {
    throw new Error("Should reject invalid rating before entering transaction");
  });

  for (const rating of [0, 6, -1, "abc", NaN]) {
    await assert.rejects(
      () =>
        studentProfileService.reviewInternship(
          "int-1",
          "completion",
          {
            decision: "APPROVED",
            remarks: "ok",
            rating,
            expectedUpdatedAt: T0.toISOString(),
          },
          "usr-admin-1",
        ),
      (err) => err?.statusCode === 400,
    );
  }
});

// =========================================================================
// RA-03: Block completion doc upload/delete on legacy ONGOING + REJECTED rows
// =========================================================================

test("RA-03: completion doc upload and delete reject ONGOING internship when initial verification is not APPROVED", async () => {
  const internship = {
    id: "int-legacy",
    studentId: "stu-1",
    internshipType: "ONGOING",
    status: "ONGOING",
    verificationStatus: "REJECTED",
    completionVerificationStatus: "NOT_SUBMITTED",
    updatedAt: T0,
    internship_documents: [
      {
        id: "doc-c1",
        internshipId: "int-legacy",
        documentType: "FINAL_REPORT",
        submissionStage: "COMPLETION",
        cloudinaryPublicId: "private/internships/int-legacy/report.pdf",
      },
    ],
  };

  stubMethod(prisma.students, "findUnique", async () => ({ id: "stu-1" }));
  stubMethod(prisma.student_internships, "findFirst", async () => ({ ...internship }));
  stubMethod(prisma.internship_documents, "findFirst", async () => ({
    ...internship.internship_documents[0],
  }));

  await assert.rejects(
    () =>
      menteeInternshipService.uploadInternshipDocument(
        "usr-stu-1",
        "int-legacy",
        { documentType: "COMPLETION_CERTIFICATE" },
        {
          originalname: "cert.pdf",
          mimetype: "application/pdf",
          size: 128,
          buffer: Buffer.from("%PDF-1.4\n"),
        },
      ),
    (err) => err?.statusCode === 400,
  );

  await assert.rejects(
    () =>
      menteeInternshipService.deleteInternshipDocument(
        "usr-stu-1",
        "int-legacy",
        "doc-c1",
      ),
    (err) => err?.statusCode === 400,
  );
});

// =========================================================================
// RA-04: Validate merged target category rules on document update/recategorize
// =========================================================================

test("RA-04: updateDocument enforces destination RESEARCH name/description rules on recategorization", async () => {
  const doc = {
    id: "doc-1",
    studentId: "stu-1",
    documentName: "Hi",
    category: "OTHER",
    description: "short",
    fileType: "application/pdf",
    fileSize: 100,
    cloudinaryPublicId: "private/documents/stu-1/other/f.pdf",
    resourceType: "raw",
    uploadedAt: T0,
    updatedAt: T0,
    researchReviewStatus: "NOT_REVIEWED",
  };

  stubMethod(prisma.students, "findUnique", async () => ({ id: "stu-1", userAccountId: "usr-stu-1" }));
  stubMethod(prisma.student_documents, "findFirst", async () => ({ ...doc }));
  stubMethod(prisma.student_documents, "updateMany", async () => {
    throw new Error("Should fail validation before updating DB");
  });

  await assert.rejects(
    () =>
      documentService.updateDocument("usr-stu-1", "doc-1", {
        category: "RESEARCH",
      }),
    (err) => err?.statusCode === 400,
  );
});

// =========================================================================
// RA-05: Mentor awards, cocurricular, and research require expectedUpdatedAt
// =========================================================================

test("RA-05: mentor awards, cocurricular, and research reviews enforce expectedUpdatedAt", async () => {
  const cases = [
    ["AWARDS", awardsService],
    ["CO_CURRICULAR", cocurricularService],
    ["RESEARCH", researchService],
  ];

  for (const [category, service] of cases) {
    const doc = {
      id: "doc-1",
      studentId: "stu-1",
      category,
      documentName: "Test Doc",
      cloudinaryPublicId: "private/documents/stu-1/test.pdf",
      researchReviewStatus: "NOT_REVIEWED",
      reviewedByTeacherId: null,
      reviewedAt: null,
      mentorRemark: null,
      updatedAt: T0,
    };

    stubMethod(prisma.teachers, "findUnique", async () => ({
      id: "tch-1",
      userAccountId: "usr-tch-1",
      fullName: "Mentor",
      isActive: true,
    }));
    stubMethod(prisma.mentor_assignments, "findFirst", async () => ({ id: "asg-1", studentId: "stu-1" }));
    stubMethod(prisma.student_documents, "findFirst", async () => ({ ...doc }));
    stubMethod(prisma.student_documents, "updateMany", async ({ where, data }) => {
      if (matchesWhere(doc, where)) {
        Object.assign(doc, data);
        return { count: 1 };
      }
      return { count: 0 };
    });
    stubMethod(prisma.student_documents, "update", async ({ data }) => {
      Object.assign(doc, data);
      return { ...doc };
    });

    // Missing expectedUpdatedAt -> 400
    await assert.rejects(
      () =>
        service.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
          status: "VERIFIED",
          mentorRemark: "ok",
        }),
      (err) => err?.statusCode === 400,
    );

    // Stale expectedUpdatedAt -> 409
    await assert.rejects(
      () =>
        service.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
          status: "VERIFIED",
          mentorRemark: "stale",
          expectedUpdatedAt: "2026-11-01T00:00:00.000Z",
        }),
      (err) => err?.statusCode === 409,
    );
    assert.equal(doc.researchReviewStatus, "NOT_REVIEWED");

    // Fresh expectedUpdatedAt -> succeeds and advances updatedAt
    const ok = await service.reviewDocument("usr-tch-1", "stu-1", "doc-1", {
      status: "VERIFIED",
      mentorRemark: "approved",
      expectedUpdatedAt: T0.toISOString(),
    });
    assert.equal(ok.data.researchReviewStatus, "VERIFIED");
    assert.ok(ok.data.updatedAt.getTime() > T0.getTime());
  }
});

// =========================================================================
// RA-07: Completed projects cannot be reopened to ONGOING or ASSIGNED
// =========================================================================

test("RA-07: mentor updateProjectStatus rejects reopening an already COMPLETED project", async () => {
  const project = {
    id: "proj-1",
    studentId: "stu-1",
    mentorId: "tch-1",
    status: "COMPLETED",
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

  await assert.rejects(
    () => mentorProjectsService.updateProjectStatus("usr-tch-1", "proj-1", "ONGOING"),
    (err) => err?.statusCode === 409,
  );
  assert.equal(project.status, "COMPLETED");
});

// =========================================================================
// RA-08: deleteStudent blocks when contact or parent details exist
// =========================================================================

test("RA-08: deleteStudent blocks deletion when student_contact_details or student_parent_details exist", async () => {
  for (const relation of ["student_contact_details", "student_parent_details"]) {
    let deleted = false;
    stubMethod(prisma, "$transaction", async (fn) => {
      const tx = {
        students: {
          findUnique: async () => ({ id: "stu-1", registerNumber: "2560001", fullName: "Student", userAccountId: "usr-1" }),
          delete: async () => {
            deleted = true;
          },
        },
        mentor_assignments: { findFirst: async () => null },
        student_enrollments: { deleteMany: async () => ({ count: 0 }) },
        user_accounts: { updateMany: async () => ({ count: 0 }) },
        otp_verifications: { updateMany: async () => ({ count: 0 }) },
      };
      for (const rel of [
        "mentor_meetings",
        "mentor_meeting_series",
        "mentor_transfer_requests",
        "mentor_projects",
        "mentoring_attendance",
        "academic_semesters",
        "academic_backlogs",
        "detentions",
        "student_documents",
        "student_internships",
        "student_contact_details",
        "student_parent_details",
      ]) {
        tx[rel] = {
          findFirst: async () => (rel === relation ? { id: `${rel}-1` } : null),
        };
      }
      return fn(tx);
    });

    await assert.rejects(
      () => studentService.deleteStudent("stu-1"),
      (err) => err?.statusCode === 409,
    );
    assert.equal(deleted, false);
  }
});
