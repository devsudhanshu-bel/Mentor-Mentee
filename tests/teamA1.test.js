import "dotenv/config";
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";

import hodPrisma from "../src/config/prisma.hod.js";
import academicService from "../src/modules/Mentee/academics/services/academic.service.js";
import {
  saveSemesterAttendance,
  importAttendancePdfForStudent,
  clearSemesterSubjects,
} from "../src/modules/Mentee/attendance/services/attendance.service.js";
import personalService from "../src/modules/Mentee/profile/personal/services/personal.service.js";

const restoreAll = [];
const stubMethod = (target, method, impl) => {
  const original = target[method];
  target[method] = impl;
  restoreAll.push(() => {
    target[method] = original;
  });
};

afterEach(() => {
  while (restoreAll.length > 0) {
    restoreAll.pop()();
  }
});

const makeStudent = (overrides = {}) => ({
  id: "stu-1",
  userAccountId: "usr-1",
  registerNumber: "2560001",
  admissionNumber: "ADM-1",
  fullName: "Synthetic Student",
  email: "synthetic@example.edu",
  phone: "9999999999",
  profileImage: null,
  programme: "B.Tech ADSE",
  semester: "Semester 4",
  departmentId: "dept-1",
  dateOfBirth: new Date("2006-01-15T00:00:00.000Z"),
  gender: "OTHER",
  permanentAddress: "Campus Hostel",
  academicStanding: "Good",
  currentCGPA: 7.5,
  totalCredits: 60,
  overallAttendance: 85.0,
  departments: { id: "dept-1", name: "ADSE", code: "ADSE" },
  ...overrides,
});

// =========================================================================
// F-003: Academics semester save/edit lock
// =========================================================================

test("F-003: saveSemester allows past semester (3 when current is 4)", async () => {
  const student = makeStudent({ semester: "Semester 4" });
  let txCalled = false;
  let updatedStudentPayload = null;

  stubMethod(hodPrisma.students, "findUnique", async () => student);
  stubMethod(hodPrisma.academic_semesters, "findUnique", async () => null);
  stubMethod(hodPrisma, "$transaction", async (fn) => {
    txCalled = true;
    const tx = {
      academic_semesters: {
        create: async ({ data }) => ({ ...data }),
        update: async ({ data }) => ({ id: "sem-3", semesterNumber: 3, ...data }),
        findMany: async () => [
          {
            id: "sem-3",
            semesterNumber: 3,
            creditsEarned: 4,
            subjects: [
              {
                credits: 4,
                gradePoint: 9,
                grade: "A",
                classesHeld: 40,
                classesAttended: 36,
              },
            ],
          },
        ],
        findUnique: async () => ({
          id: "sem-3",
          semesterNumber: 3,
          subjects: [{ id: "sub-1", courseCode: "CS301", credits: 4 }],
        }),
      },
      academic_subjects: {
        create: async ({ data }) => data,
        findMany: async () => [
          {
            id: "sub-1",
            courseCode: "CS301",
            credits: 4,
            gradePoint: 9,
            grade: "A",
          },
        ],
      },
      students: {
        update: async ({ data }) => {
          updatedStudentPayload = data;
          return data;
        },
      },
    };
    return fn(tx);
  });

  const saved = await academicService.saveSemester("usr-1", {
    semesterNumber: 3,
    subjects: [
      {
        courseCode: "CS301",
        courseName: "Algorithms",
        credits: 4,
        cia1: 18,
        mse: 42,
        cia3: 17,
        ese: 80,
        maximumMarks: 200,
        grade: "A",
      },
    ],
  });

  assert.equal(txCalled, true);
  assert.equal(saved.semesterNumber, 3);
  assert.equal(updatedStudentPayload.totalCredits, 4);
});

test("F-003: saveSemester and updateSemester reject current (4), future (5), and unset semester before writes", async () => {
  let txCalled = false;
  stubMethod(hodPrisma, "$transaction", async () => {
    txCalled = true;
    throw new Error("Transaction should not execute on locked semester");
  });

  const validBody = {
    semesterNumber: 4,
    subjects: [
      {
        courseCode: "CS401",
        courseName: "Systems",
        credits: 4,
        cia1: 15,
        maximumMarks: 200,
      },
    ],
  };

  stubMethod(hodPrisma.students, "findUnique", async () =>
    makeStudent({ semester: "Semester 4" }),
  );

  await assert.rejects(
    () => academicService.saveSemester("usr-1", { ...validBody, semesterNumber: 4 }),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => academicService.saveSemester("usr-1", { ...validBody, semesterNumber: 5 }),
    (err) => err.statusCode === 403,
  );
  await assert.rejects(
    () => academicService.updateSemester("usr-1", 4, validBody),
    (err) => err.statusCode === 403,
  );

  stubMethod(hodPrisma.students, "findUnique", async () =>
    makeStudent({ semester: null }),
  );
  await assert.rejects(
    () => academicService.saveSemester("usr-1", { ...validBody, semesterNumber: 1 }),
    (err) => err.statusCode === 409,
  );

  assert.equal(txCalled, false);
});

// =========================================================================
// F-007: Attendance future-semester boundary
// =========================================================================

test("F-007: attendance save allows previous (3) and current (4) semesters when current is 4", async () => {
  const student = makeStudent({ semester: "Semester 4" });
  stubMethod(hodPrisma.students, "findUnique", async () => student);
  stubMethod(hodPrisma.mentor_assignments, "findFirst", async () => null);
  stubMethod(hodPrisma, "$transaction", async (fn) => {
    const tx = {
      academic_semesters: {
        findUnique: async () => null,
        create: async ({ data }) => data,
        findMany: async () => [
          {
            subjects: [
              { id: "s1", classesHeld: 20, classesAttended: 18, attendance: 90 },
            ],
          },
        ],
      },
      academic_subjects: {
        findMany: async () => [
          { id: "s1", courseCode: "CS1", courseName: "Math", credits: 3, classesHeld: 20, classesAttended: 18, attendance: 90 },
        ],
        update: async ({ data }) => data,
        create: async ({ data }) => data,
      },
      students: {
        update: async ({ data }) => data,
      },
    };
    return fn(tx);
  });

  for (const sem of [3, 4]) {
    const res = await saveSemesterAttendance("usr-1", sem, [
      { subjectName: "Math", courseCode: "CS1", classesHeld: 20, classesAttended: 18 },
    ]);
    assert.equal(res.semester, sem);
  }
});

test("F-007: attendance save, preview, and clear reject future (5) and unset/invalid semester before writes", async () => {
  let txCalled = false;
  stubMethod(hodPrisma, "$transaction", async () => {
    txCalled = true;
    throw new Error("Transaction should not run on locked attendance semester");
  });

  stubMethod(hodPrisma.students, "findUnique", async () =>
    makeStudent({ semester: "Semester 4" }),
  );

  await assert.rejects(
    () =>
      saveSemesterAttendance("usr-1", 5, [
        { subjectName: "Math", classesHeld: 10, classesAttended: 9 },
      ]),
    (err) => err.statusCode === 403,
  );

  await assert.rejects(
    () => importAttendancePdfForStudent("usr-1", 5, Buffer.from("%PDF-1.4\n")),
    (err) => err.statusCode === 403,
  );

  await assert.rejects(
    () => clearSemesterSubjects("usr-1", 5),
    (err) => err.statusCode === 403,
  );

  // Invalid or unset student semester
  for (const badSem of [null, "INVALID"]) {
    stubMethod(hodPrisma.students, "findUnique", async () =>
      makeStudent({ semester: badSem }),
    );
    await assert.rejects(
      () =>
        saveSemesterAttendance("usr-1", 2, [
          { subjectName: "Math", classesHeld: 10, classesAttended: 9 },
        ]),
      (err) => err.statusCode === 409,
    );
    await assert.rejects(
      () => importAttendancePdfForStudent("usr-1", 2, Buffer.from("%PDF-1.4\n")),
      (err) => err.statusCode === 409,
    );
  }

  assert.equal(txCalled, false);
});

// =========================================================================
// F-030: Attendance credit validation
// =========================================================================

test("F-030: attendance save accepts valid credits (omitted->0, 0, '3', 10) and preserves existing credits", async () => {
  const createdCredits = [];
  const updatedPayloads = [];

  stubMethod(hodPrisma.students, "findUnique", async () =>
    makeStudent({ semester: "Semester 4" }),
  );
  stubMethod(hodPrisma.mentor_assignments, "findFirst", async () => null);
  stubMethod(hodPrisma, "$transaction", async (fn) => {
    const tx = {
      academic_semesters: {
        findUnique: async () => ({ id: "sem-3", semesterNumber: 3 }),
        findMany: async () => [{ subjects: [] }],
      },
      academic_subjects: {
        findMany: async () => [
          {
            id: "existing-1",
            courseCode: "EX101",
            courseName: "Existing Course",
            credits: 4,
            classesHeld: 10,
            classesAttended: 9,
            attendance: 90,
          },
        ],
        update: async ({ data }) => {
          updatedPayloads.push(data);
          return data;
        },
        create: async ({ data }) => {
          createdCredits.push(data.credits);
          return data;
        },
      },
      students: {
        update: async ({ data }) => data,
      },
    };
    return fn(tx);
  });

  await saveSemesterAttendance("usr-1", 3, [
    { subjectName: "Existing Course", courseCode: "EX101", credits: 9, classesHeld: 12, classesAttended: 10 },
    { subjectName: "New Omitted", courseCode: "NEW1", classesHeld: 10, classesAttended: 8 },
    { subjectName: "New Zero", courseCode: "NEW2", credits: 0, classesHeld: 10, classesAttended: 8 },
    { subjectName: "New String", courseCode: "NEW3", credits: "3", classesHeld: 10, classesAttended: 8 },
    { subjectName: "New Max", courseCode: "NEW4", credits: 10, classesHeld: 10, classesAttended: 8 },
  ]);

  assert.equal(updatedPayloads[0].credits, 4);
  assert.deepEqual(createdCredits, [0, 0, 3, 10]);
});

test("F-030: attendance save rejects invalid/coercible credits before writes", async () => {
  let txCalled = false;
  stubMethod(hodPrisma.students, "findUnique", async () =>
    makeStudent({ semester: "Semester 4" }),
  );
  stubMethod(hodPrisma, "$transaction", async () => {
    txCalled = true;
    throw new Error("Transaction should not run on invalid credits");
  });

  for (const badCredit of [-1, 11, 3.5, true, false, [], [3], "", "   ", "abc"]) {
    await assert.rejects(
      () =>
        saveSemesterAttendance("usr-1", 3, [
          {
            subjectName: "Bad Credit Subject",
            courseCode: "BAD1",
            credits: badCredit,
            classesHeld: 10,
            classesAttended: 9,
          },
        ]),
      (err) => err.statusCode === 400,
      `Expected 400 for credit=${JSON.stringify(badCredit)}`,
    );
  }

  // Academic saveSemester also rejects coerced/non-integer credits before writes
  stubMethod(hodPrisma.academic_semesters, "findUnique", async () => null);
  for (const badAcademicCredit of [true, false, [], [3], "", "   ", -1, 11, 3.5]) {
    await assert.rejects(
      () =>
        academicService.saveSemester("usr-1", {
          semesterNumber: 3,
          subjects: [
            {
              courseCode: "CS301",
              courseName: "Algorithms",
              credits: badAcademicCredit,
              maximumMarks: 200,
            },
          ],
        }),
      (err) => err.statusCode === 400,
      `Expected 400 in academics for credit=${JSON.stringify(badAcademicCredit)}`,
    );
  }

  assert.equal(txCalled, false);
});

// =========================================================================
// F-015: Personal profile create/update cannot assign computed totals
// =========================================================================

test("F-015: personal profile create and update ignore computed academic summary fields", async () => {
  let createdData = null;
  let updatedData = null;

  stubMethod(hodPrisma.user_accounts, "findUnique", async () => ({
    id: "usr-1",
    email: "synthetic@example.edu",
    role: "STUDENT",
    isActive: true,
  }));
  stubMethod(hodPrisma.departments, "findUnique", async () => ({
    id: "dept-1",
    name: "ADSE",
  }));
  stubMethod(hodPrisma.students, "findUnique", async () => null);
  stubMethod(hodPrisma.students, "create", async ({ data }) => {
    createdData = data;
    return { ...makeStudent(), ...data };
  });

  await personalService.create("usr-1", {
    departmentId: "dept-1",
    registerNumber: "2560001",
    fullName: "Synthetic Student",
    dateOfBirth: "2006-01-15",
    gender: "OTHER",
    address: "Room 101",
    currentCGPA: 9.99,
    totalCredits: 250,
    overallAttendance: 100,
    academicStanding: "Dean List",
  });

  assert.equal(createdData.address, "Room 101");
  assert.equal("currentCGPA" in createdData, false);
  assert.equal("totalCredits" in createdData, false);
  assert.equal("overallAttendance" in createdData, false);
  assert.equal("academicStanding" in createdData, false);

  const existing = makeStudent({
    currentCGPA: 7.5,
    totalCredits: 60,
    overallAttendance: 85.0,
    academicStanding: "Good",
  });

  stubMethod(hodPrisma.students, "findUnique", async () => existing);
  stubMethod(hodPrisma.mentor_assignments, "findFirst", async () => null);
  stubMethod(hodPrisma.departments, "findMany", async () => [
    { id: "dept-1", name: "ADSE", code: "ADSE" },
  ]);
  stubMethod(hodPrisma.students, "update", async ({ data }) => {
    updatedData = data;
    return { ...existing, ...data };
  });

  const refreshed = await personalService.update("usr-1", {
    address: "Room 202",
    currentCGPA: 10,
    totalCredits: 999,
    overallAttendance: 100,
    academicStanding: "Tampered",
  });

  assert.equal(updatedData.address, "Room 202");
  assert.equal("currentCGPA" in updatedData, false);
  assert.equal("totalCredits" in updatedData, false);
  assert.equal("overallAttendance" in updatedData, false);
  assert.equal("academicStanding" in updatedData, false);
  assert.equal(refreshed.currentCGPA, 7.5);
  assert.equal(refreshed.totalCredits, 60);
  assert.equal(refreshed.overallAttendance, 85.0);
  assert.equal(refreshed.academicStanding, "Good");
});
