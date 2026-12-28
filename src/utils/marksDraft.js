// What the Add marks window edits. Every value is kept as text while editing.
// A section is one pasted page: { key, kind, rows, examMonth, registerNumber, notes }.
import { parseCiaPage } from "./ciaPaste.js";
import { parseHonoursPage } from "./honoursPaste.js";
import { CIA_KEYS, componentsOf, findSubject, hasAttendance, isAdditional, nameKey } from "./marksCard.js";
import { parseMarksCard } from "./marksCardPaste.js";

export const FIELDS = ["ciaMaximum", "ciaMinimum", "ciaMarks", "attendanceMaximum", "attendanceMarks", "eseMaximum", "eseMinimum", "eseMarks"];

const text = (value) => (value === null || value === undefined ? "" : String(value));
const number = (value) => (value === "" ? null : Number(value));

export const emptyRow = (type) => ({ type, ...Object.fromEntries(FIELDS.map((field) => [field, ""])) });

const toDraft = (subject, saved) => ({
  id: saved?.id ?? "",
  addNew: false,
  name: subject.name,
  category: subject.category ?? "",
  components: subject.components.map((row) => ({ type: row.type, ...Object.fromEntries(FIELDS.map((field) => [field, text(row[field])])) })),
  maximumMarks: text(subject.maximumMarks),
  minimumMarks: text(subject.minimumMarks),
  totalMarks: text(subject.totalMarks),
  credits: text(subject.credits),
  grade: subject.grade ?? "",
});

const fromSaved = (subject) =>
  toDraft({
    name: subject.courseName,
    category: subject.courseCategory,
    components: subject.components?.length ? componentsOf(subject).map((row) => ({ ...row, type: row.componentType })) : [emptyRow("THEORY")],
    maximumMarks: subject.maximumMarks, minimumMarks: subject.minimumMarks, totalMarks: subject.totalMarksObtained,
    credits: subject.credits, grade: subject.grade,
  }, subject);

const ciaDraft = (name, saved, read) => ({
  id: saved?.id ?? "",
  addNew: false,
  name,
  rows: ["theory", "practical"].map((type) => {
    const old = saved?.components?.find((row) => row.componentType === type.toUpperCase());
    return {
      type,
      ...Object.fromEntries(CIA_KEYS.flatMap((key) => {
        const mark = read?.[type]?.[key];
        return [
          [key, text(mark ? mark.marks : old?.[key])],
          [`${key}Maximum`, text(mark ? mark.maximum : old?.[`${key}Maximum`])],
        ];
      })),
    };
  }),
});

export const blankSubject = () => ({ ...toDraft({ name: "", components: [emptyRow("THEORY")] }), addNew: true, typed: true });

/** The current semester has no attendance yet, so its CIA page brings the subjects. */
const addsSubjects = (semester) => Boolean(semester.isCurrent) && !hasAttendance(semester.subjects);

export const blankCia = () => ({ ...ciaDraft(""), typed: true });

/* ---------------- Reading a pasted page ---------------- */

const WRONG_BOX = {
  CARD: "This is a supplementary card. Please paste it in a Supplementary box.",
  SUPPLEMENTARY: "This is the regular marks card. Please paste it in the Marks card box.",
};

/** Returns { section } or { error } for one box. */
export const readPage = (key, kind, page, semester) => {
  if (kind === "CIA") {
    if (/STATEMENT OF MARKS/i.test(page)) return { error: "This is a marks card. Please paste it in the Marks card or a Supplementary box." };
    const { subjects: read, problems, error } = parseCiaPage(page);
    if (error) return { error };
    return {
      section: {
        key, kind,
        rows: read.map((item) => ciaDraft(item.name, findSubject(semester.subjects, item.name), item)),
        notes: problems.map((item) => `${item.subject}: ${item.message}`),
        addsSubjects: addsSubjects(semester),
      },
    };
  }

  if (/\d{6}-CIA/i.test(page) && !/STATEMENT OF MARKS/i.test(page)) return { error: "This is the CIA page. Please paste it in the CIA box." };
  if (kind === "HONOURS") {
    const { subjects, registerNumber, problems, error } = parseHonoursPage(page);
    if (error) return { error };
    // The page lists every semester; only the open one is added here.
    const own = subjects.filter((subject) => subject.semester === semester.semesterNumber);
    if (!own.length) {
      const others = [...new Set(subjects.map((subject) => subject.semester))].sort().join(" and ");
      return { error: `This page has no subject for Semester ${semester.semesterNumber}. It has subjects for Semester ${others}, so paste it there.` };
    }
    return {
      section: {
        key, kind, registerNumber, notes: problems,
        rows: own.map((subject) => ({ ...toDraft(subject), addNew: true, semester: subject.semester })),
      },
    };
  }
  if (/Total Credits? Earned/i.test(page)) return { error: "This is the honours or minors page. Please paste it in its own box." };
  const { card, error } = parseMarksCard(page);
  if (error) return { error };
  if (card.semester !== semester.semesterNumber) {
    return { error: `This marks card is for Semester ${card.semester}, but you opened Semester ${semester.semesterNumber}.` };
  }
  if ((card.examType === "SUPPLEMENTARY") !== (kind === "SUPPLEMENTARY")) return { error: WRONG_BOX[kind] };

  const ownSubjects = !hasAttendance(semester.subjects);
  return {
    section: {
      key, kind,
      rows: card.subjects.map((subject) => {
        const saved = findSubject(semester.subjects, subject.name);
        return { ...toDraft(subject, saved), addNew: !saved && ownSubjects && kind === "CARD" };
      }),
      examMonth: kind === "SUPPLEMENTARY" ? card.examMonth ?? "" : "",
      registerNumber: card.registerNumber,
      gpa: card.gpa,
      notes: card.problems.filter((item) => !item.subject).map((item) => item.message),
    },
  };
};

/** The same section, to be typed instead of pasted. */
export const typedSection = (kind, semester) => {
  const { subjects } = semester;
  if (kind === "CIA") {
    return {
      key: "cia", kind, notes: [], addsSubjects: addsSubjects(semester),
      rows: subjects.length ? subjects.map((subject) => ciaDraft(subject.courseName, subject)) : [blankCia()],
    };
  }
  if (kind === "SUPPLEMENTARY") {
    return {
      key: "supplementary1", kind, notes: [], examMonth: "",
      rows: subjects.filter((subject) => subject.grade === "F").map((subject) => {
        const draft = fromSaved(subject);
        return { ...draft, totalMarks: "", grade: "", components: draft.components.map((row) => ({ ...row, eseMarks: "" })) };
      }),
    };
  }
  return { key: "card", kind, notes: [], rows: subjects.length ? subjects.map(fromSaved) : [blankSubject()] };
};

/* ---------------- Checking and saving ---------------- */

/** A supplementary or CIA row may belong to a subject on the marks card saved with it. */
const cardRow = (row, sections) =>
  sections.find((section) => section.kind === "CARD")?.rows.find((item) => nameKey(item.name) === nameKey(row.name));

export const isMatched = (row, section, sections) =>
  Boolean(row.id || row.addNew || section.addsSubjects || (section.kind !== "CARD" && cardRow(row, sections)));

export const subjectProblem = (subject) => {
  const total = number(subject.totalMarks);
  const parts = subject.components.flatMap((row) => [row.ciaMarks, row.attendanceMarks, row.eseMarks]).filter((value) => value !== "");
  if (total === null || !parts.length) return "";
  const sum = parts.reduce((all, value) => all + Number(value), 0);
  return Math.abs(sum - total) >= 1 ? `CIA, attendance and ESE add up to ${sum}, but the total is ${total}.` : "";
};

/** Returns a message when the pages do not fit together, otherwise "". */
export const checkSections = (sections, semester) => {
  const supplementary = sections.filter((section) => section.kind === "SUPPLEMENTARY");
  const hasCard = sections.some((section) => section.kind === "CARD");
  if (!sections.length) return "Paste at least one page first.";
  if (!hasCard && supplementary.length && !semester.subjects.some((subject) => subject.grade)) {
    return "Please paste the regular marks card too. The supplementary results are added to it.";
  }
  if (!hasCard && !semester.subjects.length && sections.some((section) => section.kind !== "HONOURS" && !section.addsSubjects)) return "Please paste the marks card too. It gives us the subjects.";
  const months = supplementary.map((section) => section.examMonth).filter(Boolean);
  if (new Set(months).size !== months.length) return "Both supplementary boxes have the same exam. Please paste each exam once.";

  const cia = sections.find((section) => section.kind === "CIA");
  const known = cia?.rows.filter((row) => isMatched(row, cia, sections)).length;
  if (cia && known * 2 < cia.rows.length) return `Most subjects on the CIA page are not in Semester ${semester.semesterNumber}. Is it from another semester?`;
  return "";
};

/** Subjects typed in the old form that are not on the new card, often the same subject under a shorter name. */
export const oldLeftovers = (section, semester) =>
  section.kind !== "CARD" ? [] : semester.subjects.filter(
    (subject) => subject.grade && !subject.attempts?.length && !isAdditional(subject) &&
      !section.rows.some((row) => row.id === subject.id || nameKey(row.name) === nameKey(subject.courseName)),
  );

/** What is sent to the server for one section. Throws a message for the student. */
export const toRequest = (section, sections) => {
  const unmatched = section.rows.find((row) => !isMatched(row, section, sections));
  if (unmatched) throw new Error(`Choose the matching subject for ${unmatched.name}.`);
  if (section.rows.some((row) => row.typed && !row.name.trim())) throw new Error("Enter the name of every subject.");
  const id = (row) => row.id || (section.kind !== "CARD" && cardRow(row, sections)?.id) || "";

  if (section.kind === "CIA") {
    const subjects = section.rows.filter((row) => !row.addNew).map((row) => ({
      id: id(row),
      name: row.name,
      ...Object.fromEntries(row.rows.map(({ type, ...marks }) => [
        type,
        Object.fromEntries(CIA_KEYS.filter((key) => marks[key] !== "").map((key) => [key, { marks: number(marks[key]), maximum: number(marks[`${key}Maximum`]) }])),
      ])),
    })).filter((row) => Object.keys(row.theory).length || Object.keys(row.practical).length);
    if (!subjects.length) throw new Error("Enter at least one CIA mark.");
    return { subjects };
  }

  if (section.kind === "SUPPLEMENTARY" && !section.examMonth) throw new Error("Choose the month and year of the supplementary exam.");
  // While typing, subjects without any result yet are left for later.
  const filled = section.rows.filter((row) => section.registerNumber || row.grade || row.totalMarks !== "");
  if (!filled.length) throw new Error("Enter the marks for at least one subject.");
  return {
    registerNumber: section.registerNumber ?? null,
    ...(section.kind === "SUPPLEMENTARY" ? { examMonth: section.examMonth } : {}),
    subjects: filled.map((row) => ({
      ...(row.semester ? { semester: row.semester } : { id: id(row), addNew: row.addNew }), name: row.name, category: row.category, grade: row.grade,
      components: row.components.map(({ type, ...marks }) => ({ type, ...Object.fromEntries(Object.entries(marks).map(([key, value]) => [key, number(value)])) })),
      maximumMarks: number(row.maximumMarks), minimumMarks: number(row.minimumMarks), totalMarks: number(row.totalMarks), credits: number(row.credits) ?? 0,
    })),
  };
};
