// Turns a copied Knowledge Pro marks card page (Ctrl+A, Ctrl+C) into data.
// Only the fields returned here are kept; names, parents and IDs on the page
// are never read out of the pasted text.

// Printed on every marks card under "Details of Grade".
export const GRADE_POINTS = { O: 4, "A+": 3.6, A: 3.2, "B+": 2.8, B: 2.4, C: 2, P: 1.6, F: 0 };

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
const MONTHS = [
  "JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE",
  "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER",
];

const tidy = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

// "*07" is a failed mark, "-" means the card has no such mark.
const toMark = (value) => {
  const match = tidy(value).match(/^\*?\s*(\d+(?:\.\d+)?)$/);
  return match ? Number(match[1]) : null;
};

const isMarkCell = (value) => tidy(value) === "-" || toMark(value) !== null;

const readComponent = (type, cells) => {
  const [ciaMaximum, ciaMinimum, ciaMarks, attendanceMaximum, attendanceMarks, eseMaximum, eseMinimum, eseMarks] =
    cells.map(toMark);
  return {
    type: type.toUpperCase(),
    ciaMaximum, ciaMinimum, ciaMarks,
    attendanceMaximum, attendanceMarks,
    eseMaximum, eseMinimum, eseMarks,
  };
};

const sum = (values) => values.reduce((total, value) => total + (value ?? 0), 0);

export const isAdditionalCredit = (category) => /additional\s+credit/i.test(category || "");

/** Credit-weighted GPA on the 4-point scale; additional credit courses do not count. */
export const calculateGpa = (subjects) => {
  const counted = subjects.filter(
    (subject) => subject.credits && GRADE_POINTS[subject.grade] !== undefined && !isAdditionalCredit(subject.category),
  );
  const credits = sum(counted.map((subject) => subject.credits));
  if (!credits) return null;
  const points = sum(counted.map((subject) => subject.credits * GRADE_POINTS[subject.grade]));
  return Math.round((points / credits + Number.EPSILON) * 100) / 100;
};

const findProblems = (card) => {
  const problems = [];

  for (const subject of card.subjects) {
    if (subject.grade && GRADE_POINTS[subject.grade] === undefined) {
      problems.push({ subject: subject.name, message: `The grade "${subject.grade}" is not known.` });
    }
    if (subject.totalMarks === null) continue;
    const parts = sum(subject.components.flatMap((c) => [c.ciaMarks, c.attendanceMarks, c.eseMarks]));
    if (Math.abs(parts - subject.totalMarks) > 0.01) {
      problems.push({
        subject: subject.name,
        message: `CIA, attendance and ESE add up to ${parts}, but the total is ${subject.totalMarks}.`,
      });
    }
  }

  const total = sum(card.subjects.map((subject) => subject.totalMarks));
  if (card.totalMarks !== null && Math.abs(total - card.totalMarks) > 0.01) {
    problems.push({
      subject: null,
      message: `The subjects add up to ${total}, but the card says ${card.totalMarks}. Copy the whole page again.`,
    });
  }

  const gpa = calculateGpa(card.subjects);
  if (gpa !== null && card.gpa !== null && Math.abs(gpa - card.gpa) > 0.011) {
    problems.push({ subject: null, message: `The grades give a GPA of ${gpa}, but the card says ${card.gpa}.` });
  }

  return problems;
};

/**
 * Returns the card, or { error } with a message for the student.
 * card.problems lists anything that does not add up, to be shown for checking.
 */
export const parseMarksCard = (text) => {
  const lines = String(text ?? "")
    .split(/\r?\n/)
    .map((line) => line.split("\t").map(tidy));
  const flat = tidy(text);

  const cards = (flat.match(/STATEMENT OF MARKS/gi) || []).length;
  if (cards === 0) {
    return { error: "This is not a marks card page. Open the marks card in Knowledge Pro, press Ctrl+A and Ctrl+C, then paste here." };
  }
  if (cards > 1) {
    return { error: "More than one marks card was pasted. Please paste one card at a time." };
  }

  const semester = flat.match(/\bSemester\s+(VIII|VII|VI|IV|V|III|II|I|[1-8])\b(?!\s*Result)/i)?.[1]?.toUpperCase();
  const month = flat.match(new RegExp(`Examination\\s+(${MONTHS.join("|")})\\s+(\\d{4})`, "i"));

  const card = {
    semester: ROMAN[semester] ?? (Number(semester) || null),
    examMonth: month ? `${month[2]}-${String(MONTHS.indexOf(month[1].toUpperCase()) + 1).padStart(2, "0")}` : null,
    examType: /Semester Result\s*:/i.test(flat) ? "SUPPLEMENTARY" : "REGULAR",
    registerNumber: flat.match(/Registration Number\s+(\w+)/i)?.[1] ?? null,
    subjects: [],
    maximumMarks: null,
    totalMarks: null,
    creditsAwarded: toMark(flat.match(/Total Credits Awarded\s*:\s*([\d.]+)/i)?.[1]),
    gpa: toMark(flat.match(/Grade Points? Average\s*:\s*([\d.]+)/i)?.[1]),
  };

  let category = null;
  let inTable = false;

  for (const cells of lines) {
    const filled = cells.filter(Boolean);
    if (!filled.length) continue;

    if (/^Total Marks/i.test(filled[0])) {
      const numbers = filled.slice(1).map(toMark).filter((value) => value !== null);
      [card.maximumMarks = null, card.totalMarks = null] = numbers;
      break;
    }

    // The last heading row; subjects follow it.
    if (filled.filter((cell) => /^MARKS AWARDED$/i.test(cell)).length >= 3) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;

    const start = cells.findIndex(Boolean);
    const row = cells.slice(start);

    // SI NO, subject, type, 8 component marks, 3 totals, credits, grade, status
    if (/^\d+$/.test(row[0]) && row.length >= 16 && row.slice(3, 15).every(isMarkCell)) {
      card.subjects.push({
        name: row[1],
        category,
        components: /^(theory|practical)$/i.test(row[2]) ? [readComponent(row[2], row.slice(3, 11))] : [],
        maximumMarks: toMark(row[11]),
        minimumMarks: toMark(row[12]),
        totalMarks: toMark(row[13]),
        credits: toMark(row[14]),
        grade: row[15] && row[15] !== "-" ? row[15].toUpperCase() : null,
        remark: row[16] || null,
      });
    } else if (/^(theory|practical)$/i.test(row[0]) && row.length >= 9 && card.subjects.length) {
      card.subjects.at(-1).components.push(readComponent(row[0], row.slice(1, 9)));
    } else if (filled.length === 1 && !/\d/.test(filled[0])) {
      category = filled[0];
    } else {
      return { error: `This row could not be read: "${filled.join(" ").slice(0, 80)}". Please copy the whole page again.` };
    }
  }

  if (!card.subjects.length || !card.semester) {
    return { error: "The marks table was not found in the pasted page. Press Ctrl+A on the marks card page, then copy and paste again." };
  }

  return { card: { ...card, problems: findProblems(card) } };
};
