// Shared helpers for showing and editing the college marks card.
import { GRADE_POINTS } from "./marksCardPaste.js";

export const GRADES = Object.keys(GRADE_POINTS);

/** The college has no attendance records before this semester. */
export const FIRST_SEMESTER_WITH_ATTENDANCE = 3;

export const hasAttendance = (subjects) => subjects.some((subject) => Number(subject.classesHeld) > 0);

export const CIA_KEYS = ["cia1", "cia2", "cia3"];
export const CIA_LABELS = { cia1: "CIA 1", cia2: "CIA 2 (Mid Sem)", cia3: "CIA 3" };

/** The same subject written as "A & B" or "a and b" gives the same key. */
export const nameKey = (name) =>
  String(name ?? "").toUpperCase().replace(/&/g, " AND ").replace(/[^A-Z0-9]/g, "");

export const findSubject = (subjects, name) => subjects.find((subject) => nameKey(subject.courseName) === nameKey(name));

/** Subjects without a course code are saved with a made-up one, which is not shown. */
export const realCode = (code) => (/^(NOCODE|ATT)-/.test(code || "") ? "" : code || "");

export const courseCodeOf = (subject) => realCode(subject?.courseCode);

export const show = (value) => (value === null || value === undefined || value === "" ? "-" : value);

export const monthLabel = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }) : "";

const has = (value) => value !== null && value !== undefined && value !== "";

/** Theory first, then Practical. Marks typed in the old form have a single plain row. */
export const componentsOf = (subject) => {
  const saved = subject.components || [];
  if (saved.length) return [...saved].sort((a, b) => b.componentType.localeCompare(a.componentType));
  return [{
    componentType: "",
    eseMarks: subject.ese,
    cia1: subject.cia1, cia2: subject.mse, cia3: subject.cia3,
    ...(has(subject.cia1) ? { cia1Maximum: 20 } : {}),
    ...(has(subject.mse) ? { cia2Maximum: 50 } : {}),
    ...(has(subject.cia3) ? { cia3Maximum: 20 } : {}),
  }];
};

export const hasCiaSplit = (component) => CIA_KEYS.some((key) => has(component[key]));

/** True when only CIA marks exist so far: no results, so there is no marks card yet. */
export const onlyCia = (subjects) =>
  !subjects.some((subject) => subject.grade) && subjects.some((subject) => componentsOf(subject).some(hasCiaSplit));

export const ciaText = (component, key) =>
  !has(component?.[key]) ? "-" : has(component[`${key}Maximum`]) ? `${component[key]} / ${component[`${key}Maximum`]}` : String(component[key]);

/** Honours and minors courses: shown apart, not in the GPA. */
export const isAdditional = (subject) => /additional\s+credit/i.test(subject.courseCategory || "");

/** Sections in the order of the college card: Core Courses first. */
export const groupByCategory = (subjects) => {
  const groups = new Map();
  for (const subject of subjects) {
    const category = subject.courseCategory || "";
    if (!groups.has(category)) groups.set(category, []);
    groups.get(category).push(subject);
  }
  const rank = (category) => (/^core courses/i.test(category) ? 0 : /^core/i.test(category) ? 1 : isAdditional({ courseCategory: category }) ? 4 : category ? 2 : 3);
  return [...groups].sort(([a], [b]) => rank(a) - rank(b));
};

const CLASSES = [[75, "First Class with Distinction"], [60, "First Class"], [50, "Second Class"], [40, "Pass Class"]];

/** Totals and result line, worked out the way the marks card prints them. */
export const summarise = (all) => {
  const subjects = all.filter((subject) => !isAdditional(subject));
  const graded = subjects.filter((subject) => subject.grade);
  const sum = (key) => subjects.reduce((total, subject) => total + (Number(subject[key]) || 0), 0);
  const maximum = sum("maximumMarks");
  const total = sum("totalMarksObtained");
  const failed = graded.some((subject) => subject.grade === "F");
  const percentage = maximum ? (total / maximum) * 100 : null;
  return {
    maximum,
    total,
    failed,
    credits: graded.reduce((sum, subject) => sum + (subject.grade === "F" ? 0 : Number(subject.credits) || 0), 0),
    result: !graded.length || percentage === null ? "" : failed ? "Failed" : CLASSES.find(([from]) => percentage >= from)?.[1] || "Failed",
  };
};

const ONES = "Zero One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen".split(" ");
const TENS = "  Twenty Thirty Forty Fifty Sixty Seventy Eighty Ninety".split(" ");

export const inWords = (value) => {
  const number = Math.round(value);
  if (number < 20) return ONES[number];
  if (number < 100) return TENS[Math.floor(number / 10)] + (number % 10 ? ` ${ONES[number % 10]}` : "");
  if (number < 1000) return `${ONES[Math.floor(number / 100)]} Hundred${number % 100 ? ` and ${inWords(number % 100)}` : ""}`;
  return `${inWords(Math.floor(number / 1000))} Thousand${number % 1000 ? ` ${inWords(number % 1000)}` : ""}`;
};
