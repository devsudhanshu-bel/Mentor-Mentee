import "dotenv/config";
import test, { afterEach } from "node:test";
import assert from "node:assert/strict";

import hodPrisma from "../src/config/prisma.hod.js";
import transferService from "../src/modules/admin/assignments/transfer/transfer.service.js";
import studentService from "../src/modules/admin/students/student.service.js";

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

// =========================================================================
// Helper: In-memory transactional store for transfer race tests (F-040)
// =========================================================================

function createTransferStore({
  assignments = [],
  requests = [],
  teachers = [],
  students = [],
} = {}) {
  const state = {
    assignments: assignments.map((a) => ({ ...a })),
    requests: requests.map((r) => ({ ...r })),
    teachers: teachers.map((t) => ({ ...t })),
    students: students.map((s) => ({ ...s })),
  };

  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      return row[key] === value;
    });

  const makeClient = ({ onBeforeAssignmentUpdateMany, onBeforeRequestUpdateMany } = {}) => ({
    students: {
      findUnique: async ({ where }) =>
        state.students.find((s) => matches(s, where)) || null,
    },
    teachers: {
      findUnique: async ({ where }) =>
        state.teachers.find((t) => matches(t, where)) || null,
    },
    mentor_assignments: {
      findFirst: async ({ where }) => {
        const found = state.assignments.find((a) => matches(a, where));
        if (!found) return null;
        const teacher = state.teachers.find((t) => t.id === found.teacherId);
        return {
          ...found,
          teachers: teacher ? { id: teacher.id, fullName: teacher.fullName } : null,
        };
      },
      count: async ({ where }) =>
        state.assignments.filter((a) => matches(a, where)).length,
      update: async ({ where, data }) => {
        const row = state.assignments.find((a) => matches(a, where));
        if (!row) {
          const err = new Error("Record to update not found.");
          err.code = "P2025";
          throw err;
        }
        Object.assign(row, data);
        return { ...row };
      },
      updateMany: async ({ where, data }) => {
        if (onBeforeAssignmentUpdateMany) {
          await onBeforeAssignmentUpdateMany(state);
        }
        let count = 0;
        for (const row of state.assignments) {
          if (matches(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
      create: async ({ data }) => {
        const row = { ...data };
        state.assignments.push(row);
        return { ...row };
      },
    },
    mentor_transfer_requests: {
      findUnique: async ({ where }) =>
        state.requests.find((r) => matches(r, where)) || null,
      update: async ({ where, data }) => {
        const row = state.requests.find((r) => matches(r, where));
        if (!row) {
          const err = new Error("Record to update not found.");
          err.code = "P2025";
          throw err;
        }
        Object.assign(row, data);
        return { ...row };
      },
      updateMany: async ({ where, data }) => {
        if (onBeforeRequestUpdateMany) {
          await onBeforeRequestUpdateMany(state);
        }
        let count = 0;
        for (const row of state.requests) {
          if (matches(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return { count };
      },
      create: async ({ data }) => {
        const row = { ...data };
        state.requests.push(row);
        return { ...row };
      },
    },
  });

  const globalClient = makeClient();

  const install = ({
    beforeTxWrite,
    onBeforeAssignmentUpdateMany,
    onBeforeRequestUpdateMany,
  } = {}) => {
    stubMethod(hodPrisma.students, "findUnique", globalClient.students.findUnique);
    stubMethod(hodPrisma.teachers, "findUnique", globalClient.teachers.findUnique);
    stubMethod(
      hodPrisma.mentor_assignments,
      "findFirst",
      globalClient.mentor_assignments.findFirst,
    );
    stubMethod(
      hodPrisma.mentor_assignments,
      "count",
      globalClient.mentor_assignments.count,
    );
    stubMethod(
      hodPrisma.mentor_assignments,
      "update",
      globalClient.mentor_assignments.update,
    );
    stubMethod(
      hodPrisma.mentor_assignments,
      "updateMany",
      globalClient.mentor_assignments.updateMany,
    );
    stubMethod(
      hodPrisma.mentor_assignments,
      "create",
      globalClient.mentor_assignments.create,
    );
    stubMethod(
      hodPrisma.mentor_transfer_requests,
      "findUnique",
      globalClient.mentor_transfer_requests.findUnique,
    );
    stubMethod(
      hodPrisma.mentor_transfer_requests,
      "update",
      globalClient.mentor_transfer_requests.update,
    );
    stubMethod(
      hodPrisma.mentor_transfer_requests,
      "updateMany",
      globalClient.mentor_transfer_requests.updateMany,
    );
    stubMethod(
      hodPrisma.mentor_transfer_requests,
      "create",
      globalClient.mentor_transfer_requests.create,
    );

    stubMethod(hodPrisma, "$transaction", async (fn, options) => {
      const tx = makeClient({
        onBeforeAssignmentUpdateMany,
        onBeforeRequestUpdateMany,
      });
      if (beforeTxWrite) {
        await beforeTxWrite(state, options);
      }
      // Snapshot after external pre-tx commits so rollback only undoes this tx's work
      const snapshot = {
        assignments: state.assignments.map((a) => ({ ...a })),
        requests: state.requests.map((r) => ({ ...r })),
      };
      try {
        return await fn(tx);
      } catch (err) {
        if (!onBeforeAssignmentUpdateMany && !onBeforeRequestUpdateMany) {
          state.assignments = snapshot.assignments;
          state.requests = snapshot.requests;
        } else {
          // Preserve external committed winner state while undoing anything this tx created
          state.assignments = state.assignments.filter((a) => !a._txLocal);
        }
        throw err;
      }
    });
  };

  return { state, install };
}

// =========================================================================
// F-040: Prevent two transfers from replacing one assignment
// =========================================================================

test("F-040: single manualStudentTransfer transitions active assignment once", async () => {
  const store = createTransferStore({
    students: [{ id: "stu-1", registerNumber: "2560001", fullName: "Student One", departmentId: "dept-1" }],
    teachers: [
      { id: "t-old", employeeCode: "T01", fullName: "Old Mentor", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-new", employeeCode: "T02", fullName: "New Mentor", maxMentees: 5, isActive: true, departmentId: "dept-1" },
    ],
    assignments: [
      { id: "asg-1", studentId: "stu-1", teacherId: "t-old", termId: "term-1", status: "ACTIVE", assignedAt: new Date("2026-01-01") },
    ],
  });
  store.install();

  const res = await transferService.manualStudentTransfer({
    registerNumber: "2560001",
    requestedMentorId: "t-new",
    reason: "Administrative reassignment",
    assignedBy: "admin-1",
  });

  const active = store.state.assignments.filter((a) => a.studentId === "stu-1" && a.status === "ACTIVE");
  const transferred = store.state.assignments.filter((a) => a.studentId === "stu-1" && a.status === "TRANSFERRED");

  assert.equal(active.length, 1);
  assert.equal(active[0].teacherId, "t-new");
  assert.equal(transferred.length, 1);
  assert.equal(transferred[0].id, "asg-1");
  assert.equal(store.state.requests.length, 1);
  assert.equal(store.state.requests[0].status, "APPROVED");
  assert.equal(res.assignmentId, active[0].id);
});

test("F-040: competing manualStudentTransfer loses with 409 and creates no duplicate active assignment", async () => {
  const store = createTransferStore({
    students: [{ id: "stu-1", registerNumber: "2560001", fullName: "Student One", departmentId: "dept-1" }],
    teachers: [
      { id: "t-old", employeeCode: "T01", fullName: "Old Mentor", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-b", employeeCode: "T02", fullName: "Mentor B", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-c", employeeCode: "T03", fullName: "Mentor C", maxMentees: 5, isActive: true, departmentId: "dept-1" },
    ],
    assignments: [
      { id: "asg-1", studentId: "stu-1", teacherId: "t-old", termId: "term-1", status: "ACTIVE", assignedAt: new Date("2026-01-01") },
    ],
  });

  let capturedOptions = null;
  store.install({
    beforeTxWrite: async (_state, options) => {
      capturedOptions = options;
    },
    onBeforeAssignmentUpdateMany: async (state) => {
      // Simulate an interleaved concurrent transfer committing after findFirst read asg-1
      state.assignments[0].status = "TRANSFERRED";
      state.assignments.push({
        id: "asg-winner",
        studentId: "stu-1",
        teacherId: "t-b",
        termId: "term-1",
        status: "ACTIVE",
        assignedAt: new Date("2026-01-02"),
      });
    },
  });

  await assert.rejects(
    () =>
      transferService.manualStudentTransfer({
        registerNumber: "2560001",
        requestedMentorId: "t-c",
        reason: "Competing transfer",
        assignedBy: "admin-2",
      }),
    (err) => err?.statusCode === 409,
  );

  assert.equal(capturedOptions?.isolationLevel, "Serializable");
  const active = store.state.assignments.filter((a) => a.studentId === "stu-1" && a.status === "ACTIVE");
  assert.equal(active.length, 1);
  assert.equal(active[0].id, "asg-winner");
  assert.equal(store.state.requests.length, 0);
});

test("F-040: single approveTransferRequest succeeds cleanly and creates one active successor", async () => {
  const store = createTransferStore({
    students: [{ id: "stu-1", registerNumber: "2560001", fullName: "Student One", departmentId: "dept-1" }],
    teachers: [
      { id: "t-old", employeeCode: "T01", fullName: "Old Mentor", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-req", employeeCode: "T03", fullName: "Requested Mentor", maxMentees: 2, isActive: true, departmentId: "dept-1" },
    ],
    assignments: [
      { id: "asg-1", studentId: "stu-1", teacherId: "t-old", termId: "term-1", status: "ACTIVE", assignedAt: new Date("2026-01-01") },
    ],
    requests: [
      {
        id: "req-1",
        studentId: "stu-1",
        currentMentorId: "t-old",
        requestedMentorId: "t-req",
        termId: "term-1",
        status: "PENDING",
      },
    ],
  });
  store.install();

  const res = await transferService.approveTransferRequest({
    requestId: "req-1",
    reviewedBy: "admin-1",
  });

  const active = store.state.assignments.filter((a) => a.studentId === "stu-1" && a.status === "ACTIVE");
  const transferred = store.state.assignments.filter((a) => a.studentId === "stu-1" && a.status === "TRANSFERRED");

  assert.equal(active.length, 1);
  assert.equal(active[0].teacherId, "t-req");
  assert.equal(transferred.length, 1);
  assert.equal(transferred[0].id, "asg-1");
  assert.equal(store.state.requests[0].status, "APPROVED");
  assert.equal(res.assignment.id, active[0].id);
  assert.equal(res.request.status, "APPROVED");
});

test("F-040: approveTransferRequest rejects with 409 when ticket is claimed concurrently and leaves no duplicate active assignment", async () => {
  const store = createTransferStore({
    students: [{ id: "stu-1", registerNumber: "2560001", fullName: "Student One", departmentId: "dept-1" }],
    teachers: [
      { id: "t-old", employeeCode: "T01", fullName: "Old Mentor", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-req", employeeCode: "T03", fullName: "Requested Mentor", maxMentees: 2, isActive: true, departmentId: "dept-1" },
    ],
    assignments: [
      { id: "asg-1", studentId: "stu-1", teacherId: "t-old", termId: "term-1", status: "ACTIVE", assignedAt: new Date("2026-01-01") },
    ],
    requests: [
      {
        id: "req-1",
        studentId: "stu-1",
        currentMentorId: "t-old",
        requestedMentorId: "t-req",
        termId: "term-1",
        status: "PENDING",
      },
    ],
  });
  store.install({
    onBeforeRequestUpdateMany: async (state) => {
      // Simulate another admin resolving req-1 right before claim updateMany
      state.requests[0].status = "APPROVED";
      state.requests[0].reviewedBy = "admin-other";
    },
  });

  await assert.rejects(
    () => transferService.approveTransferRequest({ requestId: "req-1", reviewedBy: "admin-1" }),
    (err) => err?.statusCode === 409,
  );

  // No new ACTIVE assignment created by the losing approval
  assert.equal(store.state.assignments.length, 1);
  assert.equal(store.state.requests[0].reviewedBy, "admin-other");
});

test("F-040: manualStudentTransfer maps P2034 serialization conflict to 409", async () => {
  stubMethod(hodPrisma, "$transaction", async () => {
    const err = new Error("Write conflict or deadlock");
    err.code = "P2034";
    throw err;
  });

  await assert.rejects(
    () =>
      transferService.manualStudentTransfer({
        registerNumber: "2560001",
        requestedMentorId: "t-new",
        reason: "Race test",
        assignedBy: "admin-1",
      }),
    (err) => err?.statusCode === 409,
  );
});

test("F-040: rejectTransferRequest rejects with 409 when ticket is resolved concurrently", async () => {
  const store = createTransferStore({
    requests: [
      {
        id: "req-1",
        studentId: "stu-1",
        currentMentorId: "t-old",
        requestedMentorId: "t-req",
        termId: "term-1",
        status: "PENDING",
      },
    ],
  });
  store.install({
    onBeforeRequestUpdateMany: async (state) => {
      state.requests[0].status = "APPROVED";
    },
  });

  await assert.rejects(
    () =>
      transferService.rejectTransferRequest({
        requestId: "req-1",
        rejectionReason: "Stale reject",
        reviewedBy: "admin-1",
      }),
    (err) => err?.statusCode === 409,
  );

  assert.equal(store.state.requests[0].status, "APPROVED");
});

test("F-040: approveTransferRequest rejects with 409 when ticket already claimed or assignment replaced", async () => {
  const store = createTransferStore({
    students: [{ id: "stu-1", registerNumber: "2560001", fullName: "Student One", departmentId: "dept-1" }],
    teachers: [
      { id: "t-old", employeeCode: "T01", fullName: "Old Mentor", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-b", employeeCode: "T02", fullName: "Mentor B", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-req", employeeCode: "T03", fullName: "Requested Mentor", maxMentees: 1, isActive: true, departmentId: "dept-1" },
    ],
    assignments: [
      { id: "asg-1", studentId: "stu-1", teacherId: "t-old", termId: "term-1", status: "ACTIVE", assignedAt: new Date("2026-01-01") },
    ],
    requests: [
      {
        id: "req-1",
        studentId: "stu-1",
        currentMentorId: "t-old",
        requestedMentorId: "t-req",
        termId: "term-1",
        status: "PENDING",
      },
    ],
  });

  // Case 1: manual transfer replaces active assignment before approveTransferRequest enters tx
  store.install({
    beforeTxWrite: async (state) => {
      state.assignments[0].status = "TRANSFERRED";
      state.assignments.push({
        id: "asg-manual",
        studentId: "stu-1",
        teacherId: "t-b",
        termId: "term-1",
        status: "ACTIVE",
        assignedAt: new Date("2026-01-02"),
      });
    },
  });

  await assert.rejects(
    () => transferService.approveTransferRequest({ requestId: "req-1", reviewedBy: "admin-1" }),
    (err) => err?.statusCode === 409,
  );

  const active = store.state.assignments.filter((a) => a.studentId === "stu-1" && a.status === "ACTIVE");
  assert.equal(active.length, 1);
  assert.equal(active[0].id, "asg-manual");
  assert.equal(store.state.requests[0].status, "PENDING");
});

test("F-040: approveTransferRequest rechecks mentor capacity inside transaction", async () => {
  const store = createTransferStore({
    students: [{ id: "stu-1", registerNumber: "2560001", fullName: "Student One", departmentId: "dept-1" }],
    teachers: [
      { id: "t-old", employeeCode: "T01", fullName: "Old Mentor", maxMentees: 5, isActive: true, departmentId: "dept-1" },
      { id: "t-req", employeeCode: "T03", fullName: "Requested Mentor", maxMentees: 1, isActive: true, departmentId: "dept-1" },
    ],
    assignments: [
      { id: "asg-1", studentId: "stu-1", teacherId: "t-old", termId: "term-1", status: "ACTIVE", assignedAt: new Date("2026-01-01") },
    ],
    requests: [
      {
        id: "req-1",
        studentId: "stu-1",
        currentMentorId: "t-old",
        requestedMentorId: "t-req",
        termId: "term-1",
        status: "PENDING",
      },
    ],
  });

  store.install({
    beforeTxWrite: async (state) => {
      // Another student takes the last slot right before tx begins
      state.assignments.push({
        id: "asg-other",
        studentId: "stu-other",
        teacherId: "t-req",
        termId: "term-1",
        status: "ACTIVE",
        assignedAt: new Date("2026-01-02"),
      });
    },
  });

  await assert.rejects(
    () => transferService.approveTransferRequest({ requestId: "req-1", reviewedBy: "admin-1" }),
    (err) => err?.statusCode === 409,
  );

  assert.equal(store.state.assignments[0].status, "ACTIVE");
  assert.equal(store.state.requests[0].status, "PENDING");
});

// =========================================================================
// Helper: Stubbed student deletion client for F-047, F-048, F-017
// =========================================================================

const DEPENDENCY_MODELS = [
  "mentor_meetings",
  "mentor_meeting_series",
  "mentor_transfer_requests",
  "mentor_projects",
  "academic_semesters",
  "academic_backlogs",
  "detentions",
  "student_documents",
  "student_internships",
  "mentoring_attendance",
];

function createDeleteHarness({
  student = { id: "stu-1", registerNumber: "2560001", fullName: "Empty Student", userAccountId: "usr-1" },
  assignments = [],
  dependencies = {},
  otps = [],
  txOptionsSeen = [],
} = {}) {
  const calls = {
    globalReads: [],
    txReads: [],
    txWrites: [],
  };

  const state = {
    student: student ? { ...student } : null,
    assignments: assignments.map((a) => ({ ...a })),
    enrollmentsDeleted: false,
    studentDeleted: false,
    accountActive: true,
    otps: otps.map((o) => ({ ...o })),
  };

  const matches = (row, where = {}) =>
    Object.entries(where).every(([key, value]) => value === undefined || row[key] === value);

  const makeTx = () => {
    const tx = {
      students: {
        findUnique: async ({ where }) => {
          calls.txReads.push("students.findUnique");
          return state.student && state.student.id === where.id ? { ...state.student } : null;
        },
        delete: async ({ where }) => {
          calls.txWrites.push(["students.delete", where]);
          state.studentDeleted = true;
          return { id: where.id };
        },
      },
      mentor_assignments: {
        findFirst: async ({ where }) => {
          calls.txReads.push(["mentor_assignments.findFirst", where]);
          return state.assignments.find((a) => matches(a, where)) || null;
        },
        deleteMany: async ({ where }) => {
          calls.txWrites.push(["mentor_assignments.deleteMany", where]);
          const before = state.assignments.length;
          state.assignments = state.assignments.filter((a) => !matches(a, where));
          return { count: before - state.assignments.length };
        },
      },
      student_enrollments: {
        deleteMany: async ({ where }) => {
          calls.txWrites.push(["student_enrollments.deleteMany", where]);
          state.enrollmentsDeleted = true;
          return { count: 1 };
        },
      },
      user_accounts: {
        updateMany: async ({ where, data }) => {
          calls.txWrites.push(["user_accounts.updateMany", where, data]);
          if (data.isActive === false) state.accountActive = false;
          return { count: 1 };
        },
      },
      otp_verifications: {
        updateMany: async ({ where, data }) => {
          calls.txWrites.push(["otp_verifications.updateMany", where, data]);
          let count = 0;
          for (const otp of state.otps) {
            if (matches(otp, where)) {
              Object.assign(otp, data);
              count += 1;
            }
          }
          return { count };
        },
      },
    };

    for (const model of DEPENDENCY_MODELS) {
      tx[model] = {
        findFirst: async ({ where }) => {
          calls.txReads.push([`${model}.findFirst`, where]);
          return dependencies[model] ? { id: `${model}-1` } : null;
        },
      };
    }

    return tx;
  };

  // Global reads record that they were called OUTSIDE the transaction
  stubMethod(hodPrisma.students, "findUnique", async ({ where }) => {
    calls.globalReads.push("students.findUnique");
    return state.student && state.student.id === where.id ? { ...state.student } : null;
  });
  stubMethod(hodPrisma.mentor_assignments, "findFirst", async ({ where }) => {
    calls.globalReads.push(["mentor_assignments.findFirst", where]);
    return state.assignments.find((a) => matches(a, where)) || null;
  });
  for (const model of DEPENDENCY_MODELS) {
    if (!hodPrisma[model]) continue;
    stubMethod(hodPrisma[model], "findFirst", async ({ where }) => {
      calls.globalReads.push([`${model}.findFirst`, where]);
      return dependencies[model] ? { id: `${model}-1` } : null;
    });
  }

  stubMethod(hodPrisma, "$transaction", async (fn, options) => {
    txOptionsSeen.push(options);
    const tx = makeTx();
    return fn(tx);
  });

  return { state, calls };
}

// =========================================================================
// F-047 & F-048: Preserve mentoring history & atomic deletion checks
// =========================================================================

test("F-047/F-048: deleteStudent allows genuinely empty student and performs all checks inside Serializable tx", async () => {
  const txOptionsSeen = [];
  const { state, calls } = createDeleteHarness({ txOptionsSeen });

  const result = await studentService.deleteStudent("stu-1");

  assert.equal(result.id, "stu-1");
  assert.equal(calls.globalReads.length, 0, "Expected zero global reads outside transaction");
  assert.equal(txOptionsSeen[0]?.isolationLevel, "Serializable");
  assert.equal(state.studentDeleted, true);
  assert.equal(state.enrollmentsDeleted, true);
  assert.equal(state.accountActive, false);
  assert.equal(
    calls.txWrites.some(([name]) => name === "mentor_assignments.deleteMany"),
    false,
    "mentor_assignments.deleteMany must never be called",
  );
});

test("F-047: deleteStudent refuses student with ACTIVE mentor assignment without deleting history", async () => {
  const { state, calls } = createDeleteHarness({
    assignments: [{ id: "asg-active", studentId: "stu-1", teacherId: "t-1", termId: "term-1", status: "ACTIVE" }],
  });

  await assert.rejects(
    () => studentService.deleteStudent("stu-1"),
    (err) => err?.statusCode === 409,
  );

  assert.equal(state.assignments.length, 1);
  assert.equal(state.studentDeleted, false);
  assert.equal(state.enrollmentsDeleted, false);
  assert.equal(state.accountActive, true);
  assert.equal(
    calls.txWrites.some(([name]) => name === "mentor_assignments.deleteMany"),
    false,
  );
});

test("F-047: deleteStudent refuses student with ended/TRANSFERRED mentor assignment without deleting history", async () => {
  const { state, calls } = createDeleteHarness({
    assignments: [{ id: "asg-old", studentId: "stu-1", teacherId: "t-1", termId: "term-1", status: "TRANSFERRED" }],
  });

  await assert.rejects(
    () => studentService.deleteStudent("stu-1"),
    (err) => err?.statusCode === 409,
  );

  assert.equal(state.assignments.length, 1);
  assert.equal(state.studentDeleted, false);
  assert.equal(state.enrollmentsDeleted, false);
  assert.equal(state.accountActive, true);
  assert.equal(
    calls.txWrites.some(([name]) => name === "mentor_assignments.deleteMany"),
    false,
  );
});

test("F-047: deleteStudent refuses student with mentoring_attendance alone", async () => {
  const { state, calls } = createDeleteHarness({
    dependencies: { mentoring_attendance: true },
  });

  await assert.rejects(
    () => studentService.deleteStudent("stu-1"),
    (err) => err?.statusCode === 409,
  );

  assert.equal(state.studentDeleted, false);
  assert.equal(state.enrollmentsDeleted, false);
  assert.equal(state.accountActive, true);
  assert.equal(
    calls.txWrites.some(([name]) => name === "mentor_assignments.deleteMany"),
    false,
  );
});

test("F-048: deleteStudent maps P2034 serialization conflict to 409", async () => {
  stubMethod(hodPrisma.students, "findUnique", async () => {
    throw new Error("Global hodPrisma.students.findUnique must not be called");
  });
  stubMethod(hodPrisma, "$transaction", async () => {
    const err = new Error("Write conflict or deadlock");
    err.code = "P2034";
    throw err;
  });

  await assert.rejects(
    () => studentService.deleteStudent("stu-1"),
    (err) => err?.statusCode === 409,
  );
});

// =========================================================================
// F-017: Expire PASSWORD_RESET tokens across deactivation and orphan reuse
// =========================================================================

test("F-017: deleteStudent invalidates unused PASSWORD_RESET tokens on deactivation and leaves unrelated accounts/purposes intact", async () => {
  const otps = [
    { id: "otp-target-reset", userAccountId: "usr-1", purpose: "PASSWORD_RESET", verifiedAt: null },
    { id: "otp-target-other", userAccountId: "usr-1", purpose: "EMAIL_VERIFY", verifiedAt: null },
    { id: "otp-other-user", userAccountId: "usr-2", purpose: "PASSWORD_RESET", verifiedAt: null },
  ];
  const { state } = createDeleteHarness({ otps });

  await studentService.deleteStudent("stu-1");

  assert.equal(state.accountActive, false);
  assert.ok(state.otps[0].verifiedAt instanceof Date, "Target PASSWORD_RESET must be invalidated");
  assert.equal(state.otps[1].verifiedAt, null, "Unrelated OTP purpose must remain untouched");
  assert.equal(state.otps[2].verifiedAt, null, "Unrelated user OTP must remain untouched");
});

test("F-017: importStudentsFromPdf invalidates unused PASSWORD_RESET tokens before reactivating an orphan account", async () => {
  const opOrder = [];
  const otps = [
    { id: "otp-old", userAccountId: "orphan-1", purpose: "PASSWORD_RESET", verifiedAt: null },
    { id: "otp-other-purpose", userAccountId: "orphan-1", purpose: "EMAIL_VERIFY", verifiedAt: null },
    { id: "otp-other-user", userAccountId: "usr-other", purpose: "PASSWORD_RESET", verifiedAt: null },
  ];

  let updatedAccount = null;

  stubMethod(hodPrisma.departments, "findUnique", async () => ({
    id: "dept-1",
    name: "ADSE",
    code: "ADSE",
  }));
  stubMethod(hodPrisma.academic_terms, "findUnique", async () => ({
    id: "term-1",
    name: "Term 1",
    semesterNumber: 1,
    status: "ACTIVE",
    startDate: new Date("2026-01-01"),
    endDate: new Date("2026-06-01"),
  }));
  stubMethod(hodPrisma.students, "findMany", async () => []);
  stubMethod(hodPrisma.user_accounts, "findMany", async () => [
    {
      id: "orphan-1",
      username: "2560009",
      email: "old@example.edu",
      role: "STUDENT",
      isActive: false,
      students: null,
    },
  ]);

  stubMethod(hodPrisma, "$transaction", async (fn) => {
    const tx = {
      user_accounts: {
        findFirst: async () => ({ id: "orphan-1" }),
        update: async ({ where, data }) => {
          opOrder.push("user_accounts.update");
          updatedAccount = { where, data };
          return { id: where.id, ...data };
        },
        create: async () => {
          throw new Error("Should reuse orphan account, not create");
        },
      },
      otp_verifications: {
        updateMany: async ({ where, data }) => {
          opOrder.push("otp_verifications.updateMany");
          let count = 0;
          for (const otp of otps) {
            const match =
              otp.userAccountId === where.userAccountId &&
              otp.purpose === where.purpose &&
              otp.verifiedAt === where.verifiedAt;
            if (match) {
              Object.assign(otp, data);
              count += 1;
            }
          }
          return { count };
        },
      },
      students: {
        create: async ({ data }) => ({
          id: data.id,
          registerNumber: data.registerNumber,
          fullName: data.fullName,
          email: data.email,
          semester: data.semester,
        }),
      },
      student_enrollments: {
        create: async ({ data }) => ({ ...data }),
      },
    };
    return fn(tx);
  });

  await studentService.importStudentsFromPdf({
    students: [
      {
        registerNumber: "2560009",
        fullName: "Reimported Student",
        email: "new@example.edu",
        semesterNumber: 1,
        sourceRow: 1,
      },
    ],
    departmentId: "dept-1",
    termId: "term-1",
  });

  assert.equal(updatedAccount?.data?.isActive, true);
  assert.equal(updatedAccount?.data?.mustChangePassword, true);
  assert.equal(updatedAccount?.data?.email, "new@example.edu");
  assert.deepEqual(opOrder, ["otp_verifications.updateMany", "user_accounts.update"]);
  assert.ok(otps[0].verifiedAt instanceof Date, "Old orphan PASSWORD_RESET must be invalidated");
  assert.equal(otps[1].verifiedAt, null, "Unrelated OTP purpose must remain untouched");
  assert.equal(otps[2].verifiedAt, null, "Unrelated user OTP must remain untouched");
});
