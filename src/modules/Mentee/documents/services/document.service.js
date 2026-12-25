import { randomUUID } from "node:crypto";

import prisma from "../../../../config/prisma.hod.js";

import {
  uploadLocalFile,
  deleteLocalFile,
} from "../../../../utils/localStorage.js";

import { createFileAccessToken } from "../../../../utils/fileAccessToken.js";
import ApiError from "../../../../utils/ApiError.js";
import {
  METADATA_FIELDS_BY_CATEGORY,
  DATE_METADATA_FIELDS,
  getIncompatibleMetadataClearData,
  hasMaterialDocumentChange,
  nextDocumentUpdatedAt,
  validateCategoryDocumentContent,
} from "../../../../utils/documentRevision.js";

const DELETABLE_REVIEW_STATUSES = [
  "NOT_REVIEWED",
  "PENDING",
  "PENDING_REVIEW",
  "UNDER_REVIEW",
  "SUBMITTED",
  "DRAFT",
  "REJECTED",
  "CORRECTIONS_REQUESTED",
];

class DocumentService {
  // ==========================================================
  // CATEGORY FOLDER MAP
  // ==========================================================

  getFolder(category) {
    const folderMap = {
      ACADEMICS: "academics",
      CERTIFICATES: "certificates",
      INTERNSHIPS: "internships",
      PROJECTS: "projects",
      RESEARCH: "research",
      CO_CURRICULAR: "co-curricular",
      EXTRA_CURRICULAR: "extra-curricular",
      AWARDS: "awards",
      PERSONAL: "personal",
      OTHER: "other",
    };

    return folderMap[category] ?? "other";
  }

  // ==========================================================
  // AWARDS / CERTIFICATES METADATA (G3-04)
  // Only the fields that belong to the category are kept;
  // "" clears a field; undefined leaves it unchanged.
  // ==========================================================

  pickMetadata(category, body = {}) {
    const data = {};

    for (const field of METADATA_FIELDS_BY_CATEGORY[category] || []) {
      const value = body[field];
      if (value === undefined) continue;
      const text = typeof value === "string" ? value.trim() : value;
      if (!text) {
        data[field] = null;
      } else if (DATE_METADATA_FIELDS.has(field)) {
        data[field] = new Date(`${text}T00:00:00Z`);
      } else {
        data[field] = text;
      }
    }

    return data;
  }

  // ==========================================================
  // STORAGE IDENTIFICATION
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
  // CLEANUP LOCAL FILE
  // ==========================================================

  async cleanupStoredFile(storageKey) {
    if (!storageKey) return;

    if (!this.isLocalFile(storageKey)) {
      console.warn(
        "Skipped cleanup: invalid local document storage key."
      );
      return;
    }

    await deleteLocalFile(storageKey);
  }

  // ==========================================================
  // GENERATE PRIVATE FILE URL
  // ==========================================================

  decorateDocument(document, userId) {
    if (!document) return document;

    const storageKey = document.cloudinaryPublicId;

    // Only local VPS storage keys are supported.
    // Do not expose legacy or unsupported external URLs.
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
  // GET STUDENT BY USER ACCOUNT
  // ==========================================================

  async getStudent(userId) {
    const student = await prisma.students.findUnique({
      where: {
        userAccountId: userId,
      },
      select: {
        id: true,
        userAccountId: true,
      },
    });

    if (!student) {
      throw new ApiError(404, "Student profile not found.");
    }

    return student;
  }

  // ==========================================================
  // UPLOAD DOCUMENT
  // ==========================================================

  async uploadDocument(userId, body, file) {
    const {
      documentName,
      category,
      description,
    } = body;

    if (!file) {
      throw new ApiError(400, "Please upload a document.");
    }

    if (!category) {
      throw new ApiError(400, "Document category is required.");
    }

    const student = await this.getStudent(userId);
    const folder = this.getFolder(category);

    const uploadedFile = await uploadLocalFile(
      file,
      "documents",
      [student.id, folder]
    );

    const now = new Date();

    try {
      const document = await prisma.student_documents.create({
        data: {
          id: randomUUID(),
          studentId: student.id,
          documentName,
          category,
          description: description || null,
          ...this.pickMetadata(category, body),
          fileType: uploadedFile.fileType,
          fileSize: uploadedFile.fileSize,
          resourceType: uploadedFile.resourceType,

          // Existing database column stores the VPS storage key.
          cloudinaryPublicId: uploadedFile.storageKey,

          fileUrl: null,
          uploadedAt: now,
          updatedAt: now,
        },
      });

      return {
        success: true,
        message: "Document uploaded successfully.",
        data: this.decorateDocument(document, userId),
      };
    } catch (error) {
      if (uploadedFile?.storageKey) {
        try {
          await this.cleanupStoredFile(
            uploadedFile.storageKey
          );
        } catch (cleanupError) {
          console.error(
            "Failed to clean up local file after database creation failure:",
            cleanupError
          );
        }
      }

      throw error;
    }
  }

  // ==========================================================
  // GET DOCUMENT DASHBOARD
  // ==========================================================

  async getDashboard(userId, category = null) {
    const student = await this.getStudent(userId);

    const documentWhere = {
      studentId: student.id,
    };

    if (category) {
      documentWhere.category = category;
    }

    const documents = await prisma.student_documents.findMany({
      where: documentWhere,
      orderBy: {
        uploadedAt: "desc",
      },
    });

    const categoryCounts = await prisma.student_documents.groupBy({
      by: ["category"],
      where: documentWhere,
      _count: {
        category: true,
      },
    });

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentlyAdded = documents.filter((document) => {
      return new Date(document.uploadedAt) >= sevenDaysAgo;
    }).length;

    const stats = {
      totalDocuments: documents.length,
      totalCategories: categoryCounts.length,
      recentlyAdded,
      totalFiles: documents.length,
    };

    return {
      success: true,
      data: {
        stats,

        categories: categoryCounts.map((item) => ({
          category: item.category,
          count: item._count.category,
        })),

        documents: documents.map((document) =>
          this.decorateDocument(document, userId)
        ),
      },
    };
  }

  // ==========================================================
  // GET SINGLE DOCUMENT
  // ==========================================================

  async getDocumentById(userId, documentId) {
    const student = await this.getStudent(userId);

    const document = await prisma.student_documents.findFirst({
      where: {
        id: documentId,
        studentId: student.id,
      },
    });

    if (!document) {
      throw new ApiError(404, "Document not found.");
    }

    const responseDocument = {
      id: document.id,
      studentId: document.studentId,
      documentName: document.documentName,
      category: document.category,
      description: document.description,
      fileType: document.fileType,
      fileSize: document.fileSize,
      resourceType: document.resourceType,
      cloudinaryPublicId: document.cloudinaryPublicId,
      fileUrl: document.fileUrl,
      uploadedAt: document.uploadedAt,
      updatedAt: document.updatedAt,

      researchReviewStatus: document.researchReviewStatus,
      reviewedByTeacherId: document.reviewedByTeacherId,
      reviewedAt: document.reviewedAt,
      mentorRemark: document.mentorRemark,

      achievementLevel: document.achievementLevel,
      achievementDate: document.achievementDate,
      organization: document.organization,
      certificateType: document.certificateType,
      issueDate: document.issueDate,
      issuedBy: document.issuedBy,
    };

    return {
      success: true,
      data: this.decorateDocument(
        responseDocument,
        userId
      ),
    };
  }

  // ==========================================================
  // UPDATE / REPLACE DOCUMENT
  // ==========================================================

  async updateDocument(userId, documentId, body, file) {
    const {
      documentName,
      category,
      description,
    } = body;

    const student = await this.getStudent(userId);

    const existingDocument = await prisma.student_documents.findFirst({
      where: {
        id: documentId,
        studentId: student.id,
      },
    });

    if (!existingDocument) {
      throw new ApiError(404, "Document not found.");
    }

    const newCategory = category ?? existingDocument.category;
    const categoryChanged = newCategory !== existingDocument.category;
    const hasReplacementFile = Boolean(file);

    // ========================================================
    // BUILD PROPOSED UPDATE DATA
    // ========================================================

    const proposedUpdate = {};

    if (documentName !== undefined) {
      proposedUpdate.documentName =
        typeof documentName === "string" ? documentName.trim() : documentName;
    }

    if (category !== undefined) {
      proposedUpdate.category = category;
    }

    if (description !== undefined) {
      const normalizedDescription =
        typeof description === "string" ? description.trim() : description;
      proposedUpdate.description = normalizedDescription || null;
    }

    Object.assign(proposedUpdate, this.pickMetadata(newCategory, body));

    if (categoryChanged) {
      Object.assign(
        proposedUpdate,
        getIncompatibleMetadataClearData(newCategory),
      );
    }

    // Shared F-012 / F-013 change detector: covers metadata, text, category, and file.
    const hasMaterialChange = hasMaterialDocumentChange(
      existingDocument,
      proposedUpdate,
      {
        hasReplacementFile,
        nextCategory: newCategory,
      },
    );

    // Preserve existing review state and revision timestamp on genuine no-op saves.
    if (!hasMaterialChange) {
      return {
        success: true,
        message: "Document updated successfully.",
        data: this.decorateDocument(existingDocument, userId),
      };
    }

    // RA-04: validate merged target category name/description rules on recategorization or content edits.
    const mergedName =
      proposedUpdate.documentName !== undefined
        ? proposedUpdate.documentName
        : existingDocument.documentName;
    const mergedDescription =
      proposedUpdate.description !== undefined
        ? proposedUpdate.description
        : existingDocument.description;
    if (
      categoryChanged ||
      proposedUpdate.documentName !== undefined ||
      proposedUpdate.description !== undefined
    ) {
      validateCategoryDocumentContent(
        newCategory,
        mergedName,
        mergedDescription,
      );
    }

    const nextUpdatedAt = nextDocumentUpdatedAt(existingDocument.updatedAt);
    const updateData = {
      ...proposedUpdate,
      updatedAt: nextUpdatedAt,
    };

    // ========================================================
    // UPLOAD REPLACEMENT FILE TO LOCAL STORAGE
    // ========================================================

    let uploadedFile = null;

    if (file) {
      const folder = this.getFolder(newCategory);

      uploadedFile = await uploadLocalFile(
        file,
        "documents",
        [student.id, folder]
      );

      updateData.fileType = uploadedFile.fileType;
      updateData.fileSize = uploadedFile.fileSize;
      updateData.resourceType = uploadedFile.resourceType;

      // Existing database column stores the VPS storage key.
      updateData.cloudinaryPublicId = uploadedFile.storageKey;

      updateData.fileUrl = null;
      updateData.uploadedAt = nextUpdatedAt;
    }

    // ========================================================
    // RESET REVIEW AFTER ANY MATERIAL CHANGE (F-012 / F-013)
    // ========================================================

    updateData.researchReviewStatus = "NOT_REVIEWED";
    updateData.reviewedByTeacherId = null;
    updateData.reviewedAt = null;
    updateData.mentorRemark = null;

    // ========================================================
    // GUARDED DATABASE UPDATE
    // ========================================================

    let updatedDocument;

    try {
      const result = await prisma.student_documents.updateMany({
        where: {
          id: documentId,
          studentId: student.id,
          category: existingDocument.category,
          updatedAt: existingDocument.updatedAt,
        },
        data: updateData,
      });

      if (result.count !== 1) {
        throw new ApiError(
          409,
          "This document was modified concurrently. Please refresh and try again.",
        );
      }

      updatedDocument = await prisma.student_documents.findFirst({
        where: {
          id: documentId,
          studentId: student.id,
        },
      });
    } catch (error) {
      if (uploadedFile?.storageKey) {
        try {
          await this.cleanupStoredFile(
            uploadedFile.storageKey
          );
        } catch (cleanupError) {
          console.error(
            "Failed to clean up replacement upload after database failure:",
            cleanupError
          );
        }
      }

      throw error;
    }

    // ========================================================
    // DELETE OLD LOCAL FILE AFTER DATABASE SUCCESS
    // ========================================================

    if (
      uploadedFile &&
      existingDocument.cloudinaryPublicId
    ) {
      try {
        await this.cleanupStoredFile(
          existingDocument.cloudinaryPublicId
        );
      } catch (cleanupError) {
        console.error(
          "Failed to delete old document after replacement:",
          cleanupError
        );
      }
    }

    // ========================================================
    // RESPONSE MESSAGE
    // ========================================================

    const messageByCategory = {
      CERTIFICATES: "Certificate resubmitted successfully for mentor review.",
      RESEARCH: "Research document resubmitted successfully for mentor review.",
      CO_CURRICULAR: "Co-Curricular activity resubmitted successfully for mentor review.",
      EXTRA_CURRICULAR: "Extra-Curricular activity resubmitted successfully for mentor review.",
      AWARDS: "Award document resubmitted successfully for mentor review.",
    };

    const message =
      hasReplacementFile && !categoryChanged
        ? messageByCategory[newCategory] || "Document updated successfully."
        : "Document updated successfully. Please submit it for review if verification is required.";

    return {
      success: true,
      message,
      data: this.decorateDocument(
        updatedDocument,
        userId
      ),
    };
  }

  // ==========================================================
  // DELETE DOCUMENT
  // ==========================================================

  async deleteDocument(userId, documentId) {
    const student = await this.getStudent(userId);

    const existingDocument = await prisma.student_documents.findFirst({
      where: {
        id: documentId,
        studentId: student.id,
      },
    });

    if (!existingDocument) {
      throw new ApiError(404, "Document not found.");
    }

    // Enforce deletion against current review state atomically across ALL categories (F-014).
    const result = await prisma.student_documents.deleteMany({
      where: {
        id: documentId,
        studentId: student.id,
        category: existingDocument.category,
        researchReviewStatus: {
          in: DELETABLE_REVIEW_STATUSES,
        },
      },
    });

    if (result.count !== 1) {
      throw new ApiError(
        409,
        "This document can no longer be deleted at its current verification stage.",
      );
    }

    if (existingDocument.cloudinaryPublicId) {
      try {
        await this.cleanupStoredFile(
          existingDocument.cloudinaryPublicId
        );
      } catch (cleanupError) {
        console.error(
          "Failed to clean up deleted document storage:",
          cleanupError
        );
      }
    }

    return {
      success: true,
      message: "Document deleted successfully.",
    };
  }
}

export default new DocumentService();