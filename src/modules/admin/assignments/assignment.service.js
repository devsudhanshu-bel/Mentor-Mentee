import { readPdf } from "../../../utils/readPdf.js";
import { randomUUID } from "crypto";

import hodPrisma from "../../../config/prisma.hod.js";
import ApiError from "../../../utils/ApiError.js";

// ============================================================
// ASSIGNMENT SERVICE
// ============================================================

class AssignmentService {
  // ============================================================
  // GET ASSIGNMENT CONTEXT
  // ============================================================

  async getAssignmentContext({
    academicYear,
    academicYearId,
    termId,
    departmentId,
    semesterNumber,
    section,
  } = {}) {
    // ============================================================
    // 1. GET ALL ACADEMIC YEARS
    // ============================================================

    const academicYears = await hodPrisma.academic_years.findMany({
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        status: true,
      },
      orderBy: {
        startDate: "desc",
      },
    });

    // ============================================================
    // 2. RESOLVE ACADEMIC YEAR
    // ============================================================

    let resolvedAcademicYearId = academicYearId || null;

    if (!resolvedAcademicYearId && academicYear) {
      const matchingAcademicYear = academicYears.find(
        (year) => year.id === academicYear || year.name === academicYear,
      );

      resolvedAcademicYearId = matchingAcademicYear?.id || null;
    }

    // ============================================================
    // 3. GET ALL TERMS
    // ============================================================

    const allTerms = await hodPrisma.academic_terms.findMany({
      select: {
        id: true,
        academicYearId: true,
        name: true,
        semesterNumber: true,
        startDate: true,
        endDate: true,
        status: true,
      },
      orderBy: {
        startDate: "desc",
      },
    });

    // ============================================================
    // 4. DETERMINE TERM SCOPE
    // ============================================================

    let scopedTerms = [];
    let selectedTerm = null;

    if (termId) {
      selectedTerm = allTerms.find((term) => term.id === termId);

      if (!selectedTerm) {
        throw new ApiError(404, "Academic term not found");
      }

      scopedTerms = [selectedTerm];
    } else if (resolvedAcademicYearId) {
      scopedTerms = allTerms.filter(
        (term) => term.academicYearId === resolvedAcademicYearId,
      );

      selectedTerm = scopedTerms[0] || null;
    } else {
      selectedTerm =
        allTerms.find((term) => term.status === "ACTIVE") ||
        allTerms[0] ||
        null;

      scopedTerms = selectedTerm ? [selectedTerm] : [];
    }

    // ============================================================
    // 5. TERM IDS
    // ============================================================

    const scopedTermIds = scopedTerms.map((term) => term.id);

    // ============================================================
    // 6. RESOLVED ACADEMIC YEAR
    // ============================================================

    const resolvedAcademicYear = resolvedAcademicYearId
      ? academicYears.find((year) => year.id === resolvedAcademicYearId) || null
      : selectedTerm
        ? academicYears.find(
            (year) => year.id === selectedTerm.academicYearId,
          ) || null
        : null;

    // ============================================================
    // 7. BASE STUDENT SCOPE
    // ============================================================

    const baseStudentWhere = {
      status: "ACTIVE",
    };

    if (scopedTermIds.length > 0) {
      baseStudentWhere.student_enrollments = {
        some: {
          termId: {
            in: scopedTermIds,
          },
          status: "ACTIVE",
        },
      };
    }

    // ============================================================
    // 8. DEPARTMENT FILTER
    // ============================================================

    if (departmentId) {
      baseStudentWhere.departmentId = departmentId;
    }

    // ============================================================
    // 9. SEMESTER / YEAR FILTER
    // ============================================================

    if (
      semesterNumber !== undefined &&
      semesterNumber !== null &&
      semesterNumber !== ""
    ) {
      baseStudentWhere.student_enrollments = {
        some: {
          ...(scopedTermIds.length > 0
            ? { termId: { in: scopedTermIds } }
            : {}),
          status: "ACTIVE",
          semesterNumber: Number(semesterNumber),
        },
      };
    }

    // ============================================================
    // 10. SECTION FILTER
    // ============================================================

    if (section && section !== "All Sections") {
      baseStudentWhere.section = section;
    }

    // ============================================================
    // 11. GET REAL STUDENTS
    // ============================================================

    let students = [];

    if (scopedTermIds.length > 0) {
      students = await hodPrisma.students.findMany({
        where: {
          ...baseStudentWhere,

          // Exclude students already assigned in the resolved term. Using
          // only the raw query termId meant that, when the UI sent no term,
          // every student (assigned or not) was listed as unassigned.
          ...(selectedTerm
            ? {
                mentor_assignments: {
                  none: {
                    termId: selectedTerm.id,
                    status: "ACTIVE",
                  },
                },
              }
            : {}),
        },

        select: {
          id: true,
          registerNumber: true,
          fullName: true,
          email: true,
          phone: true,
          profileImage: true,
          programme: true,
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

          student_enrollments: {
            where: {
              termId: {
                in: scopedTermIds,
              },
              status: "ACTIVE",
            },

            select: {
              id: true,
              termId: true,
              semesterNumber: true,
              status: true,
            },
          },
        },

        orderBy: {
          registerNumber: "asc",
        },
      });
    }

    // ============================================================
    // NORMALIZE SEMESTER FROM THE ACTIVE ENROLLMENT
    // ============================================================
    // The enrollment for the selected term is authoritative for the
    // assignment screen. Preserve every existing field and use the
    // legacy students.semester value only when no valid enrollment
    // semester is available.
    // ============================================================

    students = students.map((student) => {
      const matchingEnrollment = student.student_enrollments?.find(
        (enrollment) =>
          enrollment.status === "ACTIVE" &&
          (termId ? enrollment.termId === termId : scopedTermIds.includes(enrollment.termId)),
      );

      const enrollmentSemester = Number(matchingEnrollment?.semesterNumber);
      const studentSemester = Number(student.semester);
      const semester = Number.isFinite(enrollmentSemester) && enrollmentSemester > 0
        ? String(enrollmentSemester)
        : Number.isFinite(studentSemester) && studentSemester > 0
          ? student.semester
          : null;

      return {
        ...student,
        semester,
        semesterNumber: semester === null ? null : Number(semester),
      };
    });

    // ============================================================
    // 12. DEPARTMENT OPTIONS
    // Fetch all active departments independently of student enrollments.

    const departments = await hodPrisma.departments.findMany({
      select: {
        id: true,
        name: true,
        code: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    // ============================================================
    // 13. YEAR OPTIONS
    // ============================================================

    const yearOptionWhere = {
      status: "ACTIVE",

      ...(scopedTermIds.length > 0
        ? {
            student_enrollments: {
              some: {
                termId: {
                  in: scopedTermIds,
                },
                status: "ACTIVE",
              },
            },
          }
        : {}),

      ...(departmentId
        ? {
            departmentId,
          }
        : {}),
    };

    const yearRows = await hodPrisma.students.findMany({
      where: yearOptionWhere,
      select: {
        student_enrollments: {
          where: {
            ...(scopedTermIds.length > 0
              ? { termId: { in: scopedTermIds } }
              : {}),
            status: "ACTIVE",
          },
          select: {
            semesterNumber: true,
          },
        },
      },
    });

    // Enrollment semester is authoritative; never use legacy students.semester.
    const semesters = [
      ...new Set(
        yearRows
          .flatMap((student) =>
            (student.student_enrollments || []).map((enrollment) =>
              Number(enrollment.semesterNumber)
            )
          )
          .filter(
            (value) =>
              Number.isInteger(value) && value >= 1 && value <= 8
          ),
      ),
    ].sort((a, b) => a - b);

    // ============================================================
    // 14. SECTION OPTIONS
    // ============================================================

    const sectionOptionWhere = {
      status: "ACTIVE",

      ...(scopedTermIds.length > 0
        ? {
            student_enrollments: {
              some: {
                termId: {
                  in: scopedTermIds,
                },
                status: "ACTIVE",
              },
            },
          }
        : {}),

      ...(departmentId
        ? {
            departmentId,
          }
        : {}),

      ...(semesterNumber !== undefined &&
      semesterNumber !== null &&
      semesterNumber !== ""
        ? {
            AND: [
              {
                student_enrollments: {
                  some: {
                    ...(scopedTermIds.length > 0
                      ? { termId: { in: scopedTermIds } }
                      : {}),
                    status: "ACTIVE",
                    semesterNumber: Number(semesterNumber),
                  },
                },
              },
            ],
          }
        : {}),
    };

    const sectionRows = await hodPrisma.students.findMany({
      where: sectionOptionWhere,

      select: {
        section: true,
      },

      distinct: ["section"],

      orderBy: {
        section: "asc",
      },
    });

    const sections = sectionRows
      .map((student) => student.section)
      .filter(Boolean);

    // ============================================================
    // 15. MENTORS
    // ============================================================

    const mentorWhere = {
      isActive: true,

      ...(departmentId
        ? {
            departmentId,
          }
        : {}),
    };

    const mentors = await hodPrisma.teachers.findMany({
      where: mentorWhere,

      select: {
        id: true,
        employeeCode: true,
        fullName: true,
        email: true,
        phone: true,
        designation: true,
        maxMentees: true,
        departmentId: true,

        departments_teachers_departmentIdTodepartments: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },

        mentor_assignments: {
          where:
            scopedTermIds.length > 0
              ? {
                  termId: {
                    in: scopedTermIds,
                  },

                  status: "ACTIVE",
                }
              : {
                  status: "ACTIVE",
                },

          select: {
            id: true,
          },
        },
      },

      orderBy: {
        fullName: "asc",
      },
    });

    // ============================================================
    // 16. FORMAT MENTORS
    // ============================================================

    const formattedMentors = mentors.map((mentor) => {
      const currentMentees = mentor.mentor_assignments.length;

      const maxMentees = mentor.maxMentees || 0;

      const availableSlots = Math.max(maxMentees - currentMentees, 0);

      return {
        id: mentor.id,

        employeeCode: mentor.employeeCode,

        fullName: mentor.fullName,

        email: mentor.email,

        phone: mentor.phone,

        designation: mentor.designation,

        maxMentees,

        currentMentees,

        availableSlots,

        department: mentor.departments_teachers_departmentIdTodepartments,
      };
    });

    // ============================================================
    // 17. COUNT ACTIVE ASSIGNMENTS FOR THE SELECTED SCOPE
    // ============================================================

    const assignedStudents = selectedTerm
      ? await hodPrisma.mentor_assignments.count({
          where: {
            termId: selectedTerm.id,
            status: "ACTIVE",
            ...(departmentId
              ? {
                  students: {
                    departmentId,
                  },
                }
              : {}),
          },
        })
      : 0;

    // ============================================================
    // 18. RETURN COMPLETE CONTEXT
    // ============================================================

    return {
      academicYear: resolvedAcademicYear
        ? {
            id: resolvedAcademicYear.id,
            name: resolvedAcademicYear.name,
            startDate: resolvedAcademicYear.startDate,
            endDate: resolvedAcademicYear.endDate,
            status: resolvedAcademicYear.status,
          }
        : null,

      term: selectedTerm
        ? {
            id: selectedTerm.id,
            academicYearId: selectedTerm.academicYearId,
            name: selectedTerm.name,
            semesterNumber: selectedTerm.semesterNumber,
            startDate: selectedTerm.startDate,
            endDate: selectedTerm.endDate,
            status: selectedTerm.status,
          }
        : null,

      termId: termId || selectedTerm?.id || null,

      filterOptions: {
        academicYears: academicYears.map((year) => ({
          id: year.id,
          name: year.name,
          startDate: year.startDate,
          endDate: year.endDate,
          status: year.status,
        })),

        terms: scopedTerms.map((term) => ({
          id: term.id,
          academicYearId: term.academicYearId,
          name: term.name,
          semesterNumber: term.semesterNumber,
          startDate: term.startDate,
          endDate: term.endDate,
          status: term.status,
        })),

        departments,

        years: semesters,

        sections,
      },

      students,

      mentors: formattedMentors,

      counts: {
        unassignedStudents: students.length,

        assignedStudents,

        availableMentors: formattedMentors.filter(
          (mentor) => mentor.availableSlots > 0,
        ).length,

        totalMentors: formattedMentors.length,
      },
    };
  }

  // ============================================================
  // ASSIGN STUDENTS TO MENTOR
  // ============================================================

  async assignStudents({ studentIds, teacherId, termId, assignedBy }) {
    // ==========================================================
    // BASIC VALIDATION
    // ==========================================================

    if (!termId) {
      throw new ApiError(400, "Term ID is required");
    }

    if (!teacherId) {
      throw new ApiError(400, "Mentor ID is required");
    }

    if (!assignedBy) {
      throw new ApiError(400, "Assigned-by user ID is required");
    }

    if (!Array.isArray(studentIds) || studentIds.length === 0) {
      throw new ApiError(400, "At least one student must be selected");
    }

    const uniqueStudentIds = [...new Set(studentIds.filter(Boolean))];

    // Blank/null IDs are filtered out above; never report "0 assigned" as success.
    if (uniqueStudentIds.length === 0) {
      throw new ApiError(400, "At least one valid student must be selected");
    }

    // ==========================================================
    // VERIFY TERM
    // ==========================================================

    const term = await hodPrisma.academic_terms.findUnique({
      where: {
        id: termId,
      },

      select: {
        id: true,
        semesterNumber: true,
        status: true,
      },
    });

    if (!term) {
      throw new ApiError(404, "Academic term not found");
    }

    // ==========================================================
    // VERIFY MENTOR
    // ==========================================================

    const mentor = await hodPrisma.teachers.findUnique({
      where: {
        id: teacherId,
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

    if (!mentor) {
      throw new ApiError(404, "Mentor not found");
    }

    if (!mentor.isActive) {
      throw new ApiError(400, "Selected mentor is inactive");
    }

    // ==========================================================
    // VERIFY ASSIGNING USER
    // ==========================================================

    const assigningUser = await hodPrisma.user_accounts.findUnique({
      where: {
        id: assignedBy,
      },

      select: {
        id: true,
        role: true,
        isActive: true,
      },
    });

    if (!assigningUser) {
      throw new ApiError(404, "Assigning user account not found");
    }

    if (!assigningUser.isActive) {
      throw new ApiError(403, "Assigning user account is inactive");
    }

    // ==========================================================
    // FETCH STUDENTS
    // ==========================================================

    const students = await hodPrisma.students.findMany({
      where: {
        id: {
          in: uniqueStudentIds,
        },
      },

      select: {
        id: true,
        registerNumber: true,
        fullName: true,
        departmentId: true,
        status: true,

        student_enrollments: {
          where: {
            termId,
          },

          select: {
            id: true,
            semesterNumber: true,
            status: true,
          },
        },

        mentor_assignments: {
          where: {
            termId,
            status: "ACTIVE",
          },

          select: {
            id: true,
            teacherId: true,
          },
        },
      },
    });

    // ==========================================================
    // VERIFY ALL STUDENTS WERE FOUND
    // ==========================================================

    if (students.length !== uniqueStudentIds.length) {
      throw new ApiError(404, "One or more selected students were not found");
    }

    // ==========================================================
    // VALIDATE EACH STUDENT
    // ==========================================================

    for (const student of students) {
      if (student.status !== "ACTIVE") {
        throw new ApiError(
          400,
          `Student ${student.registerNumber} is not active`,
        );
      }

      const enrollment = student.student_enrollments[0];

      if (!enrollment) {
        throw new ApiError(
          400,
          `Student ${student.registerNumber} is not enrolled in the selected term`,
        );
      }

      if (enrollment.status !== "ACTIVE") {
        throw new ApiError(
          400,
          `Student ${student.registerNumber} does not have an active enrollment`,
        );
      }

      if (student.departmentId !== mentor.departmentId) {
        throw new ApiError(
          400,
          `Department mismatch: ${student.registerNumber} cannot be assigned to a mentor from another department`,
        );
      }

      if (student.mentor_assignments.length > 0) {
        throw new ApiError(
          409,
          `Student ${student.registerNumber} is already assigned to a mentor for this term`,
        );
      }
    }

    // ==========================================================
    // CHECK MENTOR CAPACITY
    // ==========================================================

    const currentAssignmentCount = await hodPrisma.mentor_assignments.count({
      where: {
        teacherId,
        termId,
        status: "ACTIVE",
      },
    });

    const availableCapacity = Math.max(
      (mentor.maxMentees || 0) - currentAssignmentCount,
      0,
    );

    if (uniqueStudentIds.length > availableCapacity) {
      throw new ApiError(
        400,
        `Mentor capacity exceeded. ${mentor.fullName} has only ${availableCapacity} available slot(s)`,
      );
    }

    // ==========================================================
    // CREATE ASSIGNMENTS
    // ==========================================================
    //
    // IMPORTANT:
    //
    // mentor_assignments.id is required by the Prisma schema.
    //
    // Therefore every assignment receives its own UUID.
    //
    // ==========================================================

    const assignments = await hodPrisma.$transaction(async (tx) => {
      const created = [];

      for (const student of students) {
        const assignment = await tx.mentor_assignments.create({
          data: {
            id: randomUUID(),

            studentId: student.id,

            teacherId,

            termId,

            status: "ACTIVE",

            assignedBy,

            assignedAt: new Date(),

            updatedAt: new Date(),
          },

          select: {
            id: true,
            studentId: true,
            teacherId: true,
            termId: true,
            status: true,
            assignedAt: true,
          },
        });

        created.push(assignment);
      }

      return created;
    });

    // ==========================================================
    // SUCCESS RESPONSE
    // ==========================================================

    return {
      message: `${assignments.length} student(s) assigned successfully`,

      mentor: {
        id: mentor.id,

        employeeCode: mentor.employeeCode,

        fullName: mentor.fullName,
      },

      termId,

      assignments,
    };
  }

  // ============================================================
  // BULK ASSIGN FROM PDF (REGISTER NUMBER | NAME)
  // ============================================================
  async bulkAssignFromPdf({ buffer, teacherId, termId, assignedBy }) {
    if (!buffer?.length) throw new ApiError(400, "Uploaded PDF is empty");
    if (!teacherId || !termId || !assignedBy)
      throw new ApiError(400, "Mentor, academic term, and admin are required");

    let parsed;
    try {
      parsed = await readPdf(buffer);
    } catch {
      throw new ApiError(
        400,
        "The PDF could not be read. Upload a text-based PDF, not a scanned image.",
      );
    }

    // PDF text extraction may concatenate table columns (for example,
    // "AIDS26TEST003Test Student 3"). Do not guess register numbers by
    // splitting whitespace. Instead, match known database register numbers
    // against the extracted text, ignoring layout whitespace/punctuation.
    const normalize = (value) =>
      String(value || "")
        .normalize("NFKC")
        .trim()
        .replace(/\\s+/g, " ")
        .toLocaleLowerCase();

    const normalizeRegister = (value) =>
      String(value || "")
        .normalize("NFKC")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");

    const extractedText = String(parsed.text || "");
    const compactText = normalizeRegister(extractedText);

    if (!compactText) {
      throw new ApiError(
        400,
        "No readable text was found in the PDF. Upload a text-based PDF with REGISTER NUMBER and NAME columns.",
      );
    }

    // Pull the canonical register numbers from the database. This lets us
    // recover IDs even when pdf-parse joins the register-number and name
    // columns without whitespace or line breaks.
    const candidates = await hodPrisma.students.findMany({
      where: {
        status: "ACTIVE",
      },
      select: { id: true, registerNumber: true, fullName: true },
    });

    const matchedCandidates = candidates
      .filter((student) => {
        const key = normalizeRegister(student.registerNumber);
        return key.length > 0 && compactText.includes(key);
      })
      // Prefer longer register numbers first to reduce prefix collisions.
      .sort(
        (a, b) =>
          normalizeRegister(b.registerNumber).length -
          normalizeRegister(a.registerNumber).length,
      );

    const deduped = [
      ...new Map(
        matchedCandidates.map((student) => [
          normalize(student.registerNumber),
          {
            registerNumber: student.registerNumber,
            name: student.fullName || "",
            studentId: student.id,
          },
        ]),
      ).values(),
    ];

    if (!deduped.length) {
      throw new ApiError(
        404,
        "No student register numbers from this PDF matched the database. Check that the PDF contains the students' exact register numbers.",
      );
    }

    // Keep the existing all-or-nothing validation and assignment flow.
    const studentIds = deduped.map((row) => row.studentId);
    const result = await this.assignStudents({
      studentIds,
      teacherId,
      termId,
      assignedBy,
    });
    return {
      ...result,
      message: `${studentIds.length} student(s) assigned successfully from PDF.`,
    };
  }

  // ============================================================
  // GET ALL ASSIGNMENTS
  // ============================================================

  async getAllAssignments({ termId, departmentId, teacherId, search } = {}) {
    if (!termId) {
      throw new ApiError(400, "Term ID is required");
    }

    const where = {
      termId,
      status: "ACTIVE",
    };

    if (departmentId) {
      where.students = {
        departmentId,
      };
    }

    if (teacherId) {
      where.teacherId = teacherId;
    }

    if (search && search.trim()) {
      const searchValue = search.trim();

      where.students = {
        ...(where.students || {}),

        OR: [
          {
            registerNumber: {
              contains: searchValue,
              mode: "insensitive",
            },
          },

          {
            fullName: {
              contains: searchValue,
              mode: "insensitive",
            },
          },
        ],
      };
    }

    return await hodPrisma.mentor_assignments.findMany({
      where,

      select: {
        id: true,
        studentId: true,
        teacherId: true,
        termId: true,
        status: true,
        assignedAt: true,

        students: {
          select: {
            id: true,
            registerNumber: true,
            fullName: true,
            email: true,
            semester: true,
            section: true,
            student_enrollments: {
              where: {
                termId,
                status: "ACTIVE",
              },
              select: {
                semesterNumber: true,
              },
            },
          },
        },

        teachers: {
          select: {
            id: true,
            employeeCode: true,
            fullName: true,
            email: true,
            departments_teachers_departmentIdTodepartments: {
              select: {
                id: true,
                name: true,
                code: true,
              },
            },
          },
        },

        academic_terms: {
          select: {
            id: true,
            academicYearId: true,
            semesterNumber: true,
            name: true,
            status: true,
          },
        },
      },

      orderBy: {
        assignedAt: "desc",
      },
    });
  }

  // ============================================================
  // ASSIGNMENT HISTORY (ACTIVE + REMOVED)
  // ============================================================

  async getAssignmentHistory({ termId, departmentId, teacherId, search, status } = {}) {
    const where = {};

    if (termId) where.termId = termId;
    if (teacherId) where.teacherId = teacherId;
    if (status && ["ACTIVE", "REMOVED"].includes(status)) where.status = status;

    if (departmentId || (search && search.trim())) {
      where.students = {};
      if (departmentId) where.students.departmentId = departmentId;
      if (search && search.trim()) {
        const value = search.trim();
        where.students.OR = [
          { registerNumber: { contains: value, mode: "insensitive" } },
          { fullName: { contains: value, mode: "insensitive" } },
        ];
      }
    }

    return hodPrisma.mentor_assignments.findMany({
      where,
      select: {
        id: true,
        studentId: true,
        teacherId: true,
        termId: true,
        status: true,
        assignedAt: true,
        endedAt: true,
        students: {
          select: { id: true, registerNumber: true, fullName: true, email: true, semester: true, section: true },
        },
        teachers: {
          select: { id: true, employeeCode: true, fullName: true, email: true },
        },
        academic_terms: {
          select: { id: true, academicYearId: true, semesterNumber: true, name: true, status: true },
        },
      },
      orderBy: [{ updatedAt: "desc" }, { assignedAt: "desc" }],
    });
  }

  // ============================================================
  // REMOVE ACTIVE MENTOR ASSIGNMENT
  // Preserves the database record for assignment history.
  // ============================================================

  async removeAssignment(assignmentId) {
    if (!assignmentId || typeof assignmentId !== "string") {
      throw new ApiError(400, "A valid assignment ID is required.");
    }

    const assignment = await hodPrisma.mentor_assignments.findUnique({
      where: {
        id: assignmentId,
      },
      select: {
        id: true,
        studentId: true,
        teacherId: true,
        termId: true,
        status: true,
        assignedAt: true,
      },
    });

    if (!assignment) {
      throw new ApiError(404, "Mentor assignment not found.");
    }

    if (assignment.status !== "ACTIVE") {
      throw new ApiError(409, "This assignment is no longer active.");
    }

    const now = new Date();

    const updatedAssignment = await hodPrisma.mentor_assignments.update({
      where: {
        id: assignmentId,
      },
      data: {
        status: "REMOVED",
        endedAt: now,
        updatedAt: now,
      },
      select: {
        id: true,
        studentId: true,
        teacherId: true,
        termId: true,
        status: true,
        assignedAt: true,
        endedAt: true,
      },
    });

    return {
      message: "Mentor assignment removed successfully.",
      assignment: updatedAssignment,
    };
  }
}

// ============================================================
// EXPORT
// ============================================================

export default new AssignmentService();
