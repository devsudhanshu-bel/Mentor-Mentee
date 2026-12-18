import crypto from "crypto";
import hodPrisma from "../../../../config/prisma.hod.js";
import ApiError from "../../../../utils/ApiError.js";

// ==========================================================
// CONSTANTS
// ==========================================================

const ROMAN_TO_NUMBER = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
};

const GRADE_POINTS = {
  O: 10,
  "A+": 10,
  A: 9,
  "A-": 8,
  "B+": 7,
  B: 6,
  "B-": 5,
  C: 5,
  P: 4,
  F: 0,
};

// Maximum marks for each assessment component. The student
// forms use the same limits (Frontend src/constants/academicLimits.js).
const MARK_LIMITS = {
  cia1: 20,
  mse: 50,
  cia3: 20,
  ese: 100,
};

const MAX_SUBJECT_MAXIMUM_MARKS = 200;

const MAX_SUBJECT_CREDITS = 10;

const MAX_GRADE_POINT = 10;

const SUBJECT_TYPES = [
  "CORE",
  "ELECTIVE",
  "OPEN_ELECTIVE",
  "ABILITY_ENHANCEMENT",
];

// Returns undefined when not supplied (leave the column as it is),
// otherwise a valid type or null.
const normaliseSubjectType = (value, label) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

  const type = String(value).trim().toUpperCase();

  if (!SUBJECT_TYPES.includes(type)) {
    throw new ApiError(400, `Subject type for ${label} is not valid.`);
  }

  return type;
};

const MARK_LABELS = {
  cia1: "CIA 1",
  mse: "MSE",
  cia3: "CIA 3",
  ese: "ESE",
};

// ==========================================================
// SEMESTER NUMBER
// ==========================================================

const getCurrentSemesterNumber = (semester) => {
  if (semester === null || semester === undefined || semester === "") {
    return null;
  }

  const value = String(semester).trim().toUpperCase();

  const numericMatch = value.match(/^\s*(?:SEMESTER\s*)?(\d+)\s*$/);

  if (numericMatch) {
    const numeric = Number(numericMatch[1]);
    return numeric >= 1 && numeric <= 8 ? numeric : null;
  }

  for (const [roman, number] of Object.entries(ROMAN_TO_NUMBER)) {
    if (value === roman || value === `SEMESTER ${roman}`) {
      return number;
    }
  }

  return null;
};

// ==========================================================
// VALIDATE SEMESTER
// ==========================================================

const validateSemesterNumber = (semesterNumber) => {
  const number = Number(semesterNumber);

  if (!Number.isInteger(number) || number < 1 || number > 8) {
    throw new ApiError(400, "Semester number must be between 1 and 8");
  }

  return number;
};

// ==========================================================
// NULLABLE NUMBER
// ==========================================================

const nullableNumber = (value) => {
  if (value === "" || value === null || value === undefined) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
};

// ==========================================================
// NORMALISE ACADEMIC MARKS
//
// IMPORTANT:
// This function ONLY normalises academic fields.
//
// It does NOT accept or process:
// - credits
// - attendance
// - classesHeld
// - classesAttended
// - courseCode
// - courseName
//
// Those values come from the existing DB subject.
// ==========================================================

const normaliseAcademicMarks = (subject) => {
  const cia1 = nullableNumber(subject.cia1);

  const mse = nullableNumber(subject.mse);

  const cia3 = nullableNumber(subject.cia3);

  const ese = nullableNumber(subject.ese);

  const suppliedTotal = nullableNumber(subject.totalMarksObtained);

  const calculatedTotal = [cia1, mse, cia3, ese]
    .filter((value) => value !== null)
    .reduce((total, value) => total + Number(value), 0);

  const hasComponentMarks = [cia1, mse, cia3, ese].some(
    (value) => value !== null,
  );

  // Total is always the sum of the components when any are
  // entered, so it cannot drift from them.
  const totalMarksObtained = hasComponentMarks
    ? calculatedTotal
    : suppliedTotal;

  const grade = subject.grade
    ? String(subject.grade).trim().toUpperCase()
    : null;

  const suppliedGradePoint = nullableNumber(subject.gradePoint);

  const gradePoint =
    suppliedGradePoint !== null
      ? suppliedGradePoint
      : grade && GRADE_POINTS[grade] !== undefined
        ? GRADE_POINTS[grade]
        : null;

  return {
    cia1,
    mse,
    cia3,
    ese,

    maximumMarks: nullableNumber(subject.maximumMarks),

    totalMarksObtained: Number.isFinite(totalMarksObtained)
      ? totalMarksObtained
      : null,

    grade,

    gradePoint: Number.isFinite(gradePoint) ? gradePoint : null,
  };
};

// ==========================================================
// VALIDATE ACADEMIC MARKS
// ==========================================================

const validateAcademicMarks = (marks, label) => {
  for (const [field, limit] of Object.entries(MARK_LIMITS)) {
    const value = marks[field];

    if (value !== null && (value < 0 || value > limit)) {
      throw new ApiError(
        400,
        `${MARK_LABELS[field]} for ${label} must be between 0 and ${limit}.`,
      );
    }
  }

  if (
    marks.maximumMarks !== null &&
    (marks.maximumMarks <= 0 || marks.maximumMarks > MAX_SUBJECT_MAXIMUM_MARKS)
  ) {
    throw new ApiError(
      400,
      `Maximum marks for ${label} must be between 1 and ${MAX_SUBJECT_MAXIMUM_MARKS}.`,
    );
  }

  if (marks.totalMarksObtained !== null) {
    if (marks.totalMarksObtained < 0) {
      throw new ApiError(400, `Total marks for ${label} cannot be negative.`);
    }

    if (
      marks.maximumMarks !== null &&
      marks.totalMarksObtained > marks.maximumMarks
    ) {
      throw new ApiError(
        400,
        `Total marks for ${label} (${marks.totalMarksObtained}) cannot exceed the maximum marks (${marks.maximumMarks}).`,
      );
    }
  }

  if (
    marks.gradePoint !== null &&
    (marks.gradePoint < 0 || marks.gradePoint > MAX_GRADE_POINT)
  ) {
    throw new ApiError(
      400,
      `Grade point for ${label} must be between 0 and ${MAX_GRADE_POINT}.`,
    );
  }

  return marks;
};

// ==========================================================
// CALCULATE SEMESTER
//
// Credits are taken from EXISTING DB SUBJECTS.
// ==========================================================

const calculateSemester = (subjects) => {
  const totalCredits = subjects.reduce(
    (total, subject) => total + Number(subject.credits || 0),
    0,
  );

  const creditsEarned = subjects.reduce(
    (total, subject) =>
      total + (subject.grade === "F" ? 0 : Number(subject.credits || 0)),
    0,
  );

  const backlogs = subjects.filter((subject) => subject.grade === "F").length;

  const gradedSubjects = subjects.filter(
    (subject) =>
      subject.gradePoint !== null &&
      subject.gradePoint !== undefined &&
      Number.isFinite(Number(subject.gradePoint)),
  );

  const weightedPoints = gradedSubjects.reduce(
    (total, subject) =>
      total + Number(subject.credits || 0) * Number(subject.gradePoint || 0),
    0,
  );

  const gradedCredits = gradedSubjects.reduce(
    (total, subject) => total + Number(subject.credits || 0),
    0,
  );

  return {
    totalCredits,

    creditsEarned,

    backlogs,

    sgpa:
      gradedCredits > 0
        ? Number((weightedPoints / gradedCredits).toFixed(2))
        : null,

    status: backlogs === 0 ? "COMPLETED" : "FAILED",
  };
};

// ==========================================================
// CALCULATE OVERALL
//
// Attendance is calculated from actual attendance records.
// ==========================================================

const calculateOverallAcademicValues = (allSemesters) => {
  const allSubjects = allSemesters.flatMap(
    (semester) => semester.subjects || [],
  );

  // ------------------------------------------------------
  // CGPA
  // ------------------------------------------------------

  const gradedSubjects = allSubjects.filter(
    (subject) =>
      subject.gradePoint !== null &&
      subject.gradePoint !== undefined &&
      Number.isFinite(Number(subject.gradePoint)),
  );

  const cgpaCredits = gradedSubjects.reduce(
    (total, subject) => total + Number(subject.credits || 0),
    0,
  );

  const cgpaPoints = gradedSubjects.reduce(
    (total, subject) =>
      total + Number(subject.credits || 0) * Number(subject.gradePoint || 0),
    0,
  );

  const currentCGPA =
    cgpaCredits > 0 ? Number((cgpaPoints / cgpaCredits).toFixed(2)) : null;

  // ------------------------------------------------------
  // TOTAL CREDITS
  // ------------------------------------------------------

  const totalCredits = allSemesters.reduce(
    (total, semester) => total + Number(semester.creditsEarned || 0),
    0,
  );

  // ------------------------------------------------------
  // ATTENDANCE
  //
  // IMPORTANT:
  // Attendance remains completely independent
  // from academic marks updates.
  // ------------------------------------------------------

  let classesHeld = 0;

  let classesAttended = 0;

  allSubjects.forEach((subject) => {
    classesHeld += Number(subject.classesHeld || 0);

    classesAttended += Number(subject.classesAttended || 0);
  });

  const overallAttendance =
    classesHeld > 0
      ? Number(((classesAttended / classesHeld) * 100).toFixed(2))
      : null;

  // ------------------------------------------------------
  // BACKLOGS
  // ------------------------------------------------------

  const overallBacklogs = allSemesters.reduce(
    (total, semester) => total + Number(semester.backlogs || 0),
    0,
  );

  // ------------------------------------------------------
  // ACADEMIC STANDING (10-point CGPA scale)
  // ------------------------------------------------------

  let academicStanding = "Excellent";

  if (overallBacklogs > 0) {
    academicStanding = "Needs Attention";
  } else if (currentCGPA !== null && currentCGPA < 5) {
    academicStanding = "Needs Improvement";
  } else if (currentCGPA !== null && currentCGPA < 6.25) {
    academicStanding = "Satisfactory";
  } else if (currentCGPA !== null && currentCGPA < 7.5) {
    academicStanding = "Good";
  } else if (currentCGPA !== null && currentCGPA < 8.75) {
    academicStanding = "Very Good";
  }

  return {
    totalCredits,

    currentCGPA,

    overallAttendance,

    academicStanding,
  };
};

// ==========================================================
// FIND STUDENT
// ==========================================================

const findStudentByUserId = async (userId) => {
  const student = await hodPrisma.students.findUnique({
    where: {
      userAccountId: userId,
    },

    select: {
      id: true,

      registerNumber: true,

      fullName: true,

      email: true,

      semester: true,

      academicSetupCompleted: true,

      currentCGPA: true,

      totalCredits: true,

      overallAttendance: true,

      academicStanding: true,
    },
  });

  if (!student) {
    throw new ApiError(404, "Student profile not found");
  }

  return student;
};

// ==========================================================
// ACADEMIC SERVICE
// ==========================================================

class AcademicService {
  // ========================================================
  // GET PROFILE
  // ========================================================

  async getProfile(userId) {
    const student = await findStudentByUserId(userId);

    const records = await hodPrisma.academic_semesters.findMany({
      where: {
        studentId: student.id,
      },

      orderBy: {
        semesterNumber: "asc",
      },

      include: {
        subjects: {
          orderBy: {
            courseCode: "asc",
          },
        },
      },
    });

    const currentSemester = getCurrentSemesterNumber(student.semester);

    const recordMap = new Map(
      records.map((record) => [record.semesterNumber, record]),
    );

    const semesters = Array.from(
      {
        length: 8,
      },
      (_, index) => {
        const semesterNumber = index + 1;

        const record = recordMap.get(semesterNumber);

        let status = "LOCKED";

        if (record) {
          status = record.status;
        } else if (currentSemester !== null && semesterNumber <= currentSemester) {
          status = "CURRENT";
        }

        return {
          semesterNumber,

          status,

          hasRecord: Boolean(record),

          sgpa: record?.sgpa ?? null,

          totalCredits: record?.totalCredits ?? 0,

          creditsEarned: record?.creditsEarned ?? 0,

          backlogs: record?.backlogs ?? 0,
        };
      },
    );

    const completedPreviousSemesters =
      currentSemester === null
        ? 0
        : records.filter(
            (record) =>
              record.semesterNumber < currentSemester &&
              record.status === "COMPLETED",
          ).length;

    return {
      studentProfileId: student.id,

      studentId: student.id,

      fullName: student.fullName,

      registerNumber: student.registerNumber,

      currentSemester,

      setupCompleted: student.academicSetupCompleted,

      completedPreviousSemesters,

      semesters,

      overall: {
        currentCGPA: student.currentCGPA,

        totalCredits: student.totalCredits,

        overallAttendance: student.overallAttendance,

        academicStanding: student.academicStanding,
      },
    };
  }

  // ========================================================
  // GET SINGLE SEMESTER
  // ========================================================

  async getSemester(userId, semesterNumber) {
    const number = validateSemesterNumber(semesterNumber);

    const student = await findStudentByUserId(userId);

    const currentSemester = getCurrentSemesterNumber(student.semester);

    if (currentSemester === null) {
      throw new ApiError(409, "Student semester is not assigned. Contact the administrator.");
    }

    const record = await hodPrisma.academic_semesters.findUnique({
      where: {
        studentId_semesterNumber: {
          studentId: student.id,

          semesterNumber: number,
        },
      },

      include: {
        subjects: {
          orderBy: {
            courseCode: "asc",
          },
        },
      },
    });

    /*
     * Previous + current semesters can be viewed.
     * Future semesters remain locked.
     */

    if (number > currentSemester) {
      throw new ApiError(403, "This semester is currently locked");
    }

    return (
      record || {
        id: null,

        studentId: student.id,

        semesterNumber: number,

        status: number === currentSemester ? "CURRENT" : "LOCKED",

        entryStatus: "DRAFT",

        sgpa: null,

        totalCredits: 0,

        creditsEarned: 0,

        backlogs: 0,

        subjects: [],
      }
    );
  }

  // ========================================================
  // SAVE SEMESTER
  //
  // Academics and Attendance are independent.
  //
  // - If Attendance already created the semester/subjects,
  //   marks are added to those subjects (matched by id,
  //   course code or course name). Attendance fields are
  //   never touched.
  // - If Attendance has not been filled yet, Academics
  //   creates the semester and the subjects itself
  //   (course code, course name, credits). Attendance can
  //   be filled later and merges into the same subjects
  //   by course code / name.
  // ========================================================

  async saveSemester(userId, body) {
    const semesterNumber = validateSemesterNumber(body.semesterNumber);

    const student = await findStudentByUserId(userId);

    const currentSemester = getCurrentSemesterNumber(student.semester);

    if (currentSemester === null) {
      throw new ApiError(409, "Student semester is not assigned. Contact the administrator.");
    }

    if (semesterNumber > currentSemester) {
      throw new ApiError(403, "This semester is currently locked");
    }

    if (!Array.isArray(body.subjects) || body.subjects.length === 0) {
      throw new ApiError(400, "At least one subject is required");
    }

    const existingSemester = await hodPrisma.academic_semesters.findUnique({
      where: {
        studentId_semesterNumber: {
          studentId: student.id,

          semesterNumber,
        },
      },

      include: {
        subjects: true,
      },
    });

    const existingSubjects = existingSemester?.subjects || [];

    /*
     * Resolve every incoming subject to either an existing
     * DB subject (marks update) or a new subject to create.
     */

    const seenKeys = new Set();

    const academicSubjects = body.subjects.map((subject, index) => {
      const label = `subject ${index + 1}`;

      let existing = null;
      let newSubject = null;
      let creditsToFill;

      if (subject?.id) {
        existing = existingSubjects.find((item) => item.id === subject.id);

        if (!existing) {
          throw new ApiError(
            400,
            `Subject ${subject.id} does not belong to this semester.`,
          );
        }
      } else {
        const courseCode = String(subject?.courseCode ?? "")
          .trim()
          .toUpperCase();

        const courseName = String(subject?.courseName ?? "").trim();

        if (!courseCode) {
          throw new ApiError(400, `Course code is required for ${label}.`);
        }

        if (courseCode.length > 64) {
          throw new ApiError(400, "Course code must be 64 characters or fewer.");
        }

        if (!courseName) {
          throw new ApiError(400, `Course name is required for ${label}.`);
        }

        const credits = Number(subject?.credits);

        if (
          !Number.isInteger(credits) ||
          credits < 0 ||
          credits > MAX_SUBJECT_CREDITS
        ) {
          throw new ApiError(
            400,
            `Credits for ${courseCode} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`,
          );
        }

        existing =
          existingSubjects.find(
            (item) => item.courseCode?.trim().toUpperCase() === courseCode,
          ) ||
          existingSubjects.find(
            (item) =>
              item.courseName?.trim().toLowerCase() === courseName.toLowerCase(),
          ) ||
          null;

        if (existing) {
          // Attendance creates subjects with 0 credits when it
          // does not know them: fill them from Academics.
          if (!(Number(existing.credits) > 0) && credits > 0) {
            creditsToFill = credits;
          }
        } else {
          newSubject = { courseCode, courseName, credits };
        }
      }

      const key = existing
        ? `id:${existing.id}`
        : `code:${newSubject.courseCode}`;

      if (seenKeys.has(key)) {
        throw new ApiError(
          400,
          `Duplicate subject: ${existing?.courseCode || newSubject.courseCode}`,
        );
      }

      seenKeys.add(key);

      return {
        existing,

        newSubject,

        creditsToFill,

        marks: validateAcademicMarks(
          normaliseAcademicMarks(subject),
          existing?.courseCode || newSubject?.courseCode || label,
        ),

        subjectType: normaliseSubjectType(
          subject?.subjectType,
          existing?.courseCode || newSubject?.courseCode || label,
        ),
      };
    });

    const result = await hodPrisma.$transaction(async (tx) => {
      // --------------------------------------------
      // CREATE SEMESTER IF ATTENDANCE HAS NOT
      // --------------------------------------------

      let semester = existingSemester;

      if (!semester) {
        semester = await tx.academic_semesters.create({
          data: {
            id: crypto.randomUUID(),

            studentId: student.id,

            semesterNumber,

            status: "LOCKED",

            entryStatus: "DRAFT",

            totalCredits: 0,

            creditsEarned: 0,

            backlogs: 0,

            createdAt: new Date(),

            updatedAt: new Date(),
          },
        });
      }

      // --------------------------------------------
      // WRITE ACADEMIC MARKS
      //
      // Attendance fields (attendance, classesHeld,
      // classesAttended) are never written here.
      // --------------------------------------------

      for (const item of academicSubjects) {
        const marks = {
          // CIA 2 is the MSE at CHRIST and has no field of its
          // own, so cia2 is left as it is rather than cleared.
          cia1: item.marks.cia1,

          mse: item.marks.mse,

          cia3: item.marks.cia3,

          ese: item.marks.ese,

          maximumMarks: item.marks.maximumMarks,

          totalMarksObtained: item.marks.totalMarksObtained,

          grade: item.marks.grade,

          gradePoint: item.marks.gradePoint,

          ...(item.subjectType !== undefined
            ? { subjectType: item.subjectType }
            : {}),
        };

        if (item.existing) {
          await tx.academic_subjects.update({
            where: {
              id: item.existing.id,
            },

            data: {
              ...marks,

              ...(item.creditsToFill !== undefined
                ? { credits: item.creditsToFill }
                : {}),

              updatedAt: new Date(),
            },
          });
        } else {
          await tx.academic_subjects.create({
            data: {
              id: crypto.randomUUID(),

              academicSemesterId: semester.id,

              courseCode: item.newSubject.courseCode,

              courseName: item.newSubject.courseName,

              credits: item.newSubject.credits,

              ...marks,

              createdAt: new Date(),

              updatedAt: new Date(),
            },
          });
        }
      }

      // --------------------------------------------
      // UPDATE SEMESTER SUMMARY
      // --------------------------------------------

      const semesterSubjects = await tx.academic_subjects.findMany({
        where: {
          academicSemesterId: semester.id,
        },
      });

      const calculated = calculateSemester(semesterSubjects);

      semester = await tx.academic_semesters.update({
        where: {
          id: semester.id,
        },

        data: {
          status: calculated.status,

          entryStatus: "SUBMITTED",

          sgpa: calculated.sgpa,

          totalCredits: calculated.totalCredits,

          creditsEarned: calculated.creditsEarned,

          backlogs: calculated.backlogs,

          updatedAt: new Date(),
        },
      });

      // --------------------------------------------
      // FETCH ALL SEMESTERS
      // --------------------------------------------

      const allSemesters = await tx.academic_semesters.findMany({
        where: {
          studentId: student.id,
        },

        include: {
          subjects: true,
        },
      });

      const overall = calculateOverallAcademicValues(allSemesters);

      // --------------------------------------------
      // UPDATE STUDENT SUMMARY
      // --------------------------------------------

      await tx.students.update({
        where: {
          id: student.id,
        },

        data: {
          academicSetupCompleted: true,

          totalCredits: overall.totalCredits,

          currentCGPA: overall.currentCGPA,

          overallAttendance: overall.overallAttendance,

          academicStanding: overall.academicStanding,

          updatedAt: new Date(),
        },
      });

      // --------------------------------------------
      // RETURN
      // --------------------------------------------

      return tx.academic_semesters.findUnique({
        where: {
          id: semester.id,
        },

        include: {
          subjects: {
            orderBy: {
              courseCode: "asc",
            },
          },
        },
      });
    });

    return result;
  }

  // ========================================================
  // UPDATE EXISTING SEMESTER
  //
  // MARKS ONLY.
  //
  // Credits + attendance are NEVER written.
  // ========================================================

  async updateSemester(userId, semesterNumber, body) {
    const number = validateSemesterNumber(semesterNumber);

    const student = await findStudentByUserId(userId);

    const currentSemester = getCurrentSemesterNumber(student.semester);

    if (currentSemester === null) {
      throw new ApiError(409, "Student semester is not assigned. Contact the administrator.");
    }

    // ------------------------------------------------------
    // CURRENT + FUTURE SEMESTERS ARE LOCKED
    // ------------------------------------------------------

    if (number >= currentSemester) {
      throw new ApiError(
        403,
        `Semester ${number} is currently locked and cannot be edited`,
      );
    }

    // ------------------------------------------------------
    // GET EXISTING SEMESTER
    // ------------------------------------------------------

    const existingSemester = await hodPrisma.academic_semesters.findUnique({
      where: {
        studentId_semesterNumber: {
          studentId: student.id,
          semesterNumber: number,
        },
      },

      include: {
        subjects: true,
      },
    });

    if (!existingSemester) {
      throw new ApiError(
        404,
        `Academic record for Semester ${number} does not exist`,
      );
    }

    // ------------------------------------------------------
    // VALIDATE REQUEST
    // ------------------------------------------------------

    if (!Array.isArray(body.subjects) || body.subjects.length === 0) {
      throw new ApiError(400, "At least one subject is required");
    }

    // ------------------------------------------------------
    // VALIDATE EDITABLE COURSE METADATA
    // Only courseCode and credits are editable here.
    // courseName, attendance, classesHeld and classesAttended
    // are deliberately never changed by this endpoint.
    // ------------------------------------------------------

    const normalizedCodes = body.subjects.map((incoming) => {
      if (!incoming?.id) {
        throw new ApiError(400, "Subject ID is required.");
      }

      const existingSubject = existingSemester.subjects.find(
        (subject) => subject.id === incoming.id,
      );

      if (!existingSubject) {
        throw new ApiError(
          400,
          `Subject ${incoming.id} does not belong to Semester ${number}.`,
        );
      }

      const code = String(incoming.courseCode ?? existingSubject.courseCode ?? "").trim();
      if (!code) {
        throw new ApiError(400, "Course code cannot be empty.");
      }
      if (code.length > 64) {
        throw new ApiError(400, "Course code must be 64 characters or fewer.");
      }

      const credits = incoming.credits === undefined
        ? Number(existingSubject.credits ?? 0)
        : Number(incoming.credits);

      if (
        !Number.isInteger(credits) ||
        credits < 0 ||
        credits > MAX_SUBJECT_CREDITS
      ) {
        throw new ApiError(
          400,
          `Credits for ${code} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`,
        );
      }

      return { id: incoming.id, code, credits };
    });

    const codeSet = new Set();
    for (const item of normalizedCodes) {
      const key = item.code.toLocaleLowerCase();
      if (codeSet.has(key)) {
        throw new ApiError(400, `Duplicate course code: ${item.code}`);
      }
      codeSet.add(key);
    }

    for (const incoming of body.subjects) {
      if (!incoming?.id) {
        throw new ApiError(400, "Subject ID is required.");
      }

      const existingSubject = existingSemester.subjects.find(
        (subject) => subject.id === incoming.id,
      );

      if (!existingSubject) {
        throw new ApiError(
          400,
          `Subject ${incoming.id} does not belong to Semester ${number}.`,
        );
      }

      const editableMetadata = normalizedCodes.find((item) => item.id === incoming.id);

      const academicData = {
        // Only these two course metadata fields are editable here.
        courseCode: editableMetadata.code,
        credits: editableMetadata.credits,

        // Course Name and all attendance fields remain untouched.
        // Marks are validated against MARK_LIMITS and Total is
        // recalculated from the components when any are given.
        ...validateAcademicMarks(
          normaliseAcademicMarks(incoming),
          editableMetadata.code,
        ),

        ...(incoming.subjectType !== undefined
          ? {
              subjectType: normaliseSubjectType(
                incoming.subjectType,
                editableMetadata.code,
              ),
            }
          : {}),

        updatedAt: new Date(),
      };

      // ----------------------------------------------------
      // UPDATE ACADEMIC FIELDS ONLY
      // ----------------------------------------------------

      await hodPrisma.academic_subjects.update({
        where: {
          id: existingSubject.id,
        },

        data: academicData,
      });
    }

    // ------------------------------------------------------
    // FETCH UPDATED SUBJECTS
    // ------------------------------------------------------

    const updatedSubjects = await hodPrisma.academic_subjects.findMany({
      where: {
        academicSemesterId: existingSemester.id,
      },

      orderBy: {
        courseCode: "asc",
      },
    });

    // ------------------------------------------------------
    // CALCULATE SEMESTER SUMMARY
    //
    // IMPORTANT:
    // calculateSemester() uses credits FROM DATABASE.
    //
    // It does NOT use credits from the frontend.
    // ------------------------------------------------------

    const calculated = calculateSemester(updatedSubjects);

    // ------------------------------------------------------
    // UPDATE SEMESTER SUMMARY
    // ------------------------------------------------------

    await hodPrisma.academic_semesters.update({
      where: {
        id: existingSemester.id,
      },

      data: {
        status: calculated.status,

        entryStatus: "SUBMITTED",

        sgpa: calculated.sgpa,

        // Recalculated from the updated subject credits.
        totalCredits: calculated.totalCredits,

        creditsEarned: calculated.creditsEarned,

        backlogs: calculated.backlogs,

        updatedAt: new Date(),
      },
    });

    // ------------------------------------------------------
    // FETCH ALL SEMESTERS
    // ------------------------------------------------------

    const allSemesters = await hodPrisma.academic_semesters.findMany({
      where: {
        studentId: student.id,
      },

      include: {
        subjects: true,
      },
    });

    // ------------------------------------------------------
    // RECALCULATE STUDENT SUMMARY
    // ------------------------------------------------------

    const overall = calculateOverallAcademicValues(allSemesters);

    // ------------------------------------------------------
    // UPDATE STUDENT SUMMARY
    // ------------------------------------------------------

    await hodPrisma.students.update({
      where: {
        id: student.id,
      },

      data: {
        academicSetupCompleted: true,

        totalCredits: overall.totalCredits,

        currentCGPA: overall.currentCGPA,

        overallAttendance: overall.overallAttendance,

        academicStanding: overall.academicStanding,

        updatedAt: new Date(),
      },
    });

    // ------------------------------------------------------
    // RETURN FRESH SEMESTER
    // ------------------------------------------------------

    const result = await hodPrisma.academic_semesters.findUnique({
      where: {
        id: existingSemester.id,
      },

      include: {
        subjects: {
          orderBy: {
            courseCode: "asc",
          },
        },
      },
    });

    return result;
  }

  // ========================================================
  // GET BACKLOGS
  // ========================================================

  async getBacklogs(userId) {
    const student = await findStudentByUserId(userId);

    const backlogs = await hodPrisma.academic_backlogs.findMany({
      where: {
        studentId: student.id,
      },

      orderBy: [
        {
          status: "asc",
        },

        {
          semesterNumber: "asc",
        },

        {
          createdAt: "asc",
        },
      ],
    });

    return {
      backlogs,

      activeCount: backlogs.filter((backlog) => backlog.status === "ACTIVE")
        .length,

      clearedCount: backlogs.filter((backlog) => backlog.status === "CLEARED")
        .length,
    };
  }

  // ========================================================
  // CREATE BACKLOG
  // ========================================================

  async createBacklog(userId, body) {
    const student = await findStudentByUserId(userId);

    const subjectCode = String(body.subjectCode || "")
      .trim()
      .toUpperCase();

    const subjectName = String(body.subjectName || "").trim();

    const semesterNumber = Number(body.semesterNumber);

    if (!subjectCode) {
      throw new ApiError(400, "Subject code is required");
    }

    if (!subjectName) {
      throw new ApiError(400, "Subject name is required");
    }

    if (
      !Number.isInteger(semesterNumber) ||
      semesterNumber < 1 ||
      semesterNumber > 8
    ) {
      throw new ApiError(400, "Semester number must be between 1 and 8");
    }

    const existingBacklog = await hodPrisma.academic_backlogs.findFirst({
      where: {
        studentId: student.id,

        subjectCode: {
          equals: subjectCode,

          mode: "insensitive",
        },

        semesterNumber,

        status: "ACTIVE",
      },
    });

    if (existingBacklog) {
      throw new ApiError(
        409,
        "This subject is already listed as an active backlog for this semester",
      );
    }

    return hodPrisma.academic_backlogs.create({
      data: {
        id: crypto.randomUUID(),

        studentId: student.id,

        subjectCode,

        subjectName,

        semesterNumber,

        status: "ACTIVE",

        createdAt: new Date(),

        updatedAt: new Date(),
      },
    });
  }

  // ========================================================
  // UPDATE BACKLOG
  // ========================================================

  async updateBacklog(userId, backlogId, body) {
    const student = await findStudentByUserId(userId);

    const backlog = await hodPrisma.academic_backlogs.findFirst({
      where: {
        id: backlogId,

        studentId: student.id,
      },
    });

    if (!backlog) {
      throw new ApiError(404, "Backlog record not found");
    }

    if (backlog.status === "CLEARED") {
      throw new ApiError(400, "A cleared backlog cannot be edited");
    }

    const subjectCode = String(body.subjectCode || "")
      .trim()
      .toUpperCase();

    const subjectName = String(body.subjectName || "").trim();

    const semesterNumber = Number(body.semesterNumber);

    if (!subjectCode) {
      throw new ApiError(400, "Subject code is required");
    }

    if (!subjectName) {
      throw new ApiError(400, "Subject name is required");
    }

    if (
      !Number.isInteger(semesterNumber) ||
      semesterNumber < 1 ||
      semesterNumber > 8
    ) {
      throw new ApiError(400, "Semester number must be between 1 and 8");
    }

    const duplicate = await hodPrisma.academic_backlogs.findFirst({
      where: {
        studentId: student.id,

        subjectCode: {
          equals: subjectCode,

          mode: "insensitive",
        },

        semesterNumber,

        status: "ACTIVE",

        NOT: {
          id: backlogId,
        },
      },
    });

    if (duplicate) {
      throw new ApiError(
        409,
        "This subject is already listed as an active backlog for this semester",
      );
    }

    return hodPrisma.academic_backlogs.update({
      where: {
        id: backlogId,
      },

      data: {
        subjectCode,

        subjectName,

        semesterNumber,

        updatedAt: new Date(),
      },
    });
  }

  // ========================================================
  // DELETE BACKLOG
  // ========================================================

  async deleteBacklog(userId, backlogId) {
    const student = await findStudentByUserId(userId);

    const backlog = await hodPrisma.academic_backlogs.findFirst({
      where: {
        id: backlogId,

        studentId: student.id,
      },
    });

    if (!backlog) {
      throw new ApiError(404, "Backlog record not found");
    }

    await hodPrisma.academic_backlogs.delete({
      where: {
        id: backlogId,
      },
    });

    return {
      id: backlogId,

      deleted: true,
    };
  }

  // ========================================================
  // CLEAR BACKLOG
  // ========================================================

  async clearBacklog(userId, backlogId, body) {
    const student = await findStudentByUserId(userId);

    const backlog = await hodPrisma.academic_backlogs.findFirst({
      where: {
        id: backlogId,

        studentId: student.id,
      },
    });

    if (!backlog) {
      throw new ApiError(404, "Backlog record not found");
    }

    if (backlog.status === "CLEARED") {
      throw new ApiError(400, "This backlog has already been cleared");
    }

    const clearedSemesterNumber = Number(body.clearedSemesterNumber);

    const clearedGrade = String(body.clearedGrade || "").trim();

    const clearedMarks =
      body.clearedMarks === "" ||
      body.clearedMarks === null ||
      body.clearedMarks === undefined
        ? null
        : Number(body.clearedMarks);

    if (
      !Number.isInteger(clearedSemesterNumber) ||
      clearedSemesterNumber < 1 ||
      clearedSemesterNumber > 8
    ) {
      throw new ApiError(400, "Cleared semester must be between 1 and 8");
    }

    if (!clearedGrade) {
      throw new ApiError(400, "Cleared grade is required");
    }

    if (
      clearedMarks !== null &&
      (!Number.isFinite(clearedMarks) || clearedMarks < 0)
    ) {
      throw new ApiError(
        400,
        "Cleared marks must be a valid non-negative number",
      );
    }

    return hodPrisma.academic_backlogs.update({
      where: {
        id: backlogId,
      },

      data: {
        status: "CLEARED",

        clearedSemesterNumber,

        clearedGrade,

        clearedMarks,

        clearedAt: new Date(),

        updatedAt: new Date(),
      },
    });
  }
}

export default new AcademicService();
