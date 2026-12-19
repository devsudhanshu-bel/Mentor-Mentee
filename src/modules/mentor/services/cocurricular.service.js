import prisma from "../../../config/prisma.hod.js";
import { createFileAccessToken } from "../../../utils/fileAccessToken.js";
import {
  parseExpectedUpdatedAt,
  nextDocumentUpdatedAt,
} from "../../../utils/documentRevision.js";

class MentorCoCurricularService {
  // ==========================================================
  // VALIDATE LOCAL DOCUMENT STORAGE KEY
  // ==========================================================

  isLocalFile(storageKey) {
    if (typeof storageKey !== "string") {
      return false;
    }

    if (!storageKey.startsWith("private/documents/")) {
      return false;
    }

    if (
      storageKey.includes("\\") ||
      storageKey.includes("\0")
    ) {
      return false;
    }

    const segments = storageKey.split("/");

    return (
      segments.length >= 3 &&
      segments.every(
        (segment) =>
          segment !== "" &&
          segment !== "." &&
          segment !== ".."
      )
    );
  }

  // ==========================================================
  // GENERATE SECURE DOCUMENT URL
  // ==========================================================

  decorateDocument(document, userId) {
    if (!document) return document;

    const storageKey = document.cloudinaryPublicId;

    if (!this.isLocalFile(storageKey)) {
      return {
        ...document,
        fileUrl: null,
      };
    }

    const token = createFileAccessToken({
      storageKey,
      recordType: "student_document",
      recordId: document.id,
      userId,
    });

    return {
      ...document,
      fileUrl: `/api/files/private?token=${encodeURIComponent(token)}`,
    };
  }

  // ==========================================================
  // GET ACTIVE MENTOR
  // ==========================================================

  async getMentor(userId) {
    const mentor = await prisma.teachers.findUnique({
      where: {
        userAccountId: userId,
      },
      select: {
        id: true,
        userAccountId: true,
        fullName: true,
        isActive: true,
      },
    });

    if (!mentor || !mentor.isActive) {
      const error = new Error("Active mentor profile not found.");
      error.statusCode = 403;
      throw error;
    }

    return mentor;
  }

  // ==========================================================
  // VERIFY ACTIVE STUDENT ASSIGNMENT (ACTIVE TERM REQUIRED)
  // ==========================================================

  async assertAssignedStudent(mentorId, studentId) {
    if (!studentId || typeof studentId !== "string") {
      const error = new Error("A valid student ID is required.");
      error.statusCode = 400;
      throw error;
    }

    const assignment = await prisma.mentor_assignments.findFirst({
      where: {
        teacherId: mentorId,
        studentId,
        status: "ACTIVE",
        academic_terms: {
          status: "ACTIVE",
        },
      },
      select: {
        id: true,
        studentId: true,
      },
    });

    if (!assignment) {
      const error = new Error(
        "You are not the active mentor of this student."
      );

      error.statusCode = 403;
      throw error;
    }

    return assignment;
  }

  // ==========================================================
  // GET STUDENT
  // ==========================================================

  async getStudent(studentId) {
    const student = await prisma.students.findUnique({
      where: {
        id: studentId,
      },
      select: {
        id: true,
        registerNumber: true,
        fullName: true,
        profileImage: true,
        programme: true,
        semester: true,
      },
    });

    if (!student) {
      const error = new Error("Student not found.");
      error.statusCode = 404;
      throw error;
    }

    return student;
  }

  // ==========================================================
  // GET CO-CURRICULAR DOCUMENTS
  // GET /api/mentor/students/:studentId/cocurricular
  // ==========================================================

  async getCoCurricularDocuments(userId, studentId) {
    const mentor = await this.getMentor(userId);

    const assignment = await this.assertAssignedStudent(
      mentor.id,
      studentId
    );

    const student = await this.getStudent(assignment.studentId);

    const documents = await prisma.student_documents.findMany({
      where: {
        studentId: assignment.studentId,
        category: "CO_CURRICULAR",
      },
      orderBy: {
        uploadedAt: "desc",
      },
    });

    return {
      success: true,
      data: {
        student,
        mentor: {
          id: mentor.id,
          fullName: mentor.fullName,
        },
        documents: documents.map((document) =>
          this.decorateDocument(document, userId)
        ),
      },
    };
  }

  // ==========================================================
  // GET CO-CURRICULAR DASHBOARD
  // ==========================================================

  async getDashboard(userId, studentId) {
    const result = await this.getCoCurricularDocuments(
      userId,
      studentId
    );

    const documents = result.data.documents;

    const stats = {
      totalActivities: documents.length,

      approved: documents.filter(
        (document) =>
          document.researchReviewStatus === "VERIFIED"
      ).length,

      underReview: documents.filter(
        (document) =>
          document.researchReviewStatus === "NOT_REVIEWED"
      ).length,

      correctionsRequested: documents.filter(
        (document) =>
          document.researchReviewStatus === "CORRECTIONS_REQUESTED"
      ).length,

      drafts: 0,

      achievements: documents.filter(
        (document) =>
          document.researchReviewStatus === "VERIFIED"
      ).length,
    };

    return {
      success: true,
      data: {
        student: result.data.student,
        mentor: result.data.mentor,
        stats,
        documents,
      },
    };
  }

  // ==========================================================
  // GET SINGLE CO-CURRICULAR DOCUMENT
  // ==========================================================

  async getDocumentById(userId, studentId, documentId) {
    const mentor = await this.getMentor(userId);

    const assignment = await this.assertAssignedStudent(
      mentor.id,
      studentId
    );

    const document = await prisma.student_documents.findFirst({
      where: {
        id: documentId,
        studentId: assignment.studentId,
        category: "CO_CURRICULAR",
      },
    });

    if (!document) {
      const error = new Error("Co-Curricular document not found.");
      error.statusCode = 404;
      throw error;
    }

    return {
      success: true,
      data: this.decorateDocument(document, userId),
    };
  }

  // ==========================================================
  // REVIEW CO-CURRICULAR DOCUMENT
  // ==========================================================

  async reviewDocument(userId, studentId, documentId, body) {
    const mentor = await this.getMentor(userId);

    const assignment = await this.assertAssignedStudent(
      mentor.id,
      studentId
    );

    const expectedUpdatedAt = parseExpectedUpdatedAt(body?.expectedUpdatedAt);

    const document = await prisma.student_documents.findFirst({
      where: {
        id: documentId,
        studentId: assignment.studentId,
        category: "CO_CURRICULAR",
      },
      select: {
        id: true,
        updatedAt: true,
      },
    });

    if (!document) {
      const error = new Error("Co-Curricular document not found.");
      error.statusCode = 404;
      throw error;
    }

    const { status, mentorRemark } = body;

    const allowedStatuses = [
      "VERIFIED",
      "CORRECTIONS_REQUESTED",
    ];

    if (!allowedStatuses.includes(status)) {
      const error = new Error(
        "Invalid Co-Curricular review status."
      );

      error.statusCode = 400;
      throw error;
    }

    const normalizedRemark =
      typeof mentorRemark === "string"
        ? mentorRemark.trim() || null
        : null;

    if (
      status === "CORRECTIONS_REQUESTED" &&
      !normalizedRemark
    ) {
      const error = new Error(
        "A remark is required when requesting corrections."
      );

      error.statusCode = 400;
      throw error;
    }

    // Recheck active mentor + active term authorization before committing decision.
    await this.assertAssignedStudent(mentor.id, assignment.studentId);

    const nextUpdatedAt = nextDocumentUpdatedAt(expectedUpdatedAt);

    const result = await prisma.student_documents.updateMany({
      where: {
        id: documentId,
        studentId: assignment.studentId,
        category: "CO_CURRICULAR",
        updatedAt: expectedUpdatedAt,
      },
      data: {
        researchReviewStatus: status,
        reviewedByTeacherId: mentor.id,
        reviewedAt: nextUpdatedAt,
        mentorRemark: normalizedRemark,
        updatedAt: nextUpdatedAt,
      },
    });

    if (result.count !== 1) {
      const error = new Error(
        "This Co-Curricular activity was modified since you opened it. Please refresh and review the latest version."
      );
      error.statusCode = 409;
      throw error;
    }

    const updatedDocument = await prisma.student_documents.findFirst({
      where: {
        id: documentId,
        studentId: assignment.studentId,
        category: "CO_CURRICULAR",
      },
    });

    return {
      success: true,
      message:
        status === "VERIFIED"
          ? "Co-Curricular activity approved successfully."
          : "Corrections requested successfully.",
      data: this.decorateDocument(updatedDocument, userId),
    };
  }
}

export default new MentorCoCurricularService();
