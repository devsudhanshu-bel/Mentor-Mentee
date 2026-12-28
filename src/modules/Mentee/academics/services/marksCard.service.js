// The college marks card: Theory/Practical rows, the CIA 1/2/3 split-up and
// supplementary results. Attendance comes first; it creates the subjects.
import crypto from "crypto";
import hodPrisma from "../../../../config/prisma.hod.js";
import ApiError from "../../../../utils/ApiError.js";
import { ADDITIONAL, GRADE_POINTS, MARKS_CARD_SUBJECTS, isAdditional, isOldMark } from "../../../../utils/grading.util.js";
import {
  assertAcademicSemesterEditable,
  getCurrentSemesterNumber,
  assertAttendanceSemesterAllowed,
  validateSubjectCredits,
} from "../../../../utils/academicValidation.js";
import { calculateOverallAcademicValues, calculateSemester } from "./academic.service.js";

const TRANSACTION = { maxWait: 10000, timeout: 20000 };
const MAX_MARKS = 200;
const COMPONENT_FIELDS = [
  "ciaMaximum", "ciaMinimum", "ciaMarks",
  "attendanceMaximum", "attendanceMarks",
  "eseMaximum", "eseMinimum", "eseMarks",
];
const NO_CODE = "NOCODE-";

// The college has no attendance records for Semesters 1 and 2, so their marks
// card brings its own subjects. Keep in sync with the frontend's marksCard.js.
const FIRST_SEMESTER_WITH_ATTENDANCE = 3;

const bad = (message) => new ApiError(400, message);

// "BASICS OF A & B" and "Basics of A and B" are the same subject.
export const nameKey = (name) =>
  String(name ?? "").toUpperCase().replace(/&/g, " AND ").replace(/[^A-Z0-9]/g, "");

/** Stands in for a missing course code. Long names that start alike stay different. */
const madeUpCode = (name) => {
  const key = nameKey(name);
  const hash = () => crypto.createHash("sha256").update(key).digest("hex").slice(0, 8).toUpperCase();
  return NO_CODE + (key.length > 50 ? key.slice(0, 42) + hash() : key);
};

/* ----------------------------------------------------------
   CHECK WHAT THE BROWSER SENT
---------------------------------------------------------- */

const mark = (value, label, maximum = MAX_MARKS) => {
  if (value === null || value === undefined || value === "") return null;
  const number = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(number) || number < 0 || number > maximum) {
    throw bad(`${label} must be between 0 and ${maximum}.`);
  }
  return number;
};

const cleanComponents = (components, subject) => {
  if (!Array.isArray(components) || components.length > 2) throw bad(`Marks for ${subject} are not valid.`);
  const types = new Set();

  return components.map((raw) => {
    const type = String(raw?.type ?? "").toUpperCase();
    if (!["THEORY", "PRACTICAL"].includes(type) || types.has(type)) {
      throw bad(`${subject} must have at most one Theory and one Practical row.`);
    }
    types.add(type);

    const row = { type };
    for (const field of COMPONENT_FIELDS) row[field] = mark(raw[field], `${subject} ${type.toLowerCase()} marks`);
    for (const [part, label] of [["cia", "CIA"], ["attendance", "Attendance"], ["ese", "ESE"]]) {
      const [marks, maximum] = [row[`${part}Marks`], row[`${part}Maximum`]];
      if (marks !== null && maximum !== null && marks > maximum) {
        throw bad(`${label} marks for ${subject} (${marks}) cannot be more than ${maximum}.`);
      }
    }
    return row;
  });
};

const cleanSubject = (raw) => {
  const name = String(raw?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!nameKey(name)) throw bad("Every subject needs a name.");

  const components = cleanComponents(raw.components ?? [], name);
  const maximumMarks = mark(raw.maximumMarks, `Maximum marks for ${name}`);
  const totalMarks = mark(raw.totalMarks, `Total marks for ${name}`, maximumMarks ?? MAX_MARKS);
  const grade = raw.grade ? String(raw.grade).trim().toUpperCase() : null;
  if (grade && !Object.hasOwn(GRADE_POINTS, grade)) throw bad(`The grade "${grade.slice(0, 5)}" for ${name} is not valid.`);

  const parts = components.flatMap((c) => [c.ciaMarks, c.attendanceMarks, c.eseMarks]).filter((v) => v !== null);
  const sum = parts.reduce((total, value) => total + value, 0);
  // Half marks may be rounded on the card, so a difference below 1 is fine.
  if (totalMarks !== null && parts.length && Math.abs(sum - totalMarks) >= 1) {
    throw bad(`${name}: CIA, attendance and ESE add up to ${sum}, but the total is ${totalMarks}.`);
  }

  return {
    id: raw.id ? String(raw.id) : null,
    addNew: raw.addNew === true,
    name,
    courseCode: String(raw.courseCode ?? "").trim().toUpperCase().slice(0, 64),
    category: raw.category ? String(raw.category).replace(/\s+/g, " ").trim().slice(0, 100) : null,
    components,
    maximumMarks,
    minimumMarks: mark(raw.minimumMarks, `Minimum marks for ${name}`),
    totalMarks,
    credits: validateSubjectCredits(raw.credits ?? 0, name, { required: true }),
    grade,
  };
};

const cleanSubjects = (subjects) => {
  if (!Array.isArray(subjects) || !subjects.length) throw bad("At least one subject is required.");
  if (subjects.length > 30) throw bad("Too many subjects.");
  return subjects.map(cleanSubject);
};

const cleanMonth = (value) => {
  const match = String(value ?? "").match(/^(20\d{2})-(0[1-9]|1[0-2])$/);
  if (!match) throw bad("Choose the month and year of the exam.");
  const month = new Date(`${match[0]}-01T00:00:00.000Z`);
  if (month > new Date()) throw bad("The exam month cannot be in the future.");
  return month;
};

const semesterNumberOf = (value) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 8) throw bad("Semester number must be between 1 and 8.");
  return number;
};

/* ----------------------------------------------------------
   FIND THE STUDENT, SEMESTER AND SUBJECTS
---------------------------------------------------------- */

const loadStudent = async (userId, registerNumber) => {
  const student = await hodPrisma.students.findUnique({
    where: { userAccountId: userId },
    select: { id: true, registerNumber: true, semester: true },
  });
  if (!student) throw new ApiError(404, "Student profile not found");

  // Stops a friend's page being pasted by mistake. Typed marks have no number.
  if (registerNumber && String(registerNumber).trim().toUpperCase() !== student.registerNumber.trim().toUpperCase()) {
    throw new ApiError(403, "This page belongs to a different register number. Please paste your own.");
  }
  return student;
};

const loadSemester = async (tx, studentId, semesterNumber, { create = false, current = false } = {}) => {
  const semester = await tx.academic_semesters.findUnique({
    where: { studentId_semesterNumber: { studentId, semesterNumber } },
    include: { subjects: { include: { components: true, attempts: true } } },
  });
  if (semester?.subjects.some((subject) => subject.classesHeld > 0)) return semester;

  // The current semester gets its attendance once, after it ends.
  if (!current && semesterNumber >= FIRST_SEMESTER_WITH_ATTENDANCE) {
    throw new ApiError(409, `Add your attendance for Semester ${semesterNumber} first.`);
  }
  if (!create && !semester?.subjects.length) {
    throw new ApiError(409, `Add your Semester ${semesterNumber} marks card first.`);
  }
  if (semester) return { ...semester, withoutAttendance: true };

  const row = await tx.academic_semesters.create({
    data: {
      id: crypto.randomUUID(), studentId, semesterNumber,
      status: "LOCKED", entryStatus: "DRAFT", updatedAt: new Date(),
    },
  });
  return { ...row, subjects: [], withoutAttendance: true };
};

/** Pairs each sent subject with a saved one: by id, then course code, then name. */
const matchSubjects = (sent, saved) => {
  const used = new Set();
  const unmatched = [];
  const pairs = sent.map((subject) => {
    let match;
    if (subject.id) {
      match = saved.find((item) => item.id === subject.id);
      if (!match) throw bad(`${subject.name} does not belong to this semester.`);
    } else {
      match =
        (subject.courseCode && saved.find((item) => item.courseCode.trim().toUpperCase() === subject.courseCode)) ||
        saved.find((item) => nameKey(item.courseName) === nameKey(subject.name));
    }
    if (!match) {
      unmatched.push(subject);
      return { subject, match: null };
    }
    if (used.has(match.id)) throw bad(`${subject.name} was sent more than once.`);
    used.add(match.id);
    return { subject, match };
  });
  return { pairs, unmatched };
};

const stopIfUnmatched = (unmatched, semesterNumber) => {
  if (!unmatched.length) return;
  throw new ApiError(
    409,
    `Not found in your Semester ${semesterNumber} attendance: ${unmatched.map((s) => s.name).join(", ")}. Choose the matching subject for each.`,
  );
};

/** The CIA page does not say its semester, so an older page is recognised by its subjects. */
const stopIfOtherSemester = async (tx, studentId, semesterNumber, subjects) => {
  const names = subjects.map((subject) => nameKey(subject.name));
  if (new Set(names).size !== names.length) throw bad("A subject was sent more than once.");
  const others = await tx.academic_semesters.findMany({ where: { studentId }, include: { subjects: true } });
  for (const other of others) {
    if (other.semesterNumber === semesterNumber) continue;
    const known = new Set(other.subjects.map((subject) => nameKey(subject.courseName)));
    if (names.filter((name) => known.has(name)).length * 2 > names.length) {
      throw new ApiError(409, `This CIA page is for Semester ${other.semesterNumber}, but you opened Semester ${semesterNumber}.`);
    }
  }
};

/* ----------------------------------------------------------
   RESULTS
---------------------------------------------------------- */

/** A pass always beats a fail; then the higher total; then the later exam. */
export const bestAttempt = (attempts) =>
  [...attempts].sort(
    (a, b) =>
      (b.grade !== "F") - (a.grade !== "F") ||
      (b.totalMarksObtained ?? -1) - (a.totalMarksObtained ?? -1) ||
      (b.examMonth?.getTime() ?? 0) - (a.examMonth?.getTime() ?? 0),
  )[0] ?? null;

const eseOf = (components, type) => components.find((c) => c.type === type)?.eseMarks ?? null;

const attemptData = (subject) => ({
  theoryEseMarks: eseOf(subject.components, "THEORY"),
  practicalEseMarks: eseOf(subject.components, "PRACTICAL"),
  totalMarksObtained: subject.totalMarks,
  grade: subject.grade,
});

// Keeps the older "subject type" filters working.
const subjectTypeOf = (category) => {
  if (/open\s+elective/i.test(category ?? "")) return "OPEN_ELECTIVE";
  if (/ability\s+enhancement/i.test(category ?? "")) return "ABILITY_ENHANCEMENT";
  if (/elective/i.test(category ?? "")) return "ELECTIVE";
  if (/^core/i.test(category ?? "")) return "CORE";
  return undefined;
};

const saveComponent = (tx, academicSubjectId, type, data) =>
  tx.academic_subject_components.upsert({
    where: { academicSubjectId_componentType: { academicSubjectId, componentType: type } },
    create: { id: crypto.randomUUID(), academicSubjectId, componentType: type, ...data },
    update: data,
  });

/** Puts the best attempt's marks on the subject, so the card shows the final result. */
const applyBest = async (tx, subjectId) => {
  const attempts = await tx.academic_subject_attempts.findMany({ where: { academicSubjectId: subjectId } });
  const best = bestAttempt(attempts);
  if (!best) return null;

  for (const [type, eseMarks] of [["THEORY", best.theoryEseMarks], ["PRACTICAL", best.practicalEseMarks]]) {
    await tx.academic_subject_components.updateMany({
      where: { academicSubjectId: subjectId, componentType: type },
      data: { eseMarks },
    });
  }
  const ese = [best.theoryEseMarks, best.practicalEseMarks].filter((value) => value !== null);
  await tx.academic_subjects.update({
    where: { id: subjectId },
    data: {
      ese: ese.length ? ese.reduce((a, b) => a + b, 0) : null,
      totalMarksObtained: best.totalMarksObtained,
      grade: best.grade,
      gradePoint: GRADE_POINTS[best.grade],
      updatedAt: new Date(),
    },
  });
  return { best, failedBefore: attempts.some((attempt) => attempt.grade === "F") };
};

/** Keeps the student's backlog list in step with the marks card. */
const syncBacklog = async (tx, { studentId, semesterNumber, subject, best, failedBefore }) => {
  // By code or name, because students can edit a backlog's code themselves.
  const code = subject.courseCode.trim().toUpperCase();
  const rows = (await tx.academic_backlogs.findMany({ where: { studentId, semesterNumber } })).filter(
    (row) => row.subjectCode.trim().toUpperCase() === code || nameKey(row.subjectName) === nameKey(subject.courseName),
  );
  const active = rows.find((row) => row.status === "ACTIVE");
  const cleared = rows.find((row) => row.status === "CLEARED");
  const now = new Date();

  if (best.grade === "F") {
    const open = { status: "ACTIVE", clearedSemesterNumber: null, clearedGrade: null, clearedMarks: null, clearedAt: null, updatedAt: now };
    if (active) return;
    if (cleared) await tx.academic_backlogs.update({ where: { id: cleared.id }, data: open });
    else {
      await tx.academic_backlogs.create({
        data: {
          id: crypto.randomUUID(), studentId, semesterNumber,
          subjectCode: subject.courseCode, subjectName: subject.courseName,
          ...open, createdAt: now,
        },
      });
    }
    return;
  }

  const done = { status: "CLEARED", clearedGrade: best.grade, clearedMarks: best.totalMarksObtained, clearedAt: best.examMonth ?? now, updatedAt: now };
  if (active) await tx.academic_backlogs.update({ where: { id: active.id }, data: done });
  else if (!cleared && failedBefore) {
    await tx.academic_backlogs.create({
      data: {
        id: crypto.randomUUID(), studentId, semesterNumber,
        subjectCode: subject.courseCode, subjectName: subject.courseName,
        ...done, createdAt: now,
      },
    });
  }
};

/** Recalculates the semester GPA and the student's CGPA, credits and standing. */
const refreshTotals = async (tx, studentId, semesterId, { submitted = true } = {}) => {
  const subjects = await tx.academic_subjects.findMany({ where: { academicSemesterId: semesterId } });
  const totals = calculateSemester(subjects);
  await tx.academic_semesters.update({
    where: { id: semesterId },
    data: {
      // Honours alone do not complete a semester; its marks card does.
      ...(submitted ? { status: totals.status, entryStatus: "SUBMITTED" } : {}),
      sgpa: totals.sgpa,
      totalCredits: totals.totalCredits, creditsEarned: totals.creditsEarned, backlogs: totals.backlogs,
      updatedAt: new Date(),
    },
  });

  const semesters = await tx.academic_semesters.findMany({ where: { studentId }, include: { subjects: true } });
  await tx.students.update({
    where: { id: studentId },
    data: { academicSetupCompleted: true, ...calculateOverallAcademicValues(semesters), updatedAt: new Date() },
  });
};

const readCard = (tx, semesterId) =>
  tx.academic_semesters.findUnique({
    where: { id: semesterId },
    include: { subjects: MARKS_CARD_SUBJECTS },
  });

/** Saves one subject of a card with its regular exam result. */
const saveResult = async (tx, semesterId, subject, match) => {
  const type = subjectTypeOf(subject.category);
  const data = {
    credits: subject.credits,
    courseCategory: subject.category,
    maximumMarks: subject.maximumMarks,
    minimumMarks: subject.minimumMarks,
    totalMarksObtained: subject.totalMarks,
    grade: subject.grade,
    gradePoint: subject.grade ? GRADE_POINTS[subject.grade] : null,
    ...(type ? { subjectType: type } : {}),
    updatedAt: new Date(),
  };
  const row = match
    ? await tx.academic_subjects.update({ where: { id: match.id }, data })
    : await tx.academic_subjects.create({
        data: {
          id: crypto.randomUUID(),
          academicSemesterId: semesterId,
          courseCode: subject.courseCode || madeUpCode(subject.name),
          courseName: subject.name,
          ...data,
        },
      });

  // The CIA 1/2/3 split-up is saved separately and is left as it is.
  for (const { type: componentType, ...marks } of subject.components) {
    await saveComponent(tx, row.id, componentType, marks);
  }
  await tx.academic_subject_components.deleteMany({
    where: { academicSubjectId: row.id, componentType: { notIn: subject.components.map((c) => c.type) } },
  });

  const regular = match?.attempts.find((attempt) => attempt.examType === "REGULAR");
  if (!subject.grade) {
    if (regular) await tx.academic_subject_attempts.delete({ where: { id: regular.id } });
  } else if (regular) {
    await tx.academic_subject_attempts.update({ where: { id: regular.id }, data: attemptData(subject) });
  } else {
    await tx.academic_subject_attempts.create({
      data: { id: crypto.randomUUID(), academicSubjectId: row.id, examType: "REGULAR", ...attemptData(subject) },
    });
  }

  const result = await applyBest(tx, row.id);
  return { row, result };
};

/**
 * Subjects typed in the old form under another name than the card uses would
 * count twice. The student sees them before saving; attendance is kept.
 */
const removeOldSubjects = async (tx, { studentId, semesterNumber, ids, saved, pairs }) => {
  const kept = new Set(pairs.map(({ match }) => match?.id));
  const old = saved.filter((subject) => ids.has(subject.id) && isOldMark(subject) && !kept.has(subject.id));
  for (const subject of old) {
    await tx.academic_backlogs.deleteMany({ where: { studentId, semesterNumber, subjectCode: subject.courseCode, subjectName: subject.courseName } });
    if (subject.classesHeld > 0) {
      await tx.academic_subjects.update({
        where: { id: subject.id },
        data: { grade: null, gradePoint: null, totalMarksObtained: null, maximumMarks: null, cia1: null, mse: null, cia3: null, ese: null, updatedAt: new Date() },
      });
    } else await tx.academic_subjects.delete({ where: { id: subject.id } });
  }
};

/* ----------------------------------------------------------
   SAVE
---------------------------------------------------------- */

export const saveMarksCard = async (userId, semester, body) => {
  const semesterNumber = semesterNumberOf(semester);
  const subjects = cleanSubjects(body?.subjects);
  const student = await loadStudent(userId, body?.registerNumber);
  assertAcademicSemesterEditable(student.semester, semesterNumber);

  return hodPrisma.$transaction(async (tx) => {
    const saved = await loadSemester(tx, student.id, semesterNumber, { create: true });
    const { pairs, unmatched } = matchSubjects(subjects, saved.subjects);
    if (!saved.withoutAttendance) stopIfUnmatched(unmatched.filter((subject) => !subject.addNew), semesterNumber);
    const names = unmatched.map((subject) => nameKey(subject.name));
    if (new Set(names).size !== names.length) throw bad("A subject was sent more than once.");

    for (const { subject, match } of pairs) {
      const { row, result } = await saveResult(tx, saved.id, subject, match);
      if (result) await syncBacklog(tx, { studentId: student.id, semesterNumber, subject: row, ...result });
    }
    if (Array.isArray(body?.removeSubjects)) {
      await removeOldSubjects(tx, { studentId: student.id, semesterNumber, ids: new Set(body.removeSubjects), saved: saved.subjects, pairs });
    }

    await refreshTotals(tx, student.id, saved.id);
    return readCard(tx, saved.id);
  }, TRANSACTION);
};

export const saveSupplementary = async (userId, semester, body) => {
  const semesterNumber = semesterNumberOf(semester);
  const examMonth = cleanMonth(body?.examMonth);
  const subjects = cleanSubjects(body?.subjects);
  const student = await loadStudent(userId, body?.registerNumber);
  assertAcademicSemesterEditable(student.semester, semesterNumber);
  const ungraded = subjects.find((subject) => !subject.grade);
  if (ungraded) throw bad(`The grade for ${ungraded.name} is required.`);

  return hodPrisma.$transaction(async (tx) => {
    const saved = await loadSemester(tx, student.id, semesterNumber);
    const { pairs, unmatched } = matchSubjects(subjects, saved.subjects);
    stopIfUnmatched(unmatched, semesterNumber);

    const updated = [];
    const ignored = [];
    for (const { subject, match } of pairs) {
      if (!match.grade) throw new ApiError(409, `Add the regular marks card for Semester ${semesterNumber} first.`);
      if (match.grade !== "F" && !match.attempts.some((attempt) => attempt.grade === "F")) {
        ignored.push(match.courseName); // never failed, so a second result does not apply
        continue;
      }

      // Marks typed before this feature have no attempt yet: keep them as the first one.
      if (!match.attempts.some((attempt) => attempt.examType === "REGULAR")) {
        await tx.academic_subject_attempts.create({
          data: {
            id: crypto.randomUUID(), academicSubjectId: match.id, examType: "REGULAR",
            theoryEseMarks: match.ese, practicalEseMarks: null,
            totalMarksObtained: match.totalMarksObtained, grade: match.grade,
          },
        });
      }
      for (const { type, ...marks } of subject.components) {
        if (!match.components.some((component) => component.componentType === type)) {
          await saveComponent(tx, match.id, type, marks);
        }
      }

      const data = attemptData(subject);
      await tx.academic_subject_attempts.upsert({
        where: {
          academicSubjectId_examType_examMonth: { academicSubjectId: match.id, examType: "SUPPLEMENTARY", examMonth },
        },
        create: { id: crypto.randomUUID(), academicSubjectId: match.id, examType: "SUPPLEMENTARY", examMonth, ...data },
        update: data,
      });
      const result = await applyBest(tx, match.id);
      await syncBacklog(tx, { studentId: student.id, semesterNumber, subject: match, ...result });
      updated.push({ courseName: match.courseName, grade: result.best.grade, cleared: result.best.grade !== "F" });
    }

    if (!updated.length) throw new ApiError(409, "None of these subjects was failed, so there is nothing to update.");
    await refreshTotals(tx, student.id, saved.id);
    return { semester: await readCard(tx, saved.id), updated, ignored };
  }, TRANSACTION);
};

/**
 * Honours and minors courses. One page covers all semesters, so
 * each subject goes to its own. They earn credits but do not change the GPA.
 * A semester that is not ready yet is reported back instead of failing the rest.
 */
export const saveHonours = async (userId, body) => {
  const subjects = cleanSubjects(body?.subjects).map((subject, index) => {
    const title = String(subject.category ?? "").slice(0, 70);
    if (!/^(honou?rs?|minors?)\b/i.test(title)) throw bad("This is not an honours or minors course.");
    return { ...subject, category: `${ADDITIONAL}: ${title}`, semester: semesterNumberOf(body.subjects[index].semester) };
  });
  const student = await loadStudent(userId, body?.registerNumber);

  return hodPrisma.$transaction(async (tx) => {
    const saved = [];
    const waiting = [];
    for (const semesterNumber of [...new Set(subjects.map((subject) => subject.semester))].sort()) {
      const own = subjects.filter((subject) => subject.semester === semesterNumber);
      let semester;
      try {
        assertAcademicSemesterEditable(student.semester, semesterNumber);
        semester = await loadSemester(tx, student.id, semesterNumber, { create: true });
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        waiting.push({ semester: semesterNumber, reason: error.message });
        continue;
      }
      for (const { subject, match } of matchSubjects(own, semester.subjects).pairs) {
        // A course on the regular marks card must not lose its place in the GPA.
        if (match?.grade && !isAdditional(match)) {
          throw new ApiError(409, `${subject.name} is already on your Semester ${semesterNumber} marks card as a regular subject.`);
        }
        await saveResult(tx, semester.id, subject, match);
      }
      await refreshTotals(tx, student.id, semester.id, { submitted: semester.entryStatus === "SUBMITTED" });
      saved.push(semesterNumber);
    }
    if (!saved.length) throw new ApiError(409, waiting.map((item) => item.reason).join(" "));
    return { saved, waiting };
  }, TRANSACTION);
};

/** The CIA 1/2/3 split-up. In the current semester it is added as each CIA is published. */
export const saveCia = async (userId, semester, body) => {
  const semesterNumber = semesterNumberOf(semester);
  if (!Array.isArray(body?.subjects) || !body.subjects.length || body.subjects.length > 30) {
    throw bad("At least one subject is required.");
  }
  const subjects = body.subjects.map((raw) => {
    const name = String(raw?.name ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (!nameKey(name)) throw bad("Every subject needs a name.");
    const rows = {};
    for (const type of ["theory", "practical"]) {
      const row = {};
      for (const key of ["cia1", "cia2", "cia3"]) {
        const value = raw[type]?.[key];
        if (!value) continue; // not published: keep whatever is saved
        const maximum = mark(value.maximum, `Maximum of ${key.toUpperCase()} for ${name}`);
        row[key] = mark(value.marks, `${key.toUpperCase()} for ${name}`, maximum ?? MAX_MARKS);
        row[`${key}Maximum`] = maximum;
      }
      if (Object.keys(row).length) rows[type.toUpperCase()] = row;
    }
    return { id: raw.id ? String(raw.id) : null, courseCode: "", name, rows };
  });

  const student = await loadStudent(userId, body.registerNumber);
  assertAttendanceSemesterAllowed(student.semester, semesterNumber);
  const current = getCurrentSemesterNumber(student.semester) === semesterNumber;

  return hodPrisma.$transaction(async (tx) => {
    const saved = await loadSemester(tx, student.id, semesterNumber, { create: current, current });
    const { pairs, unmatched } = matchSubjects(subjects, saved.subjects);
    const addsSubjects = current && saved.withoutAttendance;
    if (addsSubjects) await stopIfOtherSemester(tx, student.id, semesterNumber, subjects);
    else stopIfUnmatched(unmatched, semesterNumber);

    for (const pair of pairs) {
      const { subject } = pair;
      // The CIA page names the subjects; attendance adds their codes later.
      const match = pair.match ?? await tx.academic_subjects.create({
        data: {
          id: crypto.randomUUID(), academicSemesterId: saved.id,
          courseCode: madeUpCode(subject.name), courseName: subject.name,
          credits: 0, updatedAt: new Date(),
        },
      });
      for (const [type, row] of Object.entries(subject.rows)) await saveComponent(tx, match.id, type, row);
      const theory = subject.rows.THEORY;
      if (theory) {
        // Older pages and reports read these; CIA 2 is the mid-semester exam.
        await tx.academic_subjects.update({
          where: { id: match.id },
          data: {
            ...("cia1" in theory ? { cia1: theory.cia1 } : {}),
            ...("cia2" in theory ? { mse: theory.cia2 } : {}),
            ...("cia3" in theory ? { cia3: theory.cia3 } : {}),
            updatedAt: new Date(),
          },
        });
      }
    }
    return readCard(tx, saved.id);
  }, TRANSACTION);
};
