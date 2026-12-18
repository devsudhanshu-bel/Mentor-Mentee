// Limits for student-entered academic data.
// Keep these in sync with MARK_LIMITS and friends in
// Backend src/modules/Mentee/academics/services/academic.service.js.

export const MARK_LIMITS = {
  cia1: 20,
  mse: 50,
  cia3: 20,
  ese: 100,
};

export const MARK_LABELS = {
  cia1: "CIA 1",
  mse: "MSE",
  cia3: "CIA 3",
  ese: "ESE",
};

export const MAX_SUBJECT_MAXIMUM_MARKS = 200;

export const MAX_SUBJECT_CREDITS = 10;

export const MAX_GRADE_POINT = 10;

const toNumberOrNull = (value) => {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

// Sum of the entered components, or null when none are entered.
export const calculateTotalMarks = (subject) => {
  const values = Object.keys(MARK_LIMITS)
    .map((field) => toNumberOrNull(subject?.[field]))
    .filter((value) => value !== null);

  if (values.length === 0) return null;

  return values.reduce((total, value) => total + value, 0);
};

// Returns an error message, or "" when the subject is valid.
// maxField / totalField let callers use their own field names.
export const validateSubjectMarks = (
  subject,
  { maxField = "maximumMarks", totalField = "totalMarksObtained", label = "this subject" } = {},
) => {
  for (const [field, limit] of Object.entries(MARK_LIMITS)) {
    const value = toNumberOrNull(subject?.[field]);
    if (value !== null && (value < 0 || value > limit)) {
      return `${MARK_LABELS[field]} for ${label} must be between 0 and ${limit}.`;
    }
  }

  const credits = toNumberOrNull(subject?.credits);
  if (
    credits !== null &&
    (!Number.isInteger(credits) || credits < 0 || credits > MAX_SUBJECT_CREDITS)
  ) {
    return `Credits for ${label} must be a whole number between 0 and ${MAX_SUBJECT_CREDITS}.`;
  }

  const maximum = toNumberOrNull(subject?.[maxField]);
  if (maximum !== null && (maximum <= 0 || maximum > MAX_SUBJECT_MAXIMUM_MARKS)) {
    return `Maximum marks for ${label} must be between 1 and ${MAX_SUBJECT_MAXIMUM_MARKS}.`;
  }

  const total = toNumberOrNull(subject?.[totalField]);
  if (total !== null && total < 0) {
    return `Total marks for ${label} cannot be negative.`;
  }
  if (total !== null && maximum !== null && total > maximum) {
    return `Total marks for ${label} (${total}) cannot exceed the maximum marks (${maximum}).`;
  }

  const gradePoint = toNumberOrNull(subject?.gradePoint);
  if (gradePoint !== null && (gradePoint < 0 || gradePoint > MAX_GRADE_POINT)) {
    return `Grade point for ${label} must be between 0 and ${MAX_GRADE_POINT}.`;
  }

  return "";
};
