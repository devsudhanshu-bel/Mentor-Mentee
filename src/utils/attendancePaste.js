// Turns a copied attendance page (Ctrl+A, Ctrl+C) into subjects with their
// course codes. The student's name and class on the page are not returned.

const tidy = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

const COURSE_CODE = /^[A-Z]{2,6}\d{3}[A-Z0-9]*$/;
const HOURS = /^(\d+)\s*\/\s*(\d+)$/;
const NUMBER_CELL = /^(-|\d+(\.\d+)?%?)$/;
const PART = /^\W*(Theory|Practical)$/i;

const matchesPercentage = ({ attended, held, percentage }) =>
  percentage === null || (held > 0 && Math.abs((attended / held) * 100 - percentage) < 0.011);

/**
 * Returns { subjects, problems }, or { error } with a message for the student.
 * problems lists anything that does not add up, to be shown for checking.
 */
export const parseAttendancePage = (text) => {
  const lines = String(text ?? "").split(/\r?\n/);
  const heading = lines.findIndex((line) => /\bCourse\b/i.test(line) && /Attended\s*\/\s*Scheduled/i.test(line));
  if (heading === -1) {
    return { error: "This is not the attendance page. Open your course-wise attendance, press Ctrl+A and Ctrl+C, then paste here." };
  }
  if (lines.slice(heading + 1).some((line) => /Attended\s*\/\s*Scheduled/i.test(line))) {
    return { error: "More than one attendance page was pasted. Please paste one semester at a time." };
  }

  // "Overall Attendance 90.44% 369 / 408 hrs" above the table
  const overall = tidy(lines.slice(0, heading).join(" ")).match(/Overall Attendance.*?(\d+)\s*\/\s*(\d+)\s*hrs/i);

  const rows = [];
  let labels = []; // name, code and tags seen since the last hours
  let last = null;

  for (const line of lines.slice(heading + 1)) {
    const cells = line.split("\t").map(tidy).filter(Boolean);
    if (!cells.length) continue;

    const part = cells[0].match(PART);
    const partHours = cells[1]?.match(HOURS);
    if (part && partHours) {
      if (last) last.parts.push({ type: part[1].toUpperCase(), attended: Number(partHours[1]), held: Number(partHours[2]) });
      continue;
    }

    for (const cell of cells) {
      const hours = cell.match(HOURS);
      if (hours) {
        last = {
          name: labels[0] ?? "",
          courseCode: labels.slice(1).find((label) => COURSE_CODE.test(label)) ?? "",
          attended: Number(hours[1]),
          held: Number(hours[2]),
          percentage: null,
          parts: [],
        };
        rows.push(last);
        labels = [];
      } else if (NUMBER_CELL.test(cell)) {
        if (cell.endsWith("%") && last && !labels.length) last.percentage = Number(cell.slice(0, -1));
      } else if (!/^view details$/i.test(cell)) {
        labels.push(cell);
      }
    }
  }

  if (!rows.length || rows.some((row) => !row.name)) {
    return { error: "The attendance table could not be read. Press Ctrl+A on that page, then copy and paste again." };
  }

  const problems = [];
  for (const row of rows) {
    const flag = (message) => problems.push({ subject: row.name, message });
    if (row.attended > row.held) flag(`Attended hours (${row.attended}) are more than scheduled hours (${row.held}).`);
    else if (!matchesPercentage(row)) flag(`${row.attended} / ${row.held} does not match ${row.percentage}%.`);

    const sum = (key) => row.parts.reduce((total, item) => total + item[key], 0);
    if (row.parts.length && (sum("attended") !== row.attended || sum("held") !== row.held)) {
      flag("Theory and Practical do not add up to the subject's hours.");
    }
  }

  const attended = rows.reduce((total, row) => total + row.attended, 0);
  const held = rows.reduce((total, row) => total + row.held, 0);
  if (overall && (attended !== Number(overall[1]) || held !== Number(overall[2]))) {
    problems.push({
      subject: null,
      message: `The subjects add up to ${attended} / ${held}, but the page says ${overall[1]} / ${overall[2]}. Copy the whole page again.`,
    });
  }

  // Extracurricular hours count in the official percentage, but it is not a
  // course: it has no code, and the Academics pages leave it out.
  const seen = new Set();
  for (const { name, courseCode } of rows) {
    if (!courseCode && /^extra\s*-?\s*curricular$/i.test(name)) continue;
    if (!courseCode) problems.push({ subject: name, message: "The course code is missing. Please type it in." });
    else if (seen.has(courseCode)) problems.push({ subject: name, message: `The course code ${courseCode} appears twice.` });
    seen.add(courseCode);
  }

  return { subjects: rows, problems };
};
