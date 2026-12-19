import ApiError from "./ApiError.js";

export const MIN_SEMESTER = 1;
export const MAX_SEMESTER = 8;
export const MAX_SUBJECT_CREDITS = 10;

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

/**
 * Parses a student's stored semester label (e.g. "4", "Semester 4", "IV", "Semester IV")
 * into an integer 1..8, or null when missing/invalid.
 */
export const getCurrentSemesterNumber = (semester) => {
  if (semester === null || semester === undefined || semester === "") {
    return null;
  }

  const value = String(semester).trim().toUpperCase();

  const numericMatch = value.match(/^(?:SEMESTER\s*|SEM\s*)?(\d+)$/);
  if (numericMatch) {
    const numeric = Number(numericMatch[1]);
    return numeric >= MIN_SEMESTER && numeric <= MAX_SEMESTER ? numeric : null;
  }

  const romanMatch = value.match(
    /^(?:SEMESTER\s*|SEM\s*)?(VIII|VII|VI|V|IV|III|II|I)$/,
  );
  if (romanMatch) {
    return ROMAN_TO_NUMBER[romanMatch[1]] ?? null;
  }

  return null;
};

/**
 * Enforces that academic record saves and edits apply only to completed past semesters
 * strictly earlier than the student's authoritative current semester.
 */
export const assertAcademicSemesterEditable = (
  studentSemester,
  requestedSemester,
) => {
  const currentSemester = getCurrentSemesterNumber(studentSemester);

  if (currentSemester === null) {
    throw new ApiError(
      409,
      "Student semester is not assigned. Contact the administrator.",
    );
  }

  if (requestedSemester >= currentSemester) {
    throw new ApiError(
      403,
      `Semester ${requestedSemester} is currently locked and cannot be edited`,
    );
  }

  return currentSemester;
};

/**
 * Enforces the future-semester boundary for attendance operations (save, preview, clear).
 * Current and past semesters are permitted; future semesters and unset enrollment are rejected.
 */
export const assertAttendanceSemesterAllowed = (
  studentSemester,
  requestedSemester,
) => {
  const currentSemester = getCurrentSemesterNumber(studentSemester);

  if (currentSemester === null) {
    throw new ApiError(
      409,
      "Student semester is missing or invalid. Please contact the administrator.",
    );
  }

  if (requestedSemester > currentSemester) {
    throw new ApiError(403, "Future semesters are currently locked.");
  }

  return currentSemester;
};

/**
 * Validates subject credits as an integer in [0, MAX_SUBJECT_CREDITS] without accepting
 * JS coercions of booleans, arrays, objects, or empty/whitespace strings.
 */
export const validateSubjectCredits = (
  rawCredits,
  subjectLabel,
  { required = false } = {},
) => {
  if (rawCredits === undefined || rawCredits === null) {
    if (!required) {
      return 0;
    }

    throw new ApiError(
      400,
      `Credits for ${subjectLabel} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`,
    );
  }

  if (
    typeof rawCredits === "boolean" ||
    Array.isArray(rawCredits) ||
    typeof rawCredits === "object"
  ) {
    throw new ApiError(
      400,
      `Credits for ${subjectLabel} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`,
    );
  }

  let numeric;
  if (typeof rawCredits === "string") {
    const trimmed = rawCredits.trim();
    if (!trimmed || !/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
      throw new ApiError(
        400,
        `Credits for ${subjectLabel} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`,
      );
    }
    numeric = Number(trimmed);
  } else if (typeof rawCredits === "number") {
    numeric = rawCredits;
  } else {
    throw new ApiError(
      400,
      `Credits for ${subjectLabel} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`,
    );
  }

  if (
    !Number.isInteger(numeric) ||
    numeric < 0 ||
    numeric > MAX_SUBJECT_CREDITS
  ) {
    throw new ApiError(
      400,
      `Credits for ${subjectLabel} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`,
    );
  }

  return numeric;
};
