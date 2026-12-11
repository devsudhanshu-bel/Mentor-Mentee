import api from "../api/axios";
import dashboardApi from "../api/dashboard.api";
import { getAcademicOverview, getAcademicSemester } from "../api/academic.api";
import { getSemesterAttendance } from "../api/attendance.api";

export const getProgressTone = (percentage) => {
  const pct = Number(percentage) || 0;
  if (pct >= 75) {
    return {
      stroke: "#16A34A",
      bar: "bg-green-600",
      badge: "bg-green-100 text-green-700",
      pill: "border-green-200 bg-green-50/70 text-green-800 hover:bg-green-100/70",
      label: pct >= 100 ? "Complete" : "On Track",
    };
  }
  if (pct >= 40) {
    return {
      stroke: "#EAB308",
      bar: "bg-amber-500",
      badge: "bg-amber-100 text-amber-800",
      pill: "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70",
      label: "In Progress",
    };
  }
  return {
    stroke: "#DC2626",
    bar: "bg-red-600",
    badge: "bg-red-100 text-red-700",
    pill: "border-red-200 bg-red-50/70 text-red-800 hover:bg-red-100/70",
    label: "Needs Attention",
  };
};

// ==========================================================
// DATA SANITIZATION GUARD
// ==========================================================

const INVALID_PLACEHOLDERS = new Set([
  "null",
  "undefined",
  "not available",
  "not assigned",
  "na",
  "n/a",
  "-",
  "—",
  "dd - mm - yyyy",
  "dd-mm-yyyy",
  "yyyy-mm-dd",
]);

export const isValidFieldValue = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "boolean") return value;

  const text = String(value).trim();
  if (!text) return false;

  const lower = text.toLowerCase();
  if (INVALID_PLACEHOLDERS.has(lower)) return false;
  if (lower.startsWith("select ")) return false;

  return true;
};

const pickFirstValid = (...candidates) => {
  for (const candidate of candidates) {
    if (isValidFieldValue(candidate)) {
      return candidate;
    }
  }
  return null;
};

const unwrapData = (res) =>
  res?.data?.data ?? res?.data ?? res ?? null;

// ==========================================================
// PILLAR CALCULATIONS
// ==========================================================

export const computeProfileProgress = (personal, parent, contact) => {
  const p = personal || {};
  const par = parent || {};
  const con = contact || {};

  // 1A. Personal Information (15.00% — 14 core fields)
  const personalChecks = [
    { label: "Full Name", ok: isValidFieldValue(p.fullName) },
    { label: "Register Number", ok: isValidFieldValue(p.registerNumber) },
    { label: "Programme", ok: isValidFieldValue(p.programme) },
    { label: "Semester", ok: isValidFieldValue(p.semester ?? p.currentSemester) },
    { label: "Department", ok: isValidFieldValue(p.department) },
    { label: "Date of Birth", ok: isValidFieldValue(p.dateOfBirth ?? p.dob) },
    { label: "Admission Number", ok: isValidFieldValue(p.admissionNumber) },
    { label: "Gender", ok: isValidFieldValue(p.gender) },
    { label: "Blood Group", ok: isValidFieldValue(p.bloodGroup) },
    { label: "Nationality", ok: isValidFieldValue(p.nationality) },
    { label: "Section", ok: isValidFieldValue(p.section) },
    { label: "Religion", ok: isValidFieldValue(p.religion) },
    { label: "Student Type", ok: isValidFieldValue(p.studentType) },
    { label: "Permanent Address", ok: isValidFieldValue(p.permanentAddress ?? p.address) },
  ];

  const validPersonalCount = personalChecks.filter((c) => c.ok).length;
  const personalScore = (validPersonalCount / 14) * 15;

  // 1B. Parent / Guardian Details (10.00%)
  const fatherOk =
    isValidFieldValue(par.fatherName) &&
    isValidFieldValue(par.fatherMobile ?? par.fatherPhone);
  const motherOk =
    isValidFieldValue(par.motherName) &&
    isValidFieldValue(par.motherMobile ?? par.motherPhone);
  const guardianOk =
    isValidFieldValue(par.guardianName) &&
    isValidFieldValue(par.guardianMobile ?? par.guardianPhone);

  const primaryParentOk = fatherOk || motherOk || guardianOk;
  const isHosteller =
    String(p.studentType || "")
      .trim()
      .toLowerCase()
      .includes("hostel");

  const requiredGuardianUnits = isHosteller ? 2 : 1;
  const completedGuardianUnits =
    (primaryParentOk ? 1 : 0) + (isHosteller && guardianOk ? 1 : 0);
  const parentScore = (completedGuardianUnits / requiredGuardianUnits) * 10;

  // 1C. Contact Details (8.33%)
  const studentMobile = pickFirstValid(
    con.personalMobile,
    con.mobileNumber,
    con.phoneNumber,
    p.phoneNumber
  );
  const emergencyPhone = pickFirstValid(
    con.emergencyContactNumber,
    con.emergencyPhone,
    con.alternateMobile,
    par.guardianMobile,
    par.fatherMobile
  );
  const sameAsPermanent = Boolean(
    con.sameAsPermanent ?? con.sameAsCurrentAddress ?? false
  );
  const currentAddress = pickFirstValid(
    con.currentAddress,
    con.address,
    sameAsPermanent ? p.permanentAddress ?? p.address : null
  );

  const contactChecks = [
    { label: "Student Mobile Number", ok: isValidFieldValue(studentMobile) },
    { label: "Emergency / Alternate Contact", ok: isValidFieldValue(emergencyPhone) },
    { label: "Current Address", ok: isValidFieldValue(currentAddress) },
  ];
  const validContactCount = contactChecks.filter((c) => c.ok).length;
  const contactScore = (validContactCount / 3) * 8.33;

  const score = Math.min(33.33, personalScore + parentScore + contactScore);
  const percent = Math.min(100, Math.round((score / 33.33) * 100));

  const missing = [
    ...personalChecks.filter((c) => !c.ok).map((c) => `Personal: ${c.label}`),
    ...(!primaryParentOk ? ["Parent/Guardian: Primary parent name & phone"] : []),
    ...(isHosteller && !guardianOk
      ? ["Parent/Guardian: Local guardian name & phone (Hosteller)"]
      : []),
    ...contactChecks.filter((c) => !c.ok).map((c) => `Contact: ${c.label}`),
  ];

  return {
    score,
    percent,
    complete: missing.length === 0,
    missing,
    subSections: {
      personal: { valid: validPersonalCount, total: 14, score: personalScore },
      parent: {
        valid: completedGuardianUnits,
        total: requiredGuardianUnits,
        score: parentScore,
      },
      contact: { valid: validContactCount, total: 3, score: contactScore },
    },
  };
};

export const computeAcademicsProgress = (
  academicOverview,
  currentSemesterDetail
) => {
  const overview = academicOverview?.data ?? academicOverview ?? {};
  const currentSem = Math.max(1, Number(overview?.currentSemester || 1));
  const semesters = Array.isArray(overview?.semesters)
    ? overview.semesters
    : [];

  // 2A. Past Semesters (15.00% — Sem 1..N-1)
  const requiredPastCount = Math.max(0, currentSem - 1);
  let completedPastCount = 0;

  for (let semNum = 1; semNum <= requiredPastCount; semNum += 1) {
    const record = semesters.find(
      (s) => Number(s?.semesterNumber ?? s?.semester) === semNum
    );
    const hasSubjects =
      Array.isArray(record?.subjects || record?.courses) &&
      (record?.subjects || record?.courses || []).length > 0;
    if (record?.hasRecord === true || hasSubjects) {
      completedPastCount += 1;
    }
  }

  const pastScore =
    requiredPastCount === 0
      ? 15
      : (completedPastCount / requiredPastCount) * 15;

  // 2B. Current Semester Courses (10.00%)
  const currentFromOverview = semesters.find(
    (s) => Number(s?.semesterNumber ?? s?.semester) === currentSem
  );
  const currentSemObj =
    currentSemesterDetail?.semester ??
    currentSemesterDetail?.data?.semester ??
    currentSemesterDetail ??
    currentFromOverview ??
    {};

  const currentSubjects = Array.isArray(
    currentSemObj?.subjects || currentSemObj?.courses
  )
    ? currentSemObj.subjects || currentSemObj.courses
    : [];

  const totalSubjects = currentSubjects.length;
  const currentSubjectsScore = totalSubjects > 0 ? 10 : 0;

  // 2C. Internal / CIA Marks (8.33%)
  const subjectsWithMarks = currentSubjects.filter((sub) =>
    [sub?.cia1, sub?.mse, sub?.cia3, sub?.ese, sub?.totalMarksObtained].some(
      (v) => v !== null && v !== undefined && v !== ""
    )
  ).length;

  const ciaScore =
    totalSubjects > 0 ? (subjectsWithMarks / totalSubjects) * 8.33 : 0;

  const score = Math.min(33.33, pastScore + currentSubjectsScore + ciaScore);
  const percent = Math.min(100, Math.round((score / 33.33) * 100));

  const missing = [];
  if (requiredPastCount > 0 && completedPastCount < requiredPastCount) {
    missing.push(
      `Past Semesters: ${requiredPastCount - completedPastCount} of ${requiredPastCount} semester(s) pending`
    );
  }
  if (totalSubjects === 0) {
    missing.push(`Semester ${currentSem}: No enrolled courses listed`);
  } else if (subjectsWithMarks < totalSubjects) {
    missing.push(
      `Internal/CIA Marks: ${totalSubjects - subjectsWithMarks} subject(s) missing marks`
    );
  }

  return {
    score,
    percent,
    complete: missing.length === 0,
    missing,
    subSections: {
      pastSemesters: {
        valid: completedPastCount,
        total: requiredPastCount,
        score: pastScore,
      },
      currentSubjects: {
        valid: totalSubjects,
        score: currentSubjectsScore,
      },
      internalMarks: {
        valid: subjectsWithMarks,
        total: totalSubjects,
        score: ciaScore,
      },
    },
  };
};

export const computeAttendanceProgress = (
  currentSemester,
  semesterAttendanceMap
) => {
  const currentSem = Math.max(1, Number(currentSemester || 1));
  const unlockedCount = Math.max(0, currentSem - 1);

  let activeSemesters = unlockedCount;
  let completedSemesters = 0;
  let lowestSubject = null;
  const missing = [];

  for (let semNum = 1; semNum <= currentSem; semNum += 1) {
    const data = semesterAttendanceMap?.[semNum] || {};
    const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
    const hasClassesHeld = subjects.some(
      (sub) => Number(sub?.classesHeld ?? sub?.totalClasses ?? sub?.conducted ?? 0) > 0
    );

    if (semNum < currentSem) {
      if (hasClassesHeld) {
        completedSemesters += 1;
      } else {
        missing.push(`Semester ${semNum}: Attendance records pending`);
      }
    } else if (hasClassesHeld) {
      // Current semester enters the denominator only once Classes Held > 0
      activeSemesters += 1;
      completedSemesters += 1;
    }

    for (const sub of subjects) {
      const held = Number(sub?.classesHeld ?? sub?.totalClasses ?? 0);
      const pct = Number(sub?.percentage);
      if (held > 0 && Number.isFinite(pct) && pct < 75) {
        if (!lowestSubject || pct < lowestSubject.percentage) {
          lowestSubject = {
            name: sub?.subjectName || sub?.courseName || `Sem ${semNum}`,
            percentage: Math.round(pct),
          };
        }
      }
    }
  }

  const score =
    activeSemesters > 0
      ? Math.min(33.33, (completedSemesters / activeSemesters) * 33.33)
      : 33.33;
  const percent = Math.min(100, Math.round((score / 33.33) * 100));

  return {
    score,
    percent,
    complete: missing.length === 0,
    missing,
    lowestSubject,
    activeSemesters,
    completedSemesters,
  };
};

// ==========================================================
// FETCH & COMPUTE FULL PROGRESS SUMMARY
// ==========================================================

export const fetchStudentProgress = async () => {
  const [personalRes, parentRes, contactRes, academicRes, dashboardRes] =
    await Promise.allSettled([
      api.get("/mentee/profile/personal"),
      api.get("/mentee/profile/parent"),
      api.get("/mentee/profile/contact"),
      getAcademicOverview(),
      dashboardApi.getOverview(),
    ]);

  const personal =
    personalRes.status === "fulfilled" ? unwrapData(personalRes.value) : null;
  const parent =
    parentRes.status === "fulfilled" ? unwrapData(parentRes.value) : null;
  const contact =
    contactRes.status === "fulfilled" ? unwrapData(contactRes.value) : null;
  const academicOverview =
    academicRes.status === "fulfilled" ? academicRes.value : null;
  const dashboard =
    dashboardRes.status === "fulfilled" ? dashboardRes.value : null;

  const currentSem = Math.max(
    1,
    Number(
      academicOverview?.currentSemester ??
        academicOverview?.data?.currentSemester ??
        personal?.semester ??
        personal?.currentSemester ??
        dashboard?.kpis?.currentSemester ??
        1
    )
  );

  // Fetch current semester academics + attendance for 1..currentSem
  const attendancePromises = Array.from({ length: currentSem }, (_, idx) => {
    const semNum = idx + 1;
    return getSemesterAttendance(semNum)
      .then((res) => [semNum, res?.data ?? res ?? {}])
      .catch(() => [semNum, {}]);
  });

  const [currentSemRes, ...attendanceEntries] = await Promise.all([
    getAcademicSemester(currentSem).catch(() => null),
    ...attendancePromises,
  ]);

  const attendanceMap = Object.fromEntries(attendanceEntries);

  const profilePillar = computeProfileProgress(personal, parent, contact);
  const academicsPillar = computeAcademicsProgress(
    academicOverview,
    currentSemRes
  );
  const attendancePillar = computeAttendanceProgress(currentSem, attendanceMap);

  const rawTotal =
    profilePillar.score + academicsPillar.score + attendancePillar.score;
  const totalPercentage = Math.min(100, Math.round(rawTotal));

  // Determine first incomplete pillar for contextual CTA
  let nextAction = {
    label: "View Progress",
    path: "/student/progress",
  };

  if (!profilePillar.complete) {
    nextAction = { label: "Complete Profile", path: "/student/profile" };
  } else if (!academicsPillar.complete) {
    nextAction = { label: "Complete Academics", path: "/student/academics" };
  } else if (!attendancePillar.complete) {
    nextAction = { label: "Update Attendance", path: "/student/attendance" };
  }

  const kpis = dashboard?.kpis ?? {};
  const optionalPortfolio = {
    documents: Number(kpis.documentCount ?? 0),
    internships: Number(kpis.internshipCount ?? 0),
    nextMeeting: kpis.nextMeeting ?? null,
  };

  return {
    totalPercentage,
    rawTotal: Number(rawTotal.toFixed(2)),
    isComplete: totalPercentage >= 100,
    nextAction,
    currentSemester: currentSem,
    pillars: {
      profile: profilePillar,
      academics: academicsPillar,
      attendance: attendancePillar,
    },
    optionalPortfolio,
  };
};
