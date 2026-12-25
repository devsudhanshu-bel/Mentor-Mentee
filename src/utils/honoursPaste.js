// Turns the copied Knowledge Pro honours or minors page into
// subjects. One page covers every semester; the SEM column says which.
import { GRADE_POINTS } from "./marksCardPaste.js";

const tidy = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

const TITLE = /^(HONOU?RS?|MINORS?)\b/i;

const toMark = (value) => {
  const match = tidy(value).match(/^\*?\s*(\d+(?:\.\d+)?)$/);
  return match ? Number(match[1]) : null;
};

const isMarkCell = (value) => tidy(value) === "-" || tidy(value) === "" || toMark(value) !== null;

const titleCase = (value) => value.toLowerCase().replace(/\b(?!in\b|and\b|of\b|the\b)[a-z]/g, (letter) => letter.toUpperCase());

/** Returns { registerNumber, subjects, problems }, or { error } for the student. */
export const parseHonoursPage = (text) => {
  const flat = tidy(text);
  if (/STATEMENT OF MARKS/i.test(flat)) {
    return { error: "This is a marks card. Please paste it in the Marks card or a Supplementary box." };
  }

  const subjects = [];
  const problems = [];
  let title = "";
  let inTable = false;
  let earned = 0;

  for (const line of String(text ?? "").split(/\r?\n/)) {
    const cells = line.split("\t").map(tidy);
    const filled = cells.filter(Boolean);
    if (!filled.length) continue;

    if (filled.length === 1 && TITLE.test(filled[0])) {
      title = titleCase(filled[0]);
      inTable = false;
      continue;
    }
    if (filled.filter((cell) => /^MARKS AWARDED$/i.test(cell)).length >= 3) {
      inTable = true;
      continue;
    }
    const credits = filled.join(" ").match(/Total Credits? Earned\s*:\s*([\d.]+)/i);
    if (credits) {
      earned += Number(credits[1]);
      inTable = false;
      continue;
    }
    if (!inTable || !title) continue;

    // SI NO, course, sem, CIA (3), ATT (2), ESE (3), total (3), credits, grade, status
    const row = cells.slice(cells.findIndex(Boolean));
    if (!/^\d+$/.test(row[0]) || !/^[1-8]$/.test(row[2] ?? "") || row.length < 16 || !row.slice(3, 15).every(isMarkCell)) {
      return { error: `This row could not be read: "${filled.join(" ").slice(0, 80)}". Please copy the whole page again.` };
    }
    const [ciaMaximum, ciaMinimum, ciaMarks, attendanceMaximum, attendanceMarks, eseMaximum, eseMinimum, eseMarks, maximumMarks, minimumMarks, totalMarks, subjectCredits] =
      row.slice(3, 15).map(toMark);
    const grade = row[15] && row[15] !== "-" ? row[15].toUpperCase() : null;
    subjects.push({
      semester: Number(row[2]),
      name: row[1],
      category: title,
      components: [{ type: "THEORY", ciaMaximum, ciaMinimum, ciaMarks, attendanceMaximum, attendanceMarks, eseMaximum, eseMinimum, eseMarks }],
      maximumMarks, minimumMarks, totalMarks, credits: subjectCredits, grade,
    });
    if (grade && GRADE_POINTS[grade] === undefined) problems.push(`${row[1]}: the grade "${grade}" is not known.`);
  }

  if (!subjects.length) {
    return { error: "This is not the honours or minors page. Open it in Knowledge Pro, press Ctrl+A and Ctrl+C, then paste here." };
  }
  const added = subjects.reduce((sum, subject) => sum + (subject.grade && subject.grade !== "F" ? subject.credits ?? 0 : 0), 0);
  if (earned && added !== earned) {
    problems.push(`The subjects add up to ${added} credits, but the page says ${earned}. Copy the whole page again.`);
  }
  return { registerNumber: flat.match(/Regist(?:er|ration) (?:No|Number)\.?\s*:?\s*(\w+)/i)?.[1] ?? null, subjects, problems };
};
