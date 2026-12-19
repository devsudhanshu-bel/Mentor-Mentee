/**
 * Pure parsers for tables captured from ESPro (attendance) and
 * Knowledge Pro (CIA marks + final ESE marks card).
 *
 * Input "snapshot" shape (built inside the browser by portalSync.service.js):
 *   { url, title, text, tables: [{ context, rows: string[][] }] }
 *
 * Nothing here touches the network or the database, so the rules can be
 * unit-tested with fixtures (tests/portalSync.parsers.test.js).
 */

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };

export const toNumber = (value) => {
  if (value === undefined || value === null) return null;
  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  if (!cleaned || cleaned === "-" || cleaned === ".") return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
};

const normaliseName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const normaliseCode = (value) =>
  String(value || "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .trim();

/* ==========================================================
   SEMESTER DETECTION
   Looks at the text just before a table first, then the page.
   Returns the LAST mention, since headings usually sit right
   above the table they describe.
========================================================== */

export const detectSemester = (...texts) => {
  const patterns = [
    /\bsem(?:ester)?\s*[:\-–]?\s*([1-8])\b/gi,
    /\bsem(?:ester)?\s*[:\-–]?\s*(VIII|VII|VI|IV|V|III|II|I)\b/gi,
    /\b([1-8])(?:st|nd|rd|th)\s+sem(?:ester)?\b/gi,
  ];

  for (const text of texts) {
    if (!text) continue;
    let found = null;
    let foundAt = -1;

    for (const pattern of patterns) {
      for (const match of String(text).matchAll(pattern)) {
        const raw = match[1].toUpperCase();
        const number = ROMAN[raw] ?? Number(raw);
        if (number >= 1 && number <= 8 && match.index > foundAt) {
          found = number;
          foundAt = match.index;
        }
      }
    }

    if (found !== null) return found;
  }

  return null;
};

/* ==========================================================
   HEADER HELPERS
========================================================== */

const findIndex = (headers, patterns, exclude = []) =>
  headers.findIndex(
    (header) =>
      patterns.some((re) => re.test(header)) &&
      !exclude.some((re) => re.test(header)),
  );

const findHeaderRow = (rows, predicate) => {
  for (let i = 0; i < Math.min(4, rows.length); i += 1) {
    const lowered = rows[i].map((cell) => String(cell || "").toLowerCase());
    if (predicate(lowered)) return { index: i, headers: lowered };
  }
  return null;
};

const SUBJECT_HEADER = /subject|course|paper|title/;
const isTotalRow = (name) => /^(grand\s*)?total$|^sgpa|^cgpa|^result/i.test(name);

const CIA1 = /cia\s*[-_ ]?\s*(?:1|i)(?![i\d])/;
const CIA2 = /\bmse\b|mid\s*-?\s*sem|cia\s*[-_ ]?\s*(?:2|ii)(?![i\d])/;
const CIA3 = /cia\s*[-_ ]?\s*(?:3|iii)(?![i\d])/;
const GRADE = /^grade$|grade\s*(?:awarded|obtained|secured)|^grade\b(?!.*point)/;
const ESE = /\bese\b|end\s*-?\s*sem|semester\s*exam|external/;

/* ==========================================================
   ATTENDANCE (ESPro)
========================================================== */

/* ==========================================================
   ESPro "Course Overview" LIST view: one row per course,
     Course | Attended / Scheduled | Absent (hrs) | Co-curricular | Percentage | Action
     "ABILITY ENHANCEMENT COURSE-V OEC571 Practical With Co-curricular" | "27 / 27" | ...
   The course cell holds the name, the course code and tags.
========================================================== */

const COMBINED_HEADER = /(attended|present)\s*\/\s*(scheduled|held|conducted|total)/;
const COURSE_CODE = /\b([A-Z]{2,}[A-Z0-9]*[0-9][A-Z0-9]*)\b/; // e.g. OEC571, CSE531, CSEAM631P, CSE5A2
const COURSE_TAGS = /\b(Practical|Theory|Lab|Tutorial|With Co-?curricular)\b/gi;

export const splitCourseCell = (cell) => {
  const text = String(cell || "").replace(/\s+/g, " ").trim();
  const code = text.match(COURSE_CODE);
  if (code) {
    return {
      subjectName: text.slice(0, code.index).trim(),
      courseCode: normaliseCode(code[1]),
    };
  }
  return { subjectName: text.replace(COURSE_TAGS, "").replace(/\s+/g, " ").trim(), courseCode: "" };
};

// ESPro's list view shows sub-rows under a course (a breakdown marked "↳",
// or category lines such as "Extracurricular N/A"). Only the main course rows
// count: they are the ones with a course code. Rows starting with an arrow are
// always dropped. If no row has a code at all, keep every non-arrow row.
const SUB_ROW = /^\s*[↳└⤷→↪>-]/;
export const keepMainCourses = (rows) => {
  const named = rows.filter((row) => row.subjectName && !SUB_ROW.test(row.subjectName));
  return named.some((row) => row.courseCode) ? named.filter((row) => row.courseCode) : named;
};

const parseCombinedAttendanceTable = (table) => {
  const header = findHeaderRow(
    table.rows,
    (row) => row.some((c) => /course|subject|paper/.test(c)) && row.some((c) => COMBINED_HEADER.test(c)),
  );
  if (!header) return [];

  const { headers } = header;
  const nameIdx = findIndex(headers, [/course/, /subject/, /paper/], [/code/, /type/]);
  const pairIdx = findIndex(headers, [COMBINED_HEADER]);
  if (nameIdx === -1 || pairIdx === -1) return [];

  const subjects = [];
  for (const row of table.rows.slice(header.index + 1)) {
    const { subjectName, courseCode } = splitCourseCell(row[nameIdx]);
    if (!subjectName || isTotalRow(subjectName)) continue;
    const pair = String(row[pairIdx] || "").match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
    if (!pair) continue;
    const attended = Math.round(Number(pair[1]));
    const held = Math.round(Number(pair[2]));
    if (!Number.isFinite(attended) || !Number.isFinite(held)) continue;
    subjects.push({ subjectName, courseCode, classesHeld: Math.max(0, held), classesAttended: Math.max(0, attended) });
  }
  return keepMainCourses(subjects);
};

export const parseAttendanceTable = (table) => {
  const combined = parseCombinedAttendanceTable(table);
  if (combined.length) return combined;

  const header = findHeaderRow(
    table.rows,
    (row) =>
      row.some((c) => SUBJECT_HEADER.test(c)) &&
      row.some((c) => /held|conducted|total\s*class|delivered/.test(c)) &&
      row.some((c) => /attended|present/.test(c)),
  );
  if (!header) return [];

  const { headers } = header;
  const codeIdx = findIndex(headers, [/code/, /course\s*id/]);
  const nameIdx = findIndex(
    headers,
    [/subject\s*name/, /course\s*name/, /paper\s*name/, /subject/, /course/, /paper/, /title/],
    [/code/, /type/],
  );
  const heldIdx = findIndex(headers, [/held/, /conducted/, /total\s*class/, /delivered/]);
  const attIdx = findIndex(headers, [/attended/, /present/], [/%|percent/]);
  if (nameIdx === -1 || heldIdx === -1 || attIdx === -1) return [];

  const subjects = [];
  for (const row of table.rows.slice(header.index + 1)) {
    const subjectName = String(row[nameIdx] || "").trim();
    if (!subjectName || isTotalRow(subjectName)) continue;

    const held = toNumber(row[heldIdx]);
    const attended = toNumber(row[attIdx]);
    if (held === null || attended === null) continue;

    subjects.push({
      subjectName,
      courseCode: codeIdx !== -1 ? normaliseCode(row[codeIdx]) : "",
      classesHeld: Math.max(0, Math.round(held)),
      classesAttended: Math.max(0, Math.round(attended)),
    });
  }
  return subjects;
};

/* ==========================================================
   MARKS (Knowledge Pro)
   A table is a FINAL MARKS CARD when it has a grade or ESE
   column. It is a CIA table when it has CIA columns and no
   grade/ESE column.
========================================================== */

export const classifyMarksTable = (table) => {
  const header = findHeaderRow(
    table.rows,
    (row) =>
      row.some((c) => SUBJECT_HEADER.test(c)) &&
      row.some((c) => /cia|mse|ese|mark|grade|credit|total/.test(c)),
  );
  if (!header) return null;

  const hasGrade = findIndex(header.headers, [GRADE], [/point/]) !== -1;
  const hasEse = findIndex(header.headers, [ESE]) !== -1;
  const hasCia = [CIA1, CIA2, CIA3].some((re) => findIndex(header.headers, [re]) !== -1);

  if (hasGrade || hasEse) return { kind: "marksCard", header };
  if (hasCia) return { kind: "cia", header };
  return null;
};

const readCommon = (headers) => ({
  codeIdx: findIndex(headers, [/code/, /course\s*id/]),
  nameIdx: findIndex(
    headers,
    [/course\s*name/, /subject\s*name/, /paper\s*name/, /subject/, /course/, /paper/, /title/],
    [/code/, /type/, /credit/],
  ),
});

export const parseMarksCardRows = (table, header) => {
  const { headers } = header;
  const { codeIdx, nameIdx } = readCommon(headers);
  if (nameIdx === -1) return [];

  const creditsIdx = findIndex(headers, [/credit/]);
  const eseIdx = findIndex(headers, [ESE], [/max/]);
  const maxIdx = findIndex(headers, [/max/]);
  const totalIdx = findIndex(headers, [/total/, /obtained/, /secured/], [/max/, /credit/]);
  const gradeIdx = findIndex(headers, [GRADE], [/point/]);
  const gpIdx = findIndex(headers, [/grade\s*point/, /^gp$/, /^points?$/]);

  const rows = [];
  for (const row of table.rows.slice(header.index + 1)) {
    const courseName = String(row[nameIdx] || "").trim();
    if (!courseName || isTotalRow(courseName)) continue;

    rows.push({
      courseCode: codeIdx !== -1 ? normaliseCode(row[codeIdx]) : "",
      courseName,
      credits: creditsIdx !== -1 ? toNumber(row[creditsIdx]) : null,
      ese: eseIdx !== -1 ? toNumber(row[eseIdx]) : null,
      maximumMarks: maxIdx !== -1 ? toNumber(row[maxIdx]) : null,
      totalMarksObtained: totalIdx !== -1 ? toNumber(row[totalIdx]) : null,
      grade:
        gradeIdx !== -1 && String(row[gradeIdx] || "").trim()
          ? String(row[gradeIdx]).trim().toUpperCase()
          : null,
      gradePoint: gpIdx !== -1 ? toNumber(row[gpIdx]) : null,
    });
  }
  return rows;
};

export const parseCiaRows = (table, header) => {
  const { headers } = header;
  const { codeIdx, nameIdx } = readCommon(headers);
  if (nameIdx === -1) return [];

  const cia1Idx = findIndex(headers, [CIA1], [/max/]);
  const cia2Idx = findIndex(headers, [CIA2], [/max/]);
  const cia3Idx = findIndex(headers, [CIA3], [/max/]);

  const rows = [];
  for (const row of table.rows.slice(header.index + 1)) {
    const courseName = String(row[nameIdx] || "").trim();
    if (!courseName || isTotalRow(courseName)) continue;

    rows.push({
      courseCode: codeIdx !== -1 ? normaliseCode(row[codeIdx]) : "",
      courseName,
      cia1: cia1Idx !== -1 ? toNumber(row[cia1Idx]) : null,
      mse: cia2Idx !== -1 ? toNumber(row[cia2Idx]) : null,
      cia3: cia3Idx !== -1 ? toNumber(row[cia3Idx]) : null,
    });
  }
  return rows;
};

/* ==========================================================
   SNAPSHOT -> GROUPS
   A "group" is the rows found for one semester (or one
   unknown-semester table). Later captures of the same group
   replace earlier ones.
========================================================== */

const dedupe = (rows, nameKey) => {
  const seen = new Set();
  return rows.filter((row) => {
    const key = row.courseCode || `name:${normaliseName(row[nameKey])}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/* ==========================================================
   ESPro "Course-wise Attendance" cards (no <table>). Visible text:
     SEMESTER - III [Semester Completed] ... Course-wise Attendance
     DISCRETE MATHEMATICS Total 47 Present 47 Absent 0 Percent 100%
     Theory 47.00 of 47.00 (100%) 100%
     DATA STRUCTURES Total 78 Present 76 Absent 2 Percent 97.44% ...
========================================================== */

const COURSE_CARD = /Total\s+(\d+(?:\.\d+)?)\s+Present\s+(\d+(?:\.\d+)?)\s+Absent\s+(\d+(?:\.\d+)?)\s+Percent\s+[\d.]+\s*%/gi;
// "Theory 47.00 of 47.00 (100%) 100%" lines that follow a card.
const CARD_BREAKDOWN = /^\s*(?:[A-Za-z][A-Za-z -]*?\s+[\d.]+\s+of\s+[\d.]+\s*\([\d.]+\s*%\)\s*[\d.]+\s*%\s*)+/;

export const parseEsproCourseCards = (text) => {
  const source = String(text || "");
  const marker = source.search(/Course-?\s*wise Attendance/i);
  if (marker === -1) return null;

  const header = source.slice(0, marker);
  // "SEMESTER - III [Semester Completed]" / "[On Roll]"
  const semMatch = [...header.matchAll(/SEMESTER\s*[-–:]?\s*(VIII|VII|VI|IV|V|III|II|I|[1-8])\b\s*(\[[^\]]*\])?/gi)].pop();
  const detectedSemester = semMatch ? ROMAN[semMatch[1].toUpperCase()] ?? Number(semMatch[1]) : null;
  const status = semMatch?.[2] ? semMatch[2].replace(/[[\]]/g, "").trim() : null;

  const body = source.slice(marker).replace(/^Course-?\s*wise Attendance/i, "");
  const rows = [];
  let previousEnd = 0;
  for (const match of body.matchAll(COURSE_CARD)) {
    const subjectName = body
      .slice(previousEnd, match.index)
      .replace(CARD_BREAKDOWN, "")
      .trim();
    previousEnd = match.index + match[0].length;
    if (!subjectName || subjectName.length > 160) continue;

    const held = Math.round(Number(match[1]));
    const attended = Math.round(Number(match[2]));
    if (!Number.isFinite(held) || !Number.isFinite(attended)) continue;
    if (SUB_ROW.test(subjectName)) continue; // sub-row under a course, not a course
    rows.push({ subjectName, courseCode: "", classesHeld: held, classesAttended: attended });
  }

  return rows.length ? { detectedSemester, status, rows } : null;
};

export const extractAttendanceGroups = (snapshot) => {
  const groups = [];
  for (const table of snapshot.tables || []) {
    const rows = parseAttendanceTable(table);
    if (!rows.length) continue;
    groups.push({
      detectedSemester: detectSemester(table.context, snapshot.title, snapshot.text),
      rows: dedupe(rows, "subjectName"),
    });
  }

  // ESPro shows attendance as course cards rather than a table.
  if (!groups.length) {
    const cards = parseEsproCourseCards(snapshot.text);
    if (cards) groups.push({ detectedSemester: cards.detectedSemester, rows: dedupe(cards.rows, "subjectName") });
  }
  // ...or as the Course Overview LIST view drawn without a real <table>.
  if (!groups.length) {
    const list = parseEsproCourseList(snapshot.text);
    if (list) groups.push({ detectedSemester: list.detectedSemester, rows: dedupe(list.rows, "subjectName") });
  }
  return groups;
};

/* Text form of the Course Overview list view:
   "Course Attended / Scheduled Absent (hrs) Co-curricular Percentage Action
    ABILITY ENHANCEMENT COURSE-V OEC571 Practical With Co-curricular 27 / 27 0 1 100% VIEW DETAILS ..." */
// One row = "attended / scheduled  absent  co-curricular  percentage  [VIEW DETAILS]".
// Sub-rows ("↳ Theory 28 / 30 2 - 93.33%") have no button and use "-"; courses with
// nothing scheduled show "-" as the percentage. Every row is matched on its own so a
// sub-row never merges into the next course's name.
const LIST_ROW = /(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s+(?:[\d.]+|-)\s+(?:[\d.]+|-)\s+(?:[\d.]+\s*%|-)(?:\s*VIEW\s+DETAILS)?/gi;

export const parseEsproCourseList = (text) => {
  const source = String(text || "");
  const headerMatch = source.match(/Course\s+Attended\s*\/\s*Scheduled.*?Action/i);
  if (!headerMatch) return null;

  const header = source.slice(0, headerMatch.index);
  const semMatch = [...header.matchAll(/SEMESTER\s*[-–:]?\s*(VIII|VII|VI|IV|V|III|II|I|[1-8])\b/gi)].pop();
  const detectedSemester = semMatch ? ROMAN[semMatch[1].toUpperCase()] ?? Number(semMatch[1]) : null;

  const body = source.slice(headerMatch.index + headerMatch[0].length);
  const rows = [];
  let previousEnd = 0;
  for (const match of body.matchAll(LIST_ROW)) {
    const { subjectName, courseCode } = splitCourseCell(body.slice(previousEnd, match.index));
    previousEnd = match.index + match[0].length;
    if (!subjectName || subjectName.length > 160) continue;
    rows.push({
      subjectName,
      courseCode,
      classesHeld: Math.round(Number(match[2])),
      classesAttended: Math.round(Number(match[1])),
    });
  }
  const mainRows = keepMainCourses(rows);
  return mainRows.length ? { detectedSemester, rows: mainRows } : null;
};

export const extractMarksGroups = (snapshot) => {
  const marksCards = [];
  const cia = [];

  for (const table of snapshot.tables || []) {
    const classified = classifyMarksTable(table);
    if (!classified) continue;

    const detectedSemester = detectSemester(table.context, snapshot.title, snapshot.text);

    if (classified.kind === "marksCard") {
      const rows = parseMarksCardRows(table, classified.header);
      if (rows.length) marksCards.push({ detectedSemester, rows: dedupe(rows, "courseName") });
    } else {
      const rows = parseCiaRows(table, classified.header);
      if (rows.length) cia.push({ detectedSemester, rows: dedupe(rows, "courseName") });
    }
  }

  return { marksCards, cia };
};

/* ==========================================================
   MERGE: subjects come ONLY from the final marks card.
   CIA marks are attached to a marks-card subject when the
   course code (or, failing that, the name) matches. CIA rows
   for subjects not on the marks card are ignored.
========================================================== */

export const findCiaMatch = (subject, ciaRows) => {
  const code = normaliseCode(subject.courseCode);
  if (code) {
    const byCode = ciaRows.find((row) => normaliseCode(row.courseCode) === code);
    if (byCode) return byCode;
  }
  const name = normaliseName(subject.courseName);
  return ciaRows.find((row) => normaliseName(row.courseName) === name) || null;
};

const fallbackCode = (name, index) => {
  const slug = String(name || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 20);
  return slug ? `KP-${slug}` : `KP-SUBJECT-${index + 1}`;
};

export const buildAcademicSubjects = (marksCardRows, ciaRows = []) =>
  marksCardRows.map((subject, index) => {
    const ciaRow = findCiaMatch(subject, ciaRows);
    const credits = Math.round(Number(subject.credits ?? 0));

    return {
      courseCode: subject.courseCode || fallbackCode(subject.courseName, index),
      courseName: subject.courseName,
      credits: Number.isFinite(credits) ? Math.min(60, Math.max(0, credits)) : 0,
      cia1: ciaRow?.cia1 ?? null,
      mse: ciaRow?.mse ?? null,
      cia3: ciaRow?.cia3 ?? null,
      ese: subject.ese,
      maximumMarks: subject.maximumMarks,
      totalMarksObtained: subject.totalMarksObtained,
      grade: subject.grade,
      gradePoint: subject.gradePoint,
      ciaMatched: Boolean(ciaRow),
    };
  });

/* ==========================================================
   IDENTITY: the student's register number must appear on a
   captured portal page, so one student cannot sync another
   student's records.
========================================================== */

export const textContainsRegisterNumber = (text, registerNumber) => {
  const needle = String(registerNumber || "").replace(/\s+/g, "").toUpperCase();
  if (!needle) return false;
  return String(text || "").replace(/\s+/g, "").toUpperCase().includes(needle);
};
