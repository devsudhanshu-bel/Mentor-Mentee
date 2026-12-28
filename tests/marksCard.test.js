// Marks card, CIA split-up and supplementary results.
// The tables are replaced in memory; no database is used.
// Run: npm test
import "dotenv/config";
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";

const { default: db } = await import("../src/config/prisma.hod.js");
const { needsUpdate } = await import("../src/utils/grading.util.js");
const { bestAttempt, saveCia, saveHonours, saveMarksCard, saveSupplementary } = await import(
  "../src/modules/Mentee/academics/services/marksCard.service.js"
);

let t; // the tables

const same = (a, b) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : (a ?? null) === (b ?? null));
const fits = (row, where = {}) =>
  Object.entries(where).every(([key, want]) => {
    if (want && typeof want === "object" && !(want instanceof Date)) {
      if ("notIn" in want) return !want.notIn.includes(row[key]);
      if ("equals" in want) return String(row[key]).toLowerCase() === String(want.equals).toLowerCase();
      return fits(row, want); // a compound unique key
    }
    return same(row[key], want);
  });

const withRelations = (name, row) => {
  if (!row) return row;
  if (name === "academic_semesters") {
    return { ...row, subjects: t.academic_subjects.filter((s) => s.academicSemesterId === row.id).map((s) => withRelations("academic_subjects", s)) };
  }
  if (name === "academic_subjects") {
    const of = (table) => t[table].filter((x) => x.academicSubjectId === row.id).map((x) => ({ ...x }));
    return { ...row, components: of("academic_subject_components"), attempts: of("academic_subject_attempts") };
  }
  return { ...row };
};

const table = (name) => ({
  findUnique: async ({ where }) => withRelations(name, t[name].find((row) => fits(row, where)) ?? null),
  findMany: async ({ where } = {}) => t[name].filter((row) => fits(row, where)).map((row) => withRelations(name, row)),
  create: async ({ data }) => (t[name].push({ ...data }), { ...data }),
  update: async ({ where, data }) => ({ ...Object.assign(t[name].find((row) => fits(row, where)), data) }),
  updateMany: async ({ where, data }) => t[name].filter((row) => fits(row, where)).forEach((row) => Object.assign(row, data)),
  upsert: async ({ where, create, update }) => {
    const row = t[name].find((item) => fits(item, where));
    return row ? Object.assign(row, update) : (t[name].push({ ...create }), create);
  },
  delete: async ({ where }) => { t[name] = t[name].filter((row) => !fits(row, where)); },
  deleteMany: async ({ where }) => { t[name] = t[name].filter((row) => !fits(row, where)); },
});

const NAMES = ["students", "academic_semesters", "academic_subjects", "academic_subject_components", "academic_subject_attempts", "academic_backlogs"];
const tx = Object.fromEntries(NAMES.map((name) => [name, table(name)]));
db.students.findUnique = tx.students.findUnique;
db.$transaction = async (work) => {
  const before = structuredClone(t);
  try {
    return await work(tx);
  } catch (error) {
    t = before; // like a real rollback
    throw error;
  }
};

const COURSES = [
  ["PHY101", "Physics"], ["EE101", "Basic Electrical Engineering"],
  ["CE101", "Basics of Civil Engineering & Engineering Mechanics"], ["MA101", "Mathematics - I"],
  ["ME101", "Engineering Graphics"], ["BIO101", "Biology for Engineers"],
  ["HE101", "Holistic Education"], ["AEC101", "Ability Enhancement Course-I"],
];

beforeEach(() => {
  t = Object.fromEntries(NAMES.map((name) => [name, []]));
  t.students.push({ id: "st", userAccountId: "user", registerNumber: "1234567", semester: "4" });
  t.academic_semesters.push({ id: "sem1", studentId: "st", semesterNumber: 1, creditsEarned: 0, backlogs: 0 });
  for (const [courseCode, courseName] of COURSES) {
    t.academic_subjects.push({ id: courseCode, academicSemesterId: "sem1", courseCode, courseName, credits: 0, classesHeld: 40, classesAttended: 30, ese: null, grade: null, gradePoint: null, totalMarksObtained: null });
  }
});

const theory = (ciaMaximum, ciaMarks, attendanceMarks, eseMaximum, eseMarks) =>
  ({ type: "THEORY", ciaMaximum, ciaMarks, attendanceMaximum: 5, attendanceMarks, eseMaximum, eseMarks });
const lab = (ciaMarks) => ({ type: "PRACTICAL", ciaMaximum: 35, ciaMinimum: 14, ciaMarks });
const subject = (name, components, totalMarks, credits, grade, maximumMarks = 100, category = "Core Courses") =>
  ({ name, components, totalMarks, credits, grade, maximumMarks, minimumMarks: maximumMarks && maximumMarks * 0.4, category });

const CIVIL = "BASICS OF CIVIL ENGINEERING AND ENGINEERING MECHANICS";
const regular = () => ({
  registerNumber: "1234567",
  subjects: [
    subject("PHYSICS", [theory(30, 11, 3, 30, 5), lab(25)], 44, 4, "F"),
    subject("BASIC ELECTRICAL ENGINEERING", [theory(30, 12, 3, 30, 7), lab(27)], 49, 4, "F"),
    subject(CIVIL, [theory(30, 14, 3, 30, 9), lab(27)], 53, 4, "F"),
    subject("MATHEMATICS - I", [theory(45, 18, 3, 50, 14)], 35, 3, "F"),
    subject("ENGINEERING GRAPHICS", [theory(45, 18, 3, 50, 21)], 42, 3, "P"),
    subject("BIOLOGY FOR ENGINEERS", [theory(20, 11, 3, 25, 10)], 24, 2, "C", 50),
    subject("HOLISTIC EDUCATION", [], null, 1, "B", null, "Skill Enhancement Courses"),
    subject("ABILITY ENHANCEMENT COURSE-I", [{ type: "PRACTICAL", ciaMaximum: 50, ciaMarks: 41 }], 41, 1, "O", 50, "Generic Elective Courses"),
  ],
});
const january = () => ({
  examMonth: "2025-01",
  subjects: [
    subject("PHYSICS", [theory(30, 11, 3, 30, 8), lab(25)], 47, 4, "F"),
    subject("BASIC ELECTRICAL ENGINEERING", [theory(30, 12, 3, 30, 13), lab(27)], 55, 4, "B+"),
    subject(CIVIL, [theory(30, 14, 3, 30, 16), lab(27)], 60, 4, "A"),
    subject("MATHEMATICS - I", [theory(45, 18, 3, 50, 20)], 41, 3, "P"),
  ],
});
const october = () => ({
  examMonth: "2025-10",
  subjects: [subject("PHYSICS", [theory(30, 11, 3, 30, 12), lab(25)], 51, 4, "B")],
});

const course = (code) => t.academic_subjects.find((row) => row.id === code);
const semester = () => t.academic_semesters[0];
const backlogs = (status) => t.academic_backlogs.filter((row) => row.status === status).map((row) => row.subjectCode).sort();
const rejects = (promise, statusCode, message) =>
  assert.rejects(promise, (error) => error.statusCode === statusCode && message.test(error.message));

test("saves a marks card with the college's GPA and lists the failed subjects as backlogs", async () => {
  const card = await saveMarksCard("user", 1, regular());

  assert.equal(semester().sgpa, 0.69);
  assert.deepEqual([semester().totalCredits, semester().creditsEarned, semester().backlogs, semester().status], [22, 7, 4, "FAILED"]);
  assert.deepEqual(backlogs("ACTIVE"), ["CE101", "EE101", "MA101", "PHY101"]);
  assert.equal(t.students[0].currentCGPA, 0.69);
  assert.equal(t.students[0].academicStanding, "Needs Attention");

  const physics = card.subjects.find((row) => row.id === "PHY101");
  assert.equal(physics.components.find((c) => c.componentType === "PRACTICAL").ciaMarks, 25);
  assert.deepEqual([physics.classesHeld, physics.classesAttended, physics.courseName], [40, 30, "Physics"]);
  assert.deepEqual([course("AEC101").subjectType, course("HE101").courseCategory], ["ELECTIVE", "Skill Enhancement Courses"]);
});

test("supplementary results clear backlogs, keep the history and update the GPA", async () => {
  await saveMarksCard("user", 1, regular());

  const first = await saveSupplementary("user", 1, january());
  assert.deepEqual(first.updated.filter((row) => row.cleared).length, 3);
  assert.deepEqual([course("PHY101").totalMarksObtained, course("PHY101").grade], [47, "F"]);
  assert.deepEqual(backlogs("ACTIVE"), ["PHY101"]);

  await saveSupplementary("user", 1, october());
  assert.deepEqual([course("PHY101").totalMarksObtained, course("PHY101").grade, course("PHY101").ese], [51, "B", 12]);
  assert.deepEqual([semester().sgpa, semester().backlogs, semester().creditsEarned, semester().status], [2.44, 0, 22, "COMPLETED"]);
  assert.deepEqual(backlogs("ACTIVE"), []);
  assert.equal(backlogs("CLEARED").length, 4);
  assert.deepEqual(t.academic_subject_attempts.filter((a) => a.academicSubjectId === "PHY101").map((a) => a.totalMarksObtained), [44, 47, 51]);
  assert.equal(t.academic_subject_components.find((c) => c.academicSubjectId === "PHY101" && c.componentType === "THEORY").eseMarks, 12);
});

test("order and repeats do not matter: the best result always counts", async () => {
  await saveMarksCard("user", 1, regular());
  await saveSupplementary("user", 1, october());
  await saveSupplementary("user", 1, january());
  await saveSupplementary("user", 1, january());
  await saveMarksCard("user", 1, regular()); // the failed card uploaded again
  assert.equal(course("PHY101").grade, "B");
  assert.equal(semester().sgpa, 2.44);
  assert.equal(t.academic_subject_attempts.filter((a) => a.academicSubjectId === "PHY101").length, 3);
  assert.deepEqual(backlogs("ACTIVE"), []);
  assert.equal(t.academic_backlogs.length, 4);
});

test("a pass beats a fail even with lower marks", () => {
  const best = bestAttempt([
    { grade: "F", totalMarksObtained: 53, examMonth: null },
    { grade: "P", totalMarksObtained: 41, examMonth: new Date("2025-01-01") },
  ]);
  assert.equal(best.grade, "P");
});

test("a supplementary result cannot change a subject that was never failed", async () => {
  await saveMarksCard("user", 1, regular());
  const better = subject("ENGINEERING GRAPHICS", [theory(45, 45, 5, 50, 50)], 100, 3, "O");
  const result = await saveSupplementary("user", 1, { ...october(), subjects: [...october().subjects, better] });
  assert.deepEqual(result.ignored, ["Engineering Graphics"]);
  assert.equal(course("ME101").grade, "P");
  await rejects(saveSupplementary("user", 1, { examMonth: "2025-10", subjects: [better] }), 409, /nothing to update/);
});

test("attendance must be saved first, and semesters stay locked as before", async () => {
  await rejects(saveMarksCard("user", 3, regular()), 409, /attendance for Semester 3 first/);
  t.academic_semesters[0].semesterNumber = 3;
  t.academic_subjects.forEach((row) => { row.classesHeld = 0; });
  await rejects(saveMarksCard("user", 3, regular()), 409, /attendance for Semester 3 first/);
  await rejects(saveMarksCard("user", 4, regular()), 403, /locked/);
});

test("Semesters 1 and 2 need no attendance: the marks card brings the subjects", async () => {
  t.academic_semesters = [];
  t.academic_subjects = [];
  await rejects(saveSupplementary("user", 1, october()), 409, /marks card first/);
  assert.equal(t.academic_semesters.length, 0);

  await saveMarksCard("user", 1, regular());
  await saveMarksCard("user", 1, regular()); // saving again must not add them twice
  assert.equal(t.academic_subjects.length, 8);
  assert.deepEqual([semester().sgpa, semester().backlogs], [0.69, 4]);

  await saveSupplementary("user", 1, january());
  await saveSupplementary("user", 1, october());
  await saveCia("user", 1, { subjects: [{ name: "PHYSICS", theory: { cia1: { marks: 11, maximum: null } } }] });
  assert.deepEqual([semester().sgpa, semester().backlogs], [2.44, 0]);
  const twice = regular();
  twice.subjects.push(subject("CHEMISTRY", [], 50, 3, "B"), subject("Chemistry", [], 50, 3, "B"));
  await rejects(saveMarksCard("user", 1, twice), 400, /more than once/);
});

test("refuses another student's page and unknown subjects, and saves nothing", async () => {
  await rejects(saveMarksCard("user", 1, { ...regular(), registerNumber: "7654321" }), 403, /different register number/);
  const body = regular();
  body.subjects.push(subject("CHEMISTRY", [], 50, 3, "B"));
  await rejects(saveMarksCard("user", 1, body), 409, /Not found in your Semester 1 attendance: CHEMISTRY/);
  assert.equal(course("PHY101").grade, null);

  body.subjects.at(-1).addNew = true; // the student confirmed it has no attendance
  await saveMarksCard("user", 1, body);
  assert.equal(t.academic_subjects.at(-1).courseCode, "NOCODE-CHEMISTRY");
});

test("long subject names that start alike get different made-up codes", async () => {
  const name = "ADVANCED TOPICS IN MODERN ENGINEERING PRACTICE AND DESIGN PART";
  const body = regular();
  body.subjects.push(...["ONE", "TWO"].map((part) => ({ ...subject(`${name} ${part}`, [], 50, 3, "B"), addNew: true })));
  await saveMarksCard("user", 1, body);
  const [one, two] = t.academic_subjects.slice(-2).map((row) => row.courseCode);
  assert.match(one, /^NOCODE-/);
  assert.notEqual(one, two);
});

test("refuses marks that cannot be right", async () => {
  const change = (edit) => { const body = regular(); edit(body.subjects[0]); return saveMarksCard("user", 1, body); };
  await rejects(change((s) => { s.totalMarks = 60; }), 400, /add up to 44, but the total is 60/);
  await rejects(change((s) => { s.components[0].eseMarks = 31; }), 400, /cannot be more than 30/);
  await rejects(change((s) => { s.grade = "Z"; }), 400, /not valid/);
  await rejects(change((s) => { s.grade = "constructor"; }), 400, /not valid/);
  await rejects(change((s) => { s.components[0].ciaMarks = [11]; }), 400, /must be between/);
  await rejects(change((s) => { s.credits = 99; }), 400, /Credits/);
  await rejects(saveSupplementary("user", 1, { ...october(), examMonth: "2099-01" }), 400, /future/);
  await rejects(saveSupplementary("user", 1, { ...october(), examMonth: "October" }), 400, /month and year/);
});

test("saves the CIA split-up in the current semester without touching results", async () => {
  t.students[0].semester = "1";
  const cia = (marks, maximum = null) => ({ marks, maximum });
  await saveCia("user", 1, { subjects: [{ name: "PHYSICS", theory: { cia1: cia(11, 20), cia2: cia(15, 50) }, practical: {} }] });
  await saveCia("user", 1, { subjects: [{ name: "PHYSICS", theory: { cia3: cia(8) }, practical: {} }] });
  const row = t.academic_subject_components.find((c) => c.academicSubjectId === "PHY101");
  assert.deepEqual([row.cia1, row.cia1Maximum, row.cia2, row.cia3, row.cia3Maximum], [11, 20, 15, 8, null]);
  assert.deepEqual([course("PHY101").cia1, course("PHY101").mse, course("PHY101").cia3, course("PHY101").grade], [11, 15, 8, null]);
  await rejects(saveCia("user", 1, { subjects: [{ name: "PHYSICS", theory: { cia1: cia(21, 20) } }] }), 400, /between 0 and 20/);

  t.students[0].semester = "2";
  await saveMarksCard("user", 1, regular());
  assert.equal(t.academic_subject_components.find((c) => c.academicSubjectId === "PHY101" && c.componentType === "THEORY").cia1, 11);
});

test("honours go to their own semesters, earn credits and leave the GPA alone", async () => {
  await saveMarksCard("user", 1, regular());
  const honours = (semester, name, grade = "A") => ({
    ...subject(name, [theory(50, 29, 0, 50, 32)], 61, 4, grade, 100, "Honours in Cyber Security"), semester,
  });
  const body = { registerNumber: "1234567", subjects: [honours(3, "ETHICAL HACKING"), honours(1, "NETWORK SECURITY")] };

  assert.deepEqual(await saveHonours("user", body), {
    saved: [1], waiting: [{ semester: 3, reason: "Add your attendance for Semester 3 first." }],
  });
  const saved = () => t.academic_subjects.filter((row) => /^Additional Credit Courses: Honours in Cyber Security$/.test(row.courseCategory));
  assert.deepEqual(saved().map((row) => [row.courseName, row.grade, row.totalMarksObtained]), [["NETWORK SECURITY", "A", 61]]);
  assert.deepEqual([semester().sgpa, semester().creditsEarned, semester().backlogs], [0.69, 11, 4]);

  t.academic_semesters.push({ id: "sem3", studentId: "st", semesterNumber: 3, creditsEarned: 0, backlogs: 0, entryStatus: "DRAFT", status: "LOCKED" });
  t.academic_subjects.push({ id: "EH", academicSemesterId: "sem3", courseCode: "EH", courseName: "Ethical Hacking", credits: 0, classesHeld: 49, classesAttended: 33, grade: null });
  assert.deepEqual((await saveHonours("user", body)).saved, [1, 3]);
  assert.equal(saved().length, 2); // saved again, not twice
  assert.equal(course("EH").classesHeld, 49);
  assert.deepEqual([t.academic_semesters[1].entryStatus, t.academic_semesters[1].sgpa], ["DRAFT", null]);
  assert.equal(t.students[0].currentCGPA, 0.69);

  body.subjects = [honours(1, "NETWORK SECURITY", "F")];
  await saveHonours("user", body);
  assert.deepEqual([semester().backlogs, backlogs("ACTIVE").length], [4, 4]); // not a backlog
  await rejects(saveHonours("user", { subjects: [honours(1, "PHYSICS")] }), 409, /already on your Semester 1 marks card/);
  await rejects(saveHonours("user", { ...body, registerNumber: "7" }), 403, /different register number/);
  await rejects(saveHonours("user", { subjects: [{ ...honours(1, "X1"), category: "Core Courses" }] }), 400, /not an honours/);
});

test("the current semester takes CIA marks without attendance, as they are published", async () => {
  t.academic_subjects.forEach((row) => { row.classesHeld = 0; });
  const page = (key, list) => ({ subjects: list.map(([name, marks]) => ({ name, theory: { [key]: { marks, maximum: 20 } } })) });
  const cia1 = [["COMPILER DESIGN", 14], ["DEEP LEARNING", 18]];

  await saveCia("user", 4, page("cia1", cia1));
  const semester4 = t.academic_semesters.find((row) => row.semesterNumber === 4);
  const own = () => t.academic_subjects.filter((row) => row.academicSemesterId === semester4.id);
  assert.deepEqual(own().map((row) => [row.courseName, row.cia1]), cia1);

  await saveCia("user", 4, page("cia3", [["DEEP LEARNING", 19], ["COMPILER DESIGN", 15], ["CYBER LAWS", 12]]));
  assert.deepEqual(own().map((row) => [row.courseName, row.cia1 ?? null, row.cia3]), [["COMPILER DESIGN", 14, 15], ["DEEP LEARNING", 18, 19], ["CYBER LAWS", null, 12]]);
  assert.equal(t.students[0].currentCGPA, undefined); // CIA marks change no result

  await rejects(saveCia("user", 4, page("cia1", [["PHYSICS", 11], ["MATHEMATICS - I", 10], ["DEEP LEARNING", 9]])), 409, /is for Semester 1, but you opened Semester 4/);
  await rejects(saveCia("user", 3, page("cia1", cia1)), 409, /attendance for Semester 3 first/);
  await rejects(saveCia("user", 5, page("cia1", cia1)), 403, /locked/);
  await rejects(saveMarksCard("user", 4, regular()), 403, /locked/);
});

test("old 10-point grade points no longer distort the CGPA", async () => {
  t.academic_semesters.push({ id: "sem2", studentId: "st", semesterNumber: 2, creditsEarned: 4, backlogs: 0 });
  t.academic_subjects.push({ id: "old", academicSemesterId: "sem2", courseCode: "X1", courseName: "Old", credits: 22, classesHeld: 0, grade: "O", gradePoint: 10 });
  await saveMarksCard("user", 1, regular());
  assert.equal(t.students[0].currentCGPA, 2.35); // (15.2 + 88) / 44
});

test("a new card replaces old marks, also those under another name, and keeps attendance", async () => {
  const old = (id, courseName, extra = {}) => t.academic_subjects.push({ id, academicSemesterId: "sem1", courseCode: `X${id}`, courseName, credits: 4, classesHeld: 0, grade: "O", gradePoint: 10, ...extra });
  Object.assign(t.academic_subjects.find((row) => row.id === "PHY101"), { grade: "O", gradePoint: 10 });
  old("maths", "Maths");
  old("lab", "Physics Lab", { classesHeld: 20, classesAttended: 18 });
  old("honours", "Cyber Security", { courseCategory: "Additional Credit Courses: X" });
  t.academic_backlogs.push({ id: "b", studentId: "st", semesterNumber: 1, subjectCode: "Xmaths", subjectName: "Maths", status: "ACTIVE" });
  assert.equal(needsUpdate({ subjects: t.academic_subjects.map((row) => ({ ...row, attempts: [] })) }), true);

  await saveMarksCard("user", 1, { ...regular(), removeSubjects: ["maths", "lab", "honours", "PHY101", "someone-elses"] });
  const names = t.academic_subjects.map((row) => row.id);
  assert.equal(names.includes("maths"), false);
  assert.equal(t.academic_backlogs.some((row) => row.id === "b"), false);
  assert.deepEqual([names.includes("honours"), names.includes("PHY101")], [true, true]);
  const lab = t.academic_subjects.find((row) => row.id === "lab");
  assert.deepEqual([lab.grade, lab.gradePoint, lab.classesAttended], [null, null, 18]);
  assert.equal(needsUpdate(await tx.academic_semesters.findUnique({ where: { id: "sem1" } })), false);
  const gpa = t.academic_semesters[0].sgpa;
  await saveMarksCard("user", 1, regular());
  assert.equal(t.academic_semesters[0].sgpa, gpa); // nothing old is counted any more
});

test("without the student's consent no old subject is removed", async () => {
  t.academic_subjects.push({ id: "maths", academicSemesterId: "sem1", courseCode: "XM", courseName: "Maths", credits: 4, classesHeld: 0, grade: "O", gradePoint: 10 });
  await saveMarksCard("user", 1, regular());
  assert.equal(t.academic_subjects.some((row) => row.id === "maths"), true);
  assert.equal(needsUpdate(await tx.academic_semesters.findUnique({ where: { id: "sem1" } })), true);
});
