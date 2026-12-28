import prisma from "../../../config/prisma.hod.js";
import { createFileAccessToken } from "../../../utils/fileAccessToken.js";
import {
  parseExpectedUpdatedAt,
  nextDocumentUpdatedAt,
} from "../../../utils/documentRevision.js";
import { MARKS_CARD_SUBJECTS } from "../../../utils/grading.util.js";
import { hideOldGpa, hideOldSgpa } from "../../../utils/oldMarks.js";

const CATEGORY_BY_RESOURCE = {
  research: "RESEARCH",
  cocurricular: "CO_CURRICULAR",
  "extra-curricular": "EXTRA_CURRICULAR",
  "awards-achievements": "AWARDS",
  certificates: "CERTIFICATES",
};

/* ==========================================================
   ERROR HELPER
========================================================== */

const fail = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

/* ==========================================================
   PRIVATE FILE URL DECORATORS
========================================================== */

const createPrivateFileUrl = (storageKey, recordType, recordId, userId) => {
  if (
    typeof storageKey !== "string" ||
    !userId ||
    !recordId
  ) {
    return null;
  }

  if (
    storageKey.startsWith("/") ||
    storageKey.includes("\\") ||
    storageKey.includes("..") ||
    storageKey.includes("\0")
  ) {
    return null;
  }

  if (
    recordType === "student_document" &&
    !storageKey.startsWith("private/documents/")
  ) {
    return null;
  }

  if (
    recordType === "internship_document" &&
    !storageKey.startsWith("private/internships/")
  ) {
    return null;
  }

  const token = createFileAccessToken({
    storageKey,
    recordType,
    recordId,
    userId,
  });

  return `/api/files/private?token=${encodeURIComponent(token)}`;
};

/* ==========================================================
   STUDENT DOCUMENT DECORATORS
========================================================== */

const decorateStudentDocument = (document, userId) => {
  if (!document) return document;

  const storageKey = document.cloudinaryPublicId;

  if (
    typeof storageKey !== "string" ||
    !storageKey.startsWith("private/documents/")
  ) {
    return {
      ...document,
      fileUrl: null,
    };
  }

  const fileUrl = createPrivateFileUrl(
    storageKey,
    "student_document",
    document.id,
    userId
  );

  return {
    ...document,
    fileUrl,
  };
};

const decorateStudentDocuments = (documents, userId) => {
  if (!Array.isArray(documents)) return documents;

  return documents.map((document) =>
    decorateStudentDocument(document, userId)
  );
};

/* ==========================================================
   INTERNSHIP DOCUMENT DECORATORS
========================================================== */

const decorateInternshipDocument = (document, userId) => {
  if (!document) return document;

  const storageKey = document.cloudinaryPublicId;

  if (
    typeof storageKey !== "string" ||
    !storageKey.startsWith("private/internships/")
  ) {
    return {
      ...document,
      fileUrl: null,
    };
  }

  const fileUrl = createPrivateFileUrl(
    storageKey,
    "internship_document",
    document.id,
    userId
  );

  return {
    ...document,
    fileUrl,
  };
};

const decorateStudentInternshipDocuments = (documents, userId) => {
  if (!Array.isArray(documents)) return documents;

  return documents.map((document) =>
    decorateInternshipDocument(document, userId)
  );
};

const decorateInternship = (internship, userId) => {
  if (!internship) return internship;

  return {
    ...internship,
    internship_documents: decorateStudentInternshipDocuments(
      internship.internship_documents,
      userId
    ),
  };
};

const decorateInternships = (internships, userId) => {
  if (!Array.isArray(internships)) return internships;

  return internships.map((internship) =>
    decorateInternship(internship, userId)
  );
};

/* ==========================================================
   STUDENT
========================================================== */

const getStudent = async (studentId) => {
  const student = await prisma.students.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      registerNumber: true,
      admissionNumber: true,
      fullName: true,
      email: true,
      phone: true,
      profileImage: true,
      programme: true,
      semester: true,
      section: true,
      status: true,
      currentCGPA: true,
      overallAttendance: true,
      totalCredits: true,
      academicStanding: true,
      academicSetupCompleted: true,
      departmentId: true,
      departments: {
        select: {
          id: true,
          name: true,
          code: true,
        },
      },
    },
  });

  if (!student) {
    throw fail("Student not found.", 404);
  }
  await hideOldGpa([student]);

  const assignment = await prisma.mentor_assignments.findFirst({
    where: {
      studentId,
      status: "ACTIVE",
    },
    orderBy: {
      assignedAt: "desc",
    },
    include: {
      teachers: {
        select: {
          id: true,
          fullName: true,
          employeeCode: true,
          email: true,
          designation: true,
          departmentId: true,
          departments_teachers_departmentIdTodepartments: {
            select: {
              name: true,
              code: true,
            },
          },
        },
      },
      academic_terms: {
        select: {
          id: true,
          name: true,
          status: true,
        },
      },
    },
  });

  return {
    ...student,
    department: student.departments,
    mentor: assignment?.teachers || null,
    activeMentorAssignment: assignment
      ? {
          id: assignment.id,
          assignedAt: assignment.assignedAt,
          term: assignment.academic_terms,
        }
      : null,
  };
};

const ensureStudent = async (studentId) => {
  if (!studentId) {
    throw fail("Student ID is required.", 400);
  }

  return getStudent(studentId);
};

/* ==========================================================
   STUDENT DOCUMENTS
========================================================== */

const getCategoryDocuments = async (studentId, category) => {
  await ensureStudent(studentId);

  return prisma.student_documents.findMany({
    where: {
      studentId,
      category,
    },
    orderBy: {
      uploadedAt: "desc",
    },
  });
};

/* ==========================================================
   DASHBOARD
========================================================== */

const getDashboard = async (studentId, resource, userId) => {
  const student = await ensureStudent(studentId);

  const category = CATEGORY_BY_RESOURCE[resource];

  if (!category) {
    throw fail("Unsupported student profile resource.", 400);
  }

  const documents = decorateStudentDocuments(
    await getCategoryDocuments(studentId, category),
    userId
  );

  const count = (predicate) =>
    documents.filter(predicate).length;

  const verified = (document) =>
    document.researchReviewStatus === "VERIFIED";

  const pending = (document) =>
    !document.researchReviewStatus ||
    ["NOT_REVIEWED", "PENDING"].includes(
      document.researchReviewStatus
    );

  const corrections = (document) =>
    document.researchReviewStatus === "CORRECTIONS_REQUESTED";

  let stats;

  if (resource === "research") {
    stats = {
      totalSubmissions: documents.length,
      verified: count(verified),
      pendingReview: count(pending),
      correctionsRequested: count(corrections),
    };
  } else if (resource === "cocurricular") {
    stats = {
      totalActivities: documents.length,
      approved: count(verified),
      underReview: count(pending),
      correctionsRequested: count(corrections),
      drafts: 0,
      achievements: count(verified),
    };
  } else if (resource === "extra-curricular") {
    stats = {
      totalActivities: documents.length,
      approved: count(verified),
      underReview: count(pending),
      correctionsRequested: count(corrections),
      drafts: 0,
      achievements: count(verified),
    };
  } else if (resource === "awards-achievements") {
    stats = {
      totalAwards: documents.length,
      totalAchievements: documents.length,
      approved: count(verified),
      underReview: count(pending),
      correctionsRequested: count(corrections),
      documents: count((document) => Boolean(document.fileUrl)),
    };
  } else {
    stats = {
      totalCertificates: documents.length,
      approved: count(verified),
      underReview: count(pending),
      correctionsRequested: count(corrections),
    };
  }

  return {
    success: true,
    data: {
      student,
      mentor: student.mentor,
      stats,
      documents,
    },
  };
};

/* ==========================================================
   LIST DOCUMENTS
========================================================== */

const listDocuments = async (studentId, filters = {}, userId) => {
  const student = await ensureStudent(studentId);

  const page = Math.max(1, Number(filters.page) || 1);

  const limit = Math.min(
    100,
    Math.max(1, Number(filters.limit) || 10)
  );

  const where = { studentId };

  if (filters.category) {
    where.category = filters.category;
  }

  if (filters.fileType) {
    where.fileType = filters.fileType;
  }

  if (filters.search) {
    where.OR = [
      {
        documentName: {
          contains: String(filters.search),
          mode: "insensitive",
        },
      },
      {
        description: {
          contains: String(filters.search),
          mode: "insensitive",
        },
      },
      {
        fileType: {
          contains: String(filters.search),
          mode: "insensitive",
        },
      },
    ];
  }

  const [rawDocuments, total] = await Promise.all([
    prisma.student_documents.findMany({
      where,
      orderBy: {
        uploadedAt: "desc",
      },
      skip: (page - 1) * limit,
      take: limit,
    }),

    prisma.student_documents.count({ where }),
  ]);

  const documents = decorateStudentDocuments(
    rawDocuments,
    userId
  );

  return {
    success: true,
    data: {
      student,
      mentor: student.mentor,
      documents,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  };
};

/* ==========================================================
   GET SINGLE DOCUMENT
========================================================== */

const getDocument = async (
  studentId,
  documentId,
  resource = "documents",
  userId
) => {
  await ensureStudent(studentId);

  const where = {
    id: documentId,
    studentId,
  };

  if (CATEGORY_BY_RESOURCE[resource]) {
    where.category = CATEGORY_BY_RESOURCE[resource];
  }

  const document = await prisma.student_documents.findFirst({
    where,
  });

  if (!document) {
    throw fail("Student document not found.", 404);
  }

  return {
    success: true,
    data: decorateStudentDocument(document, userId),
  };
};

/* ==========================================================
   REVIEW DOCUMENT
========================================================== */

const reviewDocument = async (
  studentId,
  documentId,
  resource,
  body = {},
  userId
) => {
  await ensureStudent(studentId);

  const category = CATEGORY_BY_RESOURCE[resource];

  if (!category) {
    throw fail("Unsupported review resource.", 400);
  }

  const expectedUpdatedAt = parseExpectedUpdatedAt(body.expectedUpdatedAt);

  const document = await prisma.student_documents.findFirst({
    where: {
      id: documentId,
      studentId,
      category,
    },
    select: {
      id: true,
      updatedAt: true,
    },
  });

  if (!document) {
    throw fail("Document not found for this student.", 404);
  }

  const status = String(body.status || "").toUpperCase();

  if (!["VERIFIED", "CORRECTIONS_REQUESTED"].includes(status)) {
    throw fail(
      "Review status must be VERIFIED or CORRECTIONS_REQUESTED.",
      400
    );
  }

  const mentorRemark =
    String(body.mentorRemark || "").trim() || null;

  if (status === "CORRECTIONS_REQUESTED" && !mentorRemark) {
    throw fail(
      "A remark is required when requesting corrections.",
      400
    );
  }

  const nextUpdatedAt = nextDocumentUpdatedAt(expectedUpdatedAt);

  const result = await prisma.student_documents.updateMany({
    where: {
      id: documentId,
      studentId,
      category,
      updatedAt: expectedUpdatedAt,
    },
    data: {
      researchReviewStatus: status,

      // Admin identity is not a teacher foreign key.
      // Do not misattribute this review to a mentor.
      reviewedByTeacherId: null,

      reviewedAt: nextUpdatedAt,
      mentorRemark,
      updatedAt: nextUpdatedAt,
    },
  });

  if (result.count !== 1) {
    throw fail(
      "This document was modified since you opened it. Please refresh and review the latest version.",
      409
    );
  }

  const updated = await prisma.student_documents.findFirst({
    where: {
      id: documentId,
      studentId,
      category,
    },
  });

  return {
    success: true,
    message:
      status === "VERIFIED"
        ? "Record verified successfully."
        : "Corrections requested successfully.",
    data: decorateStudentDocument(updated, userId),
  };
};

/* ==========================================================
   DOCUMENTS DASHBOARD
========================================================== */

const getDocumentsDashboard = async (studentId, userId) => {
  const student = await ensureStudent(studentId);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const [
    totalDocuments,
    recentlyAdded,
    groupedCategories,
    rawLatestDocuments,
  ] = await Promise.all([
    prisma.student_documents.count({
      where: { studentId },
    }),

    prisma.student_documents.count({
      where: {
        studentId,
        uploadedAt: {
          gte: sevenDaysAgo,
        },
      },
    }),

    prisma.student_documents.groupBy({
      by: ["category"],
      where: { studentId },
      _count: {
        _all: true,
      },
    }),

    prisma.student_documents.findMany({
      where: { studentId },
      orderBy: {
        uploadedAt: "desc",
      },
      take: 6,
    }),
  ]);

  const latestDocuments = decorateStudentDocuments(
    rawLatestDocuments,
    userId
  );

  const categories = groupedCategories.map((item) => ({
    category: item.category,
    count: item._count._all,
  }));

  const stats = {
    totalDocuments,
    totalCategories: categories.length,
    recentlyAdded,
    totalFiles: totalDocuments,
  };

  return {
    success: true,
    data: {
      student,
      mentor: student.mentor,
      stats,
      categories,
      documents: latestDocuments,
      availableCategories: [
        "ACADEMICS",
        "CERTIFICATES",
        "INTERNSHIPS",
        "PROJECTS",
        "RESEARCH",
        "CO_CURRICULAR",
        "EXTRA_CURRICULAR",
        "AWARDS",
        "PERSONAL",
        "OTHER",
      ],
    },
  };
};

/* ==========================================================
   ATTENDANCE
========================================================== */

const getAttendance = async (studentId, semesterValue) => {
  const student = await ensureStudent(studentId);

  const semester = Number(
    semesterValue ||
      String(student.semester || "").match(/\d+/)?.[0] ||
      1
  );

  if (
    !Number.isInteger(semester) ||
    semester < 1 ||
    semester > 8
  ) {
    throw fail("Semester must be between 1 and 8.", 400);
  }

  const academicSemester = await prisma.academic_semesters.findUnique({
    where: {
      studentId_semesterNumber: {
        studentId,
        semesterNumber: semester,
      },
    },
    include: {
      subjects: {
        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  const raw = academicSemester?.subjects || [];

  const subjects = raw.map((subject) => {
    const held = Number(subject.classesHeld || 0);
    const attended = Number(subject.classesAttended || 0);

    const percentage =
      held > 0
        ? Number(((attended / held) * 100).toFixed(2))
        : Number(subject.attendance || 0);

    return {
      id: subject.id,
      courseCode: subject.courseCode,
      subjectName: subject.courseName,
      credits: Number(subject.credits || 0),
      classesHeld: held,
      classesAttended: attended,
      percentage,
      storedAttendance: subject.attendance ?? null,
    };
  });

  const classesHeld = subjects.reduce(
    (total, item) => total + item.classesHeld,
    0
  );

  const classesAttended = subjects.reduce(
    (total, item) => total + item.classesAttended,
    0
  );

  const stored = subjects.filter(
    (item) => item.storedAttendance != null
  );

  const percentage = classesHeld
    ? Number(
        ((classesAttended / classesHeld) * 100).toFixed(2)
      )
    : stored.length
      ? Number(
          (
            stored.reduce(
              (total, item) =>
                total + Number(item.storedAttendance),
              0
            ) / stored.length
          ).toFixed(2)
        )
      : Number(student.overallAttendance || 0);

  return {
    semester,
    semesterExists: Boolean(academicSemester),
    currentSemester: Number(
      String(student.semester || "").match(/\d+/)?.[0] || 1
    ),
    hasAttendance: subjects.some(
      (item) =>
        item.classesHeld > 0 ||
        item.storedAttendance != null
    ),
    student,
    mentor: student.mentor,
    academicYear: academicSemester?.academic_years || null,
    term: null,
    subjects,
    summary: {
      classesHeld,
      classesAttended,
      percentage,
    },
  };
};

/* ==========================================================
   ACADEMICS
========================================================== */

const getAcademics = async (studentId) => {
  const student = await ensureStudent(studentId);

  const records = await prisma.academic_semesters.findMany({
    where: { studentId },
    orderBy: {
      semesterNumber: "asc",
    },
    include: {
      subjects: MARKS_CARD_SUBJECTS,
    },
  });

  const backlogs = await prisma.academic_backlogs.findMany({
    where: { studentId },
    orderBy: [
      { status: "asc" },
      { semesterNumber: "asc" },
    ],
  });

  return {
    success: true,
    data: {
      student,
      mentor: student.mentor,
      semesters: records.map((record) => hideOldSgpa(student, record)),
      backlogs,
      overall: {
        currentCGPA: student.currentCGPA,
        oldSemesters: student.oldSemesters,
        totalCredits: student.totalCredits,
        overallAttendance: student.overallAttendance,
        academicStanding: student.academicStanding,
      },
    },
  };
};

/* ==========================================================
   ACADEMIC SEMESTER
========================================================== */

const getAcademicSemester = async (
  studentId,
  semesterValue
) => {
  const owner = await ensureStudent(studentId);

  const semesterNumber = Number(semesterValue);

  if (
    !Number.isInteger(semesterNumber) ||
    semesterNumber < 1 ||
    semesterNumber > 8
  ) {
    throw fail(
      "Semester number must be between 1 and 8.",
      400
    );
  }

  const record = await prisma.academic_semesters.findUnique({
    where: {
      studentId_semesterNumber: {
        studentId,
        semesterNumber,
      },
    },
    include: {
      subjects: MARKS_CARD_SUBJECTS,
    },
  });

  if (!record) {
    const student = await getStudent(studentId);

    const currentSemester = Number(
      String(student.semester || "").match(/\d+/)?.[0] || 1
    );

    return {
      id: null,
      studentId,
      semesterNumber,
      status:
        semesterNumber === currentSemester
          ? "CURRENT"
          : semesterNumber < currentSemester
            ? "NO_RECORD"
            : "LOCKED",
      sgpa: null,
      totalCredits: 0,
      creditsEarned: 0,
      backlogs: 0,
      subjects: [],
    };
  }

  return hideOldSgpa(owner, record);
};

/* ==========================================================
   MEETINGS
========================================================== */

const getMeetings = async (studentId) => {
  await ensureStudent(studentId);

  const meetings = await prisma.mentor_meetings.findMany({
    where: { studentId },
    include: {
      students: {
        select: {
          id: true,
          fullName: true,
          registerNumber: true,
        },
      },
      teachers: {
        select: {
          id: true,
          fullName: true,
          employeeCode: true,
          email: true,
        },
      },
      mentor_meeting_notes: true,
      mentor_meeting_discussion_points: {
        orderBy: {
          position: "asc",
        },
      },
      mentor_meeting_feedback: true,
    },
    orderBy: {
      startAt: "desc",
    },
  });

  return {
    success: true,
    data: meetings,
  };
};

/* ==========================================================
   INTERNSHIPS
========================================================== */

const getInternships = async (studentId, userId) => {
  const student = await ensureStudent(studentId);

  const rawInternships = await prisma.student_internships.findMany({
    where: { studentId },
    include: {
      internship_documents: true,
      internship_reviews: {
        include: {
          reviewer: true,
        },
        orderBy: {
          reviewedAt: "desc",
        },
      },
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const internships = decorateInternships(
    rawInternships,
    userId
  );

  return {
    success: true,
    data: {
      student,
      internships,

      current: internships.filter(
        (item) =>
          !["COMPLETED", "CANCELLED"].includes(item.status)
      ),

      history: internships.filter(
        (item) =>
          ["COMPLETED", "CANCELLED"].includes(item.status)
      ),

      pendingVerifications: internships.filter(
        (item) =>
          [
            "PENDING",
            "PENDING_INITIAL_VERIFICATION",
            "PENDING_COMPLETION_VERIFICATION",
          ].includes(item.verificationStatus) ||
          item.completionVerificationStatus === "PENDING"
      ),
    },
  };
};

/* ==========================================================
   INTERNSHIP QUEUE
========================================================== */

const getInternshipQueue = async (
  studentId,
  stage,
  userId
) => {
  const result = await getInternships(studentId, userId);
  const all = result.data.internships;

  return {
    success: true,
    data: all.filter((item) =>
      stage === "initial"
        ? item.status === "PENDING_INITIAL_VERIFICATION" &&
          item.verificationStatus === "PENDING"
        : item.status === "PENDING_COMPLETION_VERIFICATION" &&
          item.verificationStatus === "APPROVED" &&
          item.completionVerificationStatus === "PENDING"
    ),
  };
};

/* ==========================================================
   GET INTERNSHIP BY ID
========================================================== */

const getInternshipById = async (internshipId, userId) => {
  const internship = await prisma.student_internships.findUnique({
    where: {
      id: internshipId,
    },
    include: {
      student: true,
      internship_documents: true,
      internship_reviews: {
        include: {
          reviewer: true,
        },
        orderBy: {
          reviewedAt: "desc",
        },
      },
    },
  });

  if (!internship) {
    throw fail("Internship not found.", 404);
  }

  return {
    success: true,
    data: decorateInternship(internship, userId),
  };
};

/* ==========================================================
   REVIEW INTERNSHIP
========================================================== */

const INTERNSHIP_COMPLETION_DOCS = [
  "COMPLETION_CERTIFICATE",
  "COMPLETION_LETTER",
  "FINAL_REPORT",
];

const getMissingInternshipDocuments = (internship, requiredTypes, stage) => {
  const uploaded = new Set(
    (internship?.internship_documents || [])
      .filter((doc) => doc.submissionStage === stage)
      .map((doc) => doc.documentType)
  );
  return requiredTypes.filter((type) => !uploaded.has(type));
};

const reviewInternship = async (
  internshipId,
  stage,
  body = {},
  userId
) => {
  if (!["initial", "completion"].includes(stage)) {
    throw fail("Unsupported internship review stage.", 400);
  }

  const expectedUpdatedAt = parseExpectedUpdatedAt(body.expectedUpdatedAt);

  const decision = String(
    body.decision || ""
  ).toUpperCase();

  if (!["APPROVED", "REJECTED"].includes(decision)) {
    throw fail(
      "Decision must be APPROVED or REJECTED.",
      400
    );
  }

  if (
    decision === "REJECTED" &&
    !String(body.remarks || "").trim()
  ) {
    throw fail(
      "Remarks are required when rejecting an internship.",
      400
    );
  }

  const remarks =
    String(body.remarks || "").trim() || null;

  let validatedRating;
  if (stage === "completion" && decision === "APPROVED" && body.rating !== undefined && body.rating !== null && body.rating !== "") {
    const parsedRating = Number(body.rating);
    if (
      !Number.isFinite(parsedRating) ||
      parsedRating < 1 ||
      parsedRating > 5
    ) {
      throw fail("Rating must be a number between 1 and 5.", 400);
    }
    validatedRating = parsedRating;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.student_internships.findUnique({
      where: {
        id: internshipId,
      },
      include: {
        internship_documents: true,
      },
    });

    if (!existing) {
      throw fail("Internship not found.", 404);
    }

    const nextUpdatedAt = nextDocumentUpdatedAt(expectedUpdatedAt);
    const approved = decision === "APPROVED";

    if (stage === "completion") {
      if (
        existing.status !== "PENDING_COMPLETION_VERIFICATION" ||
        existing.completionVerificationStatus !== "PENDING" ||
        existing.verificationStatus !== "APPROVED"
      ) {
        throw fail(
          "This internship is not eligible for completion verification.",
          409
        );
      }

      const documentStage =
        existing.internshipType === "ALREADY_COMPLETED"
          ? "INITIAL"
          : "COMPLETION";
      const missingDocs = getMissingInternshipDocuments(
        existing,
        INTERNSHIP_COMPLETION_DOCS,
        documentStage
      );

      if (missingDocs.length > 0) {
        throw fail(
          `Required documents are missing: ${missingDocs.join(", ")}`,
          400
        );
      }

      const data = {
        completionVerificationStatus: decision,
        completionMentorRemark: remarks,
        completionVerifiedAt: nextUpdatedAt,
        updatedAt: nextUpdatedAt,
        ...(approved
          ? {
              status: "COMPLETED",
              ...(validatedRating !== undefined
                ? { rating: validatedRating }
                : {}),
            }
          : {
              status: "ONGOING",
            }),
      };

      const result = await tx.student_internships.updateMany({
        where: {
          id: internshipId,
          status: "PENDING_COMPLETION_VERIFICATION",
          verificationStatus: "APPROVED",
          completionVerificationStatus: "PENDING",
          updatedAt: expectedUpdatedAt,
        },
        data,
      });

      if (result.count !== 1) {
        throw fail(
          "This internship was modified since you opened it. Please refresh and review the latest version.",
          409
        );
      }
    } else {
      if (
        existing.status !== "PENDING_INITIAL_VERIFICATION" ||
        existing.verificationStatus !== "PENDING"
      ) {
        throw fail(
          "This internship is not awaiting initial verification.",
          409
        );
      }

      const requiredDocs =
        existing.internshipType === "ALREADY_COMPLETED"
          ? ["OFFER_LETTER", ...INTERNSHIP_COMPLETION_DOCS]
          : ["OFFER_LETTER"];
      const missingDocs = getMissingInternshipDocuments(
        existing,
        requiredDocs,
        "INITIAL"
      );

      if (missingDocs.length > 0) {
        throw fail(
          `Required documents are missing: ${missingDocs.join(", ")}`,
          400
        );
      }

      const isAlreadyCompleted =
        existing.internshipType === "ALREADY_COMPLETED";

      // F-035: keep rejected initial submissions in PENDING_INITIAL_VERIFICATION (never ONGOING).
      const data = approved
        ? {
            verificationStatus: "APPROVED",
            mentorRemark: remarks,
            verifiedAt: nextUpdatedAt,
            updatedAt: nextUpdatedAt,
            ...(isAlreadyCompleted
              ? {
                  status: "PENDING_COMPLETION_VERIFICATION",
                  completionVerificationStatus: "PENDING",
                  completionRequestedAt: nextUpdatedAt,
                }
              : {
                  status: "ONGOING",
                }),
          }
        : {
            status: "PENDING_INITIAL_VERIFICATION",
            verificationStatus: "REJECTED",
            mentorRemark: remarks,
            verifiedAt: nextUpdatedAt,
            updatedAt: nextUpdatedAt,
          };

      const result = await tx.student_internships.updateMany({
        where: {
          id: internshipId,
          status: "PENDING_INITIAL_VERIFICATION",
          verificationStatus: "PENDING",
          updatedAt: expectedUpdatedAt,
        },
        data,
      });

      if (result.count !== 1) {
        throw fail(
          "This internship was modified since you opened it. Please refresh and review the latest version.",
          409
        );
      }
    }

    return tx.student_internships.findUnique({
      where: {
        id: internshipId,
      },
      include: {
        internship_documents: true,
      },
    });
  });

  return {
    success: true,
    message: "Internship review saved.",
    data: decorateInternship(updated, userId),
  };
};

/* ==========================================================
   EXPORTS
========================================================== */

export default {
  getStudent,
  getDashboard,
  getDocumentsDashboard,
  listDocuments,
  getDocument,
  reviewDocument,

  getAttendance,
  getAcademics,
  getAcademicSemester,
  getMeetings,

  getInternships,
  getInternshipQueue,
  getInternshipById,
  reviewInternship,
};