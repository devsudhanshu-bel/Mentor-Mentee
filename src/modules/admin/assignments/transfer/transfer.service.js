import hodPrisma from "../../../../config/prisma.hod.js";
import ApiError from "../../../../utils/ApiError.js";

import crypto from "crypto";

const mapTransferTransactionError = (error) => {
  if (error?.code === "P2034") {
    return new ApiError(
      409,
      "This mentor assignment or transfer request was modified concurrently. Please refresh and try again.",
    );
  }
  return error;
};

class TransferService {
  // ============================================================
  // GET TRANSFER REQUESTS
  // ============================================================

  async getTransferRequests({ termId, status, search }) {
    const where = {
      // Only mentor-initiated requests should appear
      requestSource: "TEACHER",
    };

    if (termId) {
      where.termId = termId;
    }

    if (status) {
      if (!["PENDING", "APPROVED", "REJECTED", "CANCELLED"].includes(status)) {
        throw new ApiError(400, "Invalid transfer request status");
      }
      where.status = status;
    }

    if (search?.trim()) {
      const value = search.trim();

      where.students = {
        OR: [
          {
            registerNumber: {
              contains: value,
              mode: "insensitive",
            },
          },
          {
            fullName: {
              contains: value,
              mode: "insensitive",
            },
          },
        ],
      };
    }

    const requests = await hodPrisma.mentor_transfer_requests.findMany({
      where,

      include: {
        students: {
          select: {
            id: true,
            registerNumber: true,
            fullName: true,
            email: true,
            semester: true,
            section: true,

            departments: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },

        teachers_mentor_transfer_requests_currentMentorIdToteachers: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,

            departments_teachers_departmentIdTodepartments: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },

        teachers_mentor_transfer_requests_requestedMentorIdToteachers: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,

            departments_teachers_departmentIdTodepartments: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },

        teachers_mentor_transfer_requests_initiatedByTeacherIdToteachers: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    return requests;
  }

  // ============================================================
  // GET STUDENT TRANSFER DETAILS
  // ============================================================

  async getStudentTransferDetails(registerNumber) {
    const value = registerNumber?.trim();

    if (!value) {
      throw new ApiError(400, "Student register number is required");
    }

    // ----------------------------------------------------------
    // Resolve REGISTER NUMBER → students.id
    // ----------------------------------------------------------

    const student = await hodPrisma.students.findUnique({
      where: {
        registerNumber: value,
      },

      select: {
        id: true,
        registerNumber: true,
        fullName: true,
        email: true,
        phone: true,
        semester: true,
        section: true,
        status: true,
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

    // ----------------------------------------------------------
    // IMPORTANT:
    // Non-existent student = 404
    // ----------------------------------------------------------

    if (!student) {
      throw new ApiError(404, "Student not found.");
    }

    // ----------------------------------------------------------
    // Find current ACTIVE assignment
    // ----------------------------------------------------------

    const currentAssignment = await hodPrisma.mentor_assignments.findFirst({
      where: {
        studentId: student.id,
        status: "ACTIVE",
      },

      orderBy: {
        assignedAt: "desc",
      },

      select: {
        id: true,
        termId: true,
        assignedAt: true,

        teachers: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            email: true,
            maxMentees: true,

            departments_teachers_departmentIdTodepartments: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },
      },
    });

    return {
      id: student.id,

      registerNumber: student.registerNumber,

      fullName: student.fullName,

      email: student.email,

      phone: student.phone,

      semester: student.semester,

      section: student.section,

      status: student.status,

      department: student.departments,

      currentMentor: currentAssignment?.teachers || null,

      currentMentorId: currentAssignment?.teachers?.id || null,

      currentAssignmentId: currentAssignment?.id || null,

      termId: currentAssignment?.termId || null,
    };
  }

  // ============================================================
  // APPROVE TRANSFER REQUEST
  // ============================================================

  async approveTransferRequest({ requestId, reviewedBy }) {
    if (!reviewedBy) {
      throw new ApiError(401, "Reviewer information is missing");
    }

    try {
      const result = await hodPrisma.$transaction(
        async (tx) => {
          const request = await tx.mentor_transfer_requests.findUnique({
            where: {
              id: requestId,
            },
          });

          if (!request) {
            throw new ApiError(404, "Transfer request not found");
          }

          if (request.status !== "PENDING") {
            throw new ApiError(
              400,
              `Transfer request is already ${request.status.toLowerCase()}`,
            );
          }

          if (!request.requestedMentorId) {
            throw new ApiError(400, "Requested mentor is missing");
          }

          const requestedMentor = await tx.teachers.findUnique({
            where: {
              id: request.requestedMentorId,
            },
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              maxMentees: true,
              isActive: true,
            },
          });

          if (!requestedMentor) {
            throw new ApiError(404, "Requested mentor not found");
          }

          if (!requestedMentor.isActive) {
            throw new ApiError(400, "Requested mentor is inactive");
          }

          const activeCount = await tx.mentor_assignments.count({
            where: {
              teacherId: requestedMentor.id,
              termId: request.termId,
              status: "ACTIVE",
            },
          });

          if (activeCount >= requestedMentor.maxMentees) {
            throw new ApiError(
              409,
              "Requested mentor has reached maximum mentee capacity",
            );
          }

          const now = new Date();
          const currentAssignment = await tx.mentor_assignments.findFirst({
            where: {
              studentId: request.studentId,
              termId: request.termId,
              status: "ACTIVE",
            },
          });

          if (
            request.currentMentorId &&
            (!currentAssignment ||
              currentAssignment.teacherId !== request.currentMentorId)
          ) {
            throw new ApiError(
              409,
              "The student's active mentor assignment has changed. Please refresh and review this transfer request.",
            );
          }

          if (
            currentAssignment &&
            currentAssignment.teacherId === request.requestedMentorId
          ) {
            throw new ApiError(
              400,
              "Student is already assigned to the requested mentor",
            );
          }

          if (currentAssignment) {
            const ended = await tx.mentor_assignments.updateMany({
              where: {
                id: currentAssignment.id,
                studentId: request.studentId,
                termId: request.termId,
                teacherId: currentAssignment.teacherId,
                status: "ACTIVE",
              },
              data: {
                status: "TRANSFERRED",
                endedAt: now,
                updatedAt: now,
              },
            });

            if (ended.count !== 1) {
              throw new ApiError(
                409,
                "The student's active mentor assignment was modified concurrently. Please refresh and try again.",
              );
            }
          }

          const claimedRequest = await tx.mentor_transfer_requests.updateMany({
            where: {
              id: request.id,
              status: "PENDING",
            },
            data: {
              status: "APPROVED",
              reviewedBy,
              reviewedAt: now,
              updatedAt: now,
            },
          });

          if (claimedRequest.count !== 1) {
            throw new ApiError(
              409,
              "Transfer request was already processed concurrently. Please refresh and try again.",
            );
          }

          const newAssignment = await tx.mentor_assignments.create({
            data: {
              id: crypto.randomUUID(),
              studentId: request.studentId,
              teacherId: request.requestedMentorId,
              termId: request.termId,
              status: "ACTIVE",
              assignedBy: reviewedBy,
              assignedAt: now,
              createdAt: now,
              updatedAt: now,
            },
          });

          const updatedRequest = await tx.mentor_transfer_requests.findUnique({
            where: {
              id: request.id,
            },
          });

          return {
            assignment: newAssignment,
            request: updatedRequest,
          };
        },
        { isolationLevel: "Serializable" },
      );

      return result;
    } catch (error) {
      throw mapTransferTransactionError(error);
    }
  }

  // ============================================================
  // REJECT TRANSFER REQUEST
  // ============================================================

  async rejectTransferRequest({ requestId, rejectionReason, reviewedBy }) {
    if (!reviewedBy) {
      throw new ApiError(401, "Reviewer information is missing");
    }

    try {
      const updatedRequest = await hodPrisma.$transaction(
        async (tx) => {
          const request = await tx.mentor_transfer_requests.findUnique({
            where: {
              id: requestId,
            },
          });

          if (!request) {
            throw new ApiError(404, "Transfer request not found");
          }

          if (request.status !== "PENDING") {
            throw new ApiError(
              400,
              `Transfer request is already ${request.status.toLowerCase()}`,
            );
          }

          const now = new Date();
          const claimed = await tx.mentor_transfer_requests.updateMany({
            where: {
              id: requestId,
              status: "PENDING",
            },
            data: {
              status: "REJECTED",
              reviewedBy,
              reviewedAt: now,
              rejectionReason:
                rejectionReason?.trim() ||
                "Transfer request rejected by administrator.",
              updatedAt: now,
            },
          });

          if (claimed.count !== 1) {
            throw new ApiError(
              409,
              "Transfer request was already processed concurrently. Please refresh and try again.",
            );
          }

          return tx.mentor_transfer_requests.findUnique({
            where: {
              id: requestId,
            },
          });
        },
        { isolationLevel: "Serializable" },
      );

      return updatedRequest;
    } catch (error) {
      throw mapTransferTransactionError(error);
    }
  }

  // ============================================================
  // ADMIN MANUAL STUDENT TRANSFER
  // ============================================================

  async manualStudentTransfer({
    registerNumber,
    requestedMentorId,
    reason,
    assignedBy,
  }) {
    // ----------------------------------------------------------
    // VALIDATION
    // ----------------------------------------------------------

    const value = typeof registerNumber === "string" ? registerNumber.trim() : "";

    if (!value) {
      throw new ApiError(400, "Student register number is required");
    }

    if (!requestedMentorId || typeof requestedMentorId !== "string") {
      throw new ApiError(400, "New mentor is required");
    }

    if (typeof reason !== "string" || !reason.trim()) {
      throw new ApiError(400, "Transfer reason / remark is required");
    }

    if (!assignedBy) {
      throw new ApiError(401, "Administrator information is missing");
    }

    const trimmedReason = reason.trim();

    // ----------------------------------------------------------
    // ATOMIC TRANSFER TRANSACTION
    // ----------------------------------------------------------

    try {
      return await hodPrisma.$transaction(
        async (tx) => {
          const student = await tx.students.findUnique({
            where: {
              registerNumber: value,
            },
            select: {
              id: true,
              registerNumber: true,
              fullName: true,
              departmentId: true,
            },
          });

          if (!student) {
            throw new ApiError(404, "Student not found.");
          }

          const currentAssignment = await tx.mentor_assignments.findFirst({
            where: {
              studentId: student.id,
              status: "ACTIVE",
            },
            orderBy: {
              assignedAt: "desc",
            },
            select: {
              id: true,
              teacherId: true,
              termId: true,
              teachers: {
                select: {
                  id: true,
                  fullName: true,
                },
              },
            },
          });

          if (!currentAssignment) {
            throw new ApiError(
              400,
              "Student does not have an active mentor assignment",
            );
          }

          if (currentAssignment.teacherId === requestedMentorId) {
            throw new ApiError(
              400,
              "Student is already assigned to the selected mentor",
            );
          }

          const newMentor = await tx.teachers.findUnique({
            where: {
              id: requestedMentorId,
            },
            select: {
              id: true,
              employeeCode: true,
              fullName: true,
              maxMentees: true,
              isActive: true,
              departmentId: true,
            },
          });

          if (!newMentor) {
            throw new ApiError(404, "New mentor not found");
          }

          if (!newMentor.isActive) {
            throw new ApiError(400, "Selected mentor is inactive");
          }

          const activeCount = await tx.mentor_assignments.count({
            where: {
              teacherId: requestedMentorId,
              termId: currentAssignment.termId,
              status: "ACTIVE",
            },
          });

          if (activeCount >= newMentor.maxMentees) {
            throw new ApiError(
              409,
              "Selected mentor has reached maximum mentee capacity",
            );
          }

          const now = new Date();

          // Conditionally end the exact old active assignment before creating a successor.
          const ended = await tx.mentor_assignments.updateMany({
            where: {
              id: currentAssignment.id,
              studentId: student.id,
              termId: currentAssignment.termId,
              teacherId: currentAssignment.teacherId,
              status: "ACTIVE",
            },
            data: {
              status: "TRANSFERRED",
              endedAt: now,
              updatedAt: now,
            },
          });

          if (ended.count !== 1) {
            throw new ApiError(
              409,
              "The student's active mentor assignment was modified concurrently. Please refresh and try again.",
            );
          }

          const newAssignment = await tx.mentor_assignments.create({
            data: {
              id: crypto.randomUUID(),
              studentId: student.id,
              teacherId: requestedMentorId,
              termId: currentAssignment.termId,
              status: "ACTIVE",
              assignedBy,
              assignedAt: now,
              createdAt: now,
              updatedAt: now,
            },
          });

          // Record Admin's manual-transfer remark as immediately APPROVED (IN_PERSON).
          const auditRecord = await tx.mentor_transfer_requests.create({
            data: {
              id: crypto.randomUUID(),
              studentId: student.id,
              currentMentorId: currentAssignment.teacherId,
              requestedMentorId,
              termId: currentAssignment.termId,
              requestSource: "IN_PERSON",
              initiatedByUserId: assignedBy,
              reason: trimmedReason,
              status: "APPROVED",
              reviewedBy: assignedBy,
              reviewedAt: now,
              createdAt: now,
              updatedAt: now,
            },
          });

          return {
            student: {
              id: student.id,
              registerNumber: student.registerNumber,
              fullName: student.fullName,
            },
            previousMentor: {
              id: currentAssignment.teacherId,
              name: currentAssignment.teachers?.fullName || "",
            },
            newMentor: {
              id: newMentor.id,
              employeeCode: newMentor.employeeCode,
              name: newMentor.fullName,
            },
            termId: currentAssignment.termId,
            reason: trimmedReason,
            assignmentId: newAssignment.id,
            transferRecordId: auditRecord.id,
          };
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      throw mapTransferTransactionError(error);
    }
  }
}

export default new TransferService();
