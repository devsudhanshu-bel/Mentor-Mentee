// Pure rules shared by the Needs Attention panel and the monthly report.

export const ATTENTION_RULES = {
  attendanceBelow: 75, // percent
  sgpaDrop: 0.5, // between the two most recent semesters with an SGPA
  meetingWindowDays: 30,
};

const DAY_MS = 86400000;
const IST_OFFSET_MS = 330 * 60 * 1000;

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

/** Monday 00:00 India time, `weeksAgo` weeks back, with the exclusive end. */
export const getIstWeekRange = (weeksAgo = 0, now = new Date()) => {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const daysSinceMonday = (ist.getUTCDay() + 6) % 7;
  const start = new Date(
    Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - daysSinceMonday - weeksAgo * 7) -
      IST_OFFSET_MS,
  );
  return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
};

/** India-time range for "YYYY-MM"; null when the text is not a valid month. */
export const getIstMonthRange = (month) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(month ?? ""));
  if (!match) return null;
  const year = Number(match[1]);
  const index = Number(match[2]) - 1;
  return {
    start: new Date(Date.UTC(year, index, 1) - IST_OFFSET_MS),
    end: new Date(Date.UTC(year, index + 1, 1) - IST_OFFSET_MS),
  };
};

export const getCurrentIstMonth = (now = new Date()) =>
  new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 7);

/**
 * Reasons a student needs attention. Missing data is never treated as a
 * problem (or as a good result): callers report it separately.
 */
export const getAttentionReasons = (student, now = new Date()) => {
  const reasons = [];

  if (isNumber(student.attendance) && student.attendance < ATTENTION_RULES.attendanceBelow) {
    reasons.push({
      code: "LOW_ATTENDANCE",
      label: `Attendance ${Number(student.attendance.toFixed(1))}%`,
      weight: student.attendance < 65 ? 4 : 3,
    });
  }

  if (student.activeBacklogs > 0) {
    reasons.push({
      code: "BACKLOGS",
      label: `${student.activeBacklogs} active backlog${student.activeBacklogs === 1 ? "" : "s"}`,
      weight: student.activeBacklogs >= 3 ? 4 : 3,
    });
  }

  const graded = (student.semesters || [])
    .filter((semester) => isNumber(semester.sgpa) && semester.sgpa > 0)
    .sort((a, b) => a.semesterNumber - b.semesterNumber);
  if (graded.length >= 2) {
    const [previous, latest] = graded.slice(-2);
    if (previous.sgpa - latest.sgpa >= ATTENTION_RULES.sgpaDrop - 1e-9) {
      reasons.push({
        code: "SGPA_DROP",
        label: `SGPA fell ${previous.sgpa.toFixed(2)} to ${latest.sgpa.toFixed(2)}`,
        weight: 2,
      });
    }
  }

  if (!student.mentor) {
    reasons.push({ code: "NO_MENTOR", label: "No mentor assigned", weight: 2 });
  } else {
    const cutoff = now.getTime() - ATTENTION_RULES.meetingWindowDays * DAY_MS;
    const assignedLongEnough = new Date(student.mentor.assignedAt).getTime() <= cutoff;
    const metRecently =
      student.lastMeetingAt && new Date(student.lastMeetingAt).getTime() >= cutoff;
    // Newly assigned students get the full window before being flagged.
    if (assignedLongEnough && !metRecently) {
      reasons.push({
        code: "NO_RECENT_MEETING",
        label: student.lastMeetingAt
          ? `No meeting in ${ATTENTION_RULES.meetingWindowDays} days`
          : "No meeting recorded",
        weight: 1,
      });
    }
  }

  return reasons;
};
