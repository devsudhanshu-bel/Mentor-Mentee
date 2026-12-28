import { randomUUID } from "node:crypto";

import prisma from "../../../config/prisma.hod.js";
import ApiError from "../../../utils/ApiError.js";
import { hideOldGpa, hideOldSgpa } from "../../../utils/oldMarks.js";
import {
  ATTENTION_RULES,
  getAttentionReasons,
  getCurrentIstMonth,
  getIstMonthRange,
  getIstWeekRange,
} from "./insights.rules.js";

const NOT_CANCELLED = { notIn: ["CANCELLED", "CANCELED"] };
const SEARCH_LIMIT = 5;
const MAX_WEEKS_AGO = 7;
const DAY_MS = 86400000;
const REMINDER_EXPIRY_DAYS = 14;

const contains = (value) => ({ contains: value, mode: "insensitive" });

const formatIstDay = (date) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);

const parseWeeksAgo = (value) => {
  const weeksAgo = Number(value ?? 0);
  if (!Number.isInteger(weeksAgo) || weeksAgo < 0 || weeksAgo > MAX_WEEKS_AGO) {
    throw new ApiError(400, `week must be a whole number from 0 to ${MAX_WEEKS_AGO}.`);
  }
  return weeksAgo;
};

const reminderTitle = ({ start, end }) =>
  `Meeting reminder: ${formatIstDay(start)} to ${formatIstDay(new Date(end.getTime() - 1))}`;

class InsightsService {
  // ==========================================================
  // HEADER SEARCH
  // ==========================================================

  async search(query) {
    const term = String(query ?? "").trim().slice(0, 100);
    if (term.length < 2) return { mentors: [], students: [], meetings: [] };

    const [mentors, students, meetings] = await Promise.all([
      prisma.teachers.findMany({
        where: {
          OR: [
            { fullName: contains(term) },
            { employeeCode: contains(term) },
            { email: contains(term) },
          ],
        },
        select: { id: true, fullName: true, employeeCode: true, designation: true },
        orderBy: { fullName: "asc" },
        take: SEARCH_LIMIT,
      }),
      prisma.students.findMany({
        where: {
          OR: [
            { fullName: contains(term) },
            { registerNumber: contains(term) },
            { email: contains(term) },
          ],
        },
        select: { id: true, fullName: true, registerNumber: true, semester: true },
        orderBy: { fullName: "asc" },
        take: SEARCH_LIMIT,
      }),
      prisma.mentor_meetings.findMany({
        where: {
          OR: [
            { title: contains(term) },
            { students: { is: { fullName: contains(term) } } },
            { teachers: { is: { fullName: contains(term) } } },
          ],
        },
        select: {
          id: true,
          title: true,
          startAt: true,
          status: true,
          mentorTeacherId: true,
          students: { select: { fullName: true } },
          teachers: { select: { fullName: true } },
        },
        orderBy: { startAt: "desc" },
        take: SEARCH_LIMIT,
      }),
    ]);

    return {
      mentors,
      students,
      meetings: meetings.map((meeting) => ({
        id: meeting.id,
        title: meeting.title,
        startAt: meeting.startAt,
        status: meeting.status,
        mentorId: meeting.mentorTeacherId,
        mentorName: meeting.teachers?.fullName ?? null,
        studentName: meeting.students?.fullName ?? null,
      })),
    };
  }

  // ==========================================================
  // MENTOR FOLLOW-UP
  // Same "held meeting" rule as the dashboard card, so the list always
  // matches the number the admin clicked.
  // ==========================================================

  async getMentorFollowUp(week) {
    const weeksAgo = parseWeeksAgo(week);
    const range = getIstWeekRange(weeksAgo);
    const now = new Date();
    const heldUntil = range.end < now ? range.end : now;

    const mentors = await prisma.teachers.findMany({
      where: {
        isActive: true,
        mentor_meetings: {
          none: { startAt: { gte: range.start, lt: heldUntil }, status: NOT_CANCELLED },
        },
      },
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        designation: true,
        user_accounts: { select: { id: true, isActive: true } },
        _count: { select: { mentor_assignments: { where: { status: "ACTIVE" } } } },
      },
      orderBy: { fullName: "asc" },
    });

    const mentorIds = mentors.map((mentor) => mentor.id);
    const [lastMeetings, reminders] = await Promise.all([
      prisma.mentor_meetings.groupBy({
        by: ["mentorTeacherId"],
        where: {
          mentorTeacherId: { in: mentorIds },
          startAt: { lte: now },
          status: NOT_CANCELLED,
        },
        _max: { startAt: true },
      }),
      prisma.announcement_recipients.findMany({
        where: {
          announcements: {
            is: { title: reminderTitle(range), category: "MEETING_EVENT", status: "PUBLISHED" },
          },
        },
        select: { userAccountId: true, createdAt: true },
      }),
    ]);

    const lastMeetingByMentor = new Map(
      lastMeetings.map((row) => [row.mentorTeacherId, row._max.startAt]),
    );
    const remindedAt = new Map();
    for (const row of reminders) {
      const known = remindedAt.get(row.userAccountId);
      if (!known || row.createdAt > known) remindedAt.set(row.userAccountId, row.createdAt);
    }

    return {
      week: weeksAgo,
      weekStart: range.start,
      weekEnd: range.end,
      mentors: mentors.map((mentor) => ({
        id: mentor.id,
        fullName: mentor.fullName,
        employeeCode: mentor.employeeCode,
        designation: mentor.designation,
        students: mentor._count.mentor_assignments,
        lastMeetingAt: lastMeetingByMentor.get(mentor.id) ?? null,
        canRemind: Boolean(mentor.user_accounts?.isActive),
        remindedAt: remindedAt.get(mentor.user_accounts?.id) ?? null,
      })),
    };
  }

  async sendMentorReminders(adminId, { week, mentorIds, message } = {}) {
    if (
      !Array.isArray(mentorIds) ||
      mentorIds.length === 0 ||
      mentorIds.length > 500 ||
      !mentorIds.every((id) => typeof id === "string" && id)
    ) {
      throw new ApiError(400, "Select at least one mentor to remind.");
    }
    const text = typeof message === "string" ? message.trim() : "";
    if (!text || text.length > 2000) {
      throw new ApiError(400, "Message is required and must not exceed 2000 characters.");
    }

    const range = getIstWeekRange(parseWeeksAgo(week));
    const now = new Date();
    const heldUntil = range.end < now ? range.end : now;

    // Re-check at send time: a mentor may have held a meeting since the list loaded.
    const mentors = await prisma.teachers.findMany({
      where: {
        id: { in: [...new Set(mentorIds)] },
        isActive: true,
        user_accounts: { is: { isActive: true, role: "MENTOR" } },
        mentor_meetings: {
          none: { startAt: { gte: range.start, lt: heldUntil }, status: NOT_CANCELLED },
        },
      },
      select: { userAccountId: true },
    });
    if (mentors.length === 0) {
      throw new ApiError(409, "None of the selected mentors need this reminder any more.");
    }

    const announcementId = randomUUID();
    await prisma.$transaction([
      prisma.announcements.create({
        data: {
          id: announcementId,
          title: reminderTitle(range),
          message: text,
          audience: "MENTORS",
          category: "MEETING_EVENT",
          priority: "HIGH",
          status: "PUBLISHED",
          publishedById: adminId,
          publishedAt: now,
          expiresAt: new Date(now.getTime() + REMINDER_EXPIRY_DAYS * DAY_MS),
        },
      }),
      prisma.announcement_recipients.createMany({
        data: mentors.map((mentor) => ({
          id: randomUUID(),
          announcementId,
          userAccountId: mentor.userAccountId,
          deliveredAt: now,
        })),
      }),
    ]);

    return { sent: mentors.length, skipped: new Set(mentorIds).size - mentors.length };
  }

  // ==========================================================
  // STUDENTS WHO NEED ATTENTION
  // ==========================================================

  async getStudentsNeedingAttention() {
    const now = new Date();

    const [students, lastMeetings, lastSessions] = await Promise.all([
      prisma.students.findMany({
        where: { status: "ACTIVE" },
        select: {
          id: true,
          fullName: true,
          registerNumber: true,
          semester: true,
          section: true,
          overallAttendance: true,
          academicSemesters: { select: { semesterNumber: true, sgpa: true } },
          _count: { select: { academicBacklogs: { where: { status: "ACTIVE" } } } },
          mentor_assignments: {
            where: { status: "ACTIVE" },
            orderBy: { assignedAt: "desc" },
            take: 1,
            select: { assignedAt: true, teachers: { select: { id: true, fullName: true } } },
          },
        },
      }),
      prisma.mentor_meetings.groupBy({
        by: ["studentId"],
        where: { startAt: { lte: now }, status: NOT_CANCELLED },
        _max: { startAt: true },
      }),
      // Being marked present in a mentoring session also counts as contact.
      prisma.mentoring_attendance.groupBy({
        by: ["studentId"],
        where: { status: "PRESENT", sessionDate: { lte: now } },
        _max: { sessionDate: true },
      }),
    ]);

    await hideOldGpa(students);
    const lastContact = new Map(lastMeetings.map((row) => [row.studentId, row._max.startAt]));
    for (const row of lastSessions) {
      const known = lastContact.get(row.studentId);
      if (!known || row._max.sessionDate > known) lastContact.set(row.studentId, row._max.sessionDate);
    }

    const counts = {};
    const flagged = [];
    let missingAttendance = 0;
    let missingSgpa = 0;

    for (const student of students) {
      const assignment = student.mentor_assignments[0];
      student.academicSemesters = student.academicSemesters.map((semester) => hideOldSgpa(student, semester));
      if (student.overallAttendance === null) missingAttendance += 1;
      if (!student.academicSemesters.some((semester) => semester.sgpa > 0)) missingSgpa += 1;

      const lastMeetingAt = lastContact.get(student.id) ?? null;
      const reasons = getAttentionReasons(
        {
          attendance: student.overallAttendance,
          activeBacklogs: student._count.academicBacklogs,
          semesters: student.academicSemesters,
          mentor: assignment ? { assignedAt: assignment.assignedAt } : null,
          lastMeetingAt,
        },
        now,
      );
      if (reasons.length === 0) continue;

      for (const reason of reasons) counts[reason.code] = (counts[reason.code] || 0) + 1;
      flagged.push({
        id: student.id,
        fullName: student.fullName,
        registerNumber: student.registerNumber,
        semester: student.semester,
        section: student.section,
        mentor: assignment?.teachers ?? null,
        lastMeetingAt,
        reasons: reasons.map(({ code, label }) => ({ code, label })),
        score: reasons.reduce((total, reason) => total + reason.weight, 0),
      });
    }

    flagged.sort((a, b) => b.score - a.score || a.fullName.localeCompare(b.fullName));

    return {
      rules: ATTENTION_RULES,
      totalStudents: students.length,
      missingAttendance,
      missingSgpa,
      counts,
      students: flagged,
    };
  }

  // ==========================================================
  // MONTHLY REPORT
  // ==========================================================

  async getMonthlyReport(month = getCurrentIstMonth()) {
    const range = getIstMonthRange(month);
    if (!range) throw new ApiError(400, "month must use the YYYY-MM format.");
    const now = new Date();
    if (range.start > now) throw new ApiError(400, "Choose the current month or an earlier one.");
    const heldUntil = range.end < now ? range.end : now;

    const [mentors, meetings, attention] = await Promise.all([
      prisma.teachers.findMany({
        where: { isActive: true },
        select: {
          id: true,
          fullName: true,
          designation: true,
          maxMentees: true,
          _count: { select: { mentor_assignments: { where: { status: "ACTIVE" } } } },
        },
        orderBy: { fullName: "asc" },
      }),
      prisma.mentor_meetings.findMany({
        where: { startAt: { gte: range.start, lt: heldUntil }, status: NOT_CANCELLED },
        select: { id: true, groupId: true, mentorTeacherId: true, studentId: true, status: true },
      }),
      this.getStudentsNeedingAttention(),
    ]);

    // A group meeting has one row per student; count it once.
    const byMentor = new Map();
    const heldKeys = new Set();
    const completedKeys = new Set();
    const studentsMet = new Set();
    for (const meeting of meetings) {
      const key = meeting.groupId || meeting.id;
      heldKeys.add(key);
      if (meeting.status === "COMPLETED") completedKeys.add(key);
      studentsMet.add(meeting.studentId);
      const entry = byMentor.get(meeting.mentorTeacherId) ?? { held: new Set(), students: new Set() };
      entry.held.add(key);
      entry.students.add(meeting.studentId);
      byMentor.set(meeting.mentorTeacherId, entry);
    }

    const mentorRows = mentors.map((mentor) => ({
      id: mentor.id,
      fullName: mentor.fullName,
      designation: mentor.designation,
      students: mentor._count.mentor_assignments,
      capacity: mentor.maxMentees,
      meetingsHeld: byMentor.get(mentor.id)?.held.size ?? 0,
      studentsMet: byMentor.get(mentor.id)?.students.size ?? 0,
    }));
    const mentorsWithStudents = mentorRows.filter((mentor) => mentor.students > 0).length;
    const unassigned = attention.counts.NO_MENTOR || 0;
    const assigned = attention.totalStudents - unassigned;

    return {
      month,
      generatedAt: now,
      summary: {
        totalStudents: attention.totalStudents,
        assignedStudents: assigned,
        unassignedStudents: unassigned,
        totalMentors: mentors.length,
        studentsPerMentor: mentorsWithStudents
          ? Number((assigned / mentorsWithStudents).toFixed(1))
          : null,
        meetingsHeld: heldKeys.size,
        meetingsMarkedCompleted: completedKeys.size,
        studentsMet: studentsMet.size,
        mentorsWithMeetings: mentorRows.filter((mentor) => mentor.meetingsHeld > 0).length,
      },
      mentors: mentorRows,
      attention,
    };
  }
}

export default new InsightsService();
