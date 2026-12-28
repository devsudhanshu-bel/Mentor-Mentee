// The university's 4-point scale, printed on every marks card
// ("Details of Grade"). Keep in sync with the frontend's marksCardPaste.js.
export const GRADE_POINTS = {
  O: 4,
  "A+": 3.6,
  A: 3.2,
  "B+": 2.8,
  B: 2.4,
  C: 2,
  P: 1.6,
  F: 0,
};

export const MAX_GRADE_POINT = 4;

/** The subjects of a semester as every marks card shows them. */
export const MARKS_CARD_SUBJECTS = {
  // Extracurricular hours are kept for attendance only; they are not a course.
  where: { NOT: { courseName: { equals: "Extracurricular", mode: "insensitive" } } },
  orderBy: { courseCode: "asc" },
  include: { components: true, attempts: { orderBy: { examMonth: "asc" } } },
};

/** Subjects without a course code are stored with a made-up one; never show it. */
export const realCourseCode = (code) => (/^(NOCODE|ATT)-/.test(code ?? "") ? null : code);

/** Known grades always use the scale; anything else keeps its typed point. */
export const gradePointOf = ({ grade, gradePoint }) =>
  GRADE_POINTS[grade] ?? (gradePoint === null || gradePoint === undefined ? null : Number(gradePoint));

/** Section name for honours and minors courses. */
export const ADDITIONAL = "Additional Credit Courses";

export const isAdditional = (subject) => /additional\s+credit/i.test(subject.courseCategory ?? "");

/** Typed in the form used before December 2026: a marks card always saves the exam result as an attempt. */
export const isOldMark = (subject) => Boolean(subject.grade) && !isAdditional(subject) && !subject.attempts?.length;

/** The student has to paste this semester's marks card again before its GPA is shown. */
export const needsUpdate = (semester) => (semester?.subjects ?? []).some(isOldMark);

/** Additional credit courses count towards credits but not towards GPA. */
export const countsTowardsGpa = (subject) =>
  !isAdditional(subject) && Number.isFinite(gradePointOf(subject) ?? NaN);
