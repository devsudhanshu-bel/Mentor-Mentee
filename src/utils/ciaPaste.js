// Turns a copied Knowledge Pro "CIA-MID Sem Result" page into the CIA 1 / 2 / 3
// split-up of each subject. CIA 2 is the mid-semester exam.
//
// Accepts one line per table row (cells split by tabs) and the plain copied
// text, where every mark sits on its own line.

const tidy = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

const MARK = /^(\S+)\s*\/\s*(\d+(?:\.\d+)?|null)$/i;

// "13/20" -> 13 out of 20. Older semesters show "12/null": the maximum is not known.
const readMark = (cell) => {
  const match = tidy(cell).match(MARK);
  if (!match) return null;
  const marks = /^\d+(?:\.\d+)?$/.test(match[1]) ? Number(match[1]) : null;
  const maximum = /null/i.test(match[2]) ? null : Number(match[2]);
  return { marks, maximum, shown: tidy(cell) };
};

export const parseCiaPage = (text) => {
  const flat = tidy(text);

  // Column order comes from the headings, e.g. "202610-CIA1-UG-PG-BLR".
  const columns = [...flat.matchAll(/\b\d{6}-CIA\s*([123])\b/gi)].map((match) => Number(match[1]));
  if (!columns.length) {
    return { error: "This is not the CIA page. Open CIA-Mid Sem Result in Knowledge Pro, press Ctrl+A and Ctrl+C, then paste here." };
  }
  if (new Set(columns).size !== columns.length) {
    return { error: "The CIA columns appear more than once. Please paste one semester at a time." };
  }

  const subjects = [];
  let current = null;
  let started = false;

  for (const line of String(text).split(/\r?\n/)) {
    const cells = line.split("\t").map(tidy);
    const filled = cells.filter(Boolean);

    if (!started) {
      if (/Theory Marks/i.test(line)) started = true;
      continue;
    }
    if (!filled.length || /(Theory|Practical) Marks|\d{6}-CIA/i.test(line)) continue;
    if (/^Copyright/i.test(filled[0])) break;

    const start = cells.findIndex(Boolean);
    if (/^\d+$/.test(cells[start])) {
      current = { name: cells[start + 1] || "", pairs: [] };
      subjects.push(current);
      const marks = cells.slice(start + 2);
      if (marks.some(Boolean)) {
        for (let i = 0; i < columns.length; i += 1) current.pairs.push([marks[i * 2], marks[i * 2 + 1]]);
      }
    } else if (current && !current.name) {
      current.name = filled[0];
    } else if (current && filled.every((cell) => MARK.test(cell))) {
      current.pairs.push([cells[0], cells[1]]);
    }
  }

  if (!subjects.length) {
    return { error: "No subjects were found on the CIA page. Press Ctrl+A on that page, then copy and paste again." };
  }

  // CIAs are published in order, so when every subject has the same number of
  // marks, the empty columns are the later ones. Otherwise a missing mark could
  // shift the others into the wrong CIA.
  const published = Math.max(...subjects.map((subject) => subject.pairs.length));
  const unclear = published > columns.length
    ? subjects[0]
    : subjects.find((subject) => !subject.name || ![0, published].includes(subject.pairs.length));
  if (unclear) {
    return { error: `The CIA marks for ${unclear.name || "one subject"} could not be matched to CIA ${columns.join(", ")}. Please type them in.` };
  }

  if (!published) return { error: "No CIA marks are published on this page yet." };

  const problems = [];
  const result = subjects.map(({ name, pairs }) => {
    const split = { theory: {}, practical: {} };
    pairs.forEach(([theory, practical], index) => {
      const key = `cia${columns[index]}`;
      split.theory[key] = readMark(theory);
      split.practical[key] = readMark(practical);
      for (const mark of [split.theory[key], split.practical[key]]) {
        if (!mark) continue;
        if (mark.marks === null || (mark.maximum !== null && mark.marks > mark.maximum)) {
          problems.push({ subject: name, message: `Please check CIA ${columns[index]}: "${mark.shown}".` });
        }
      }
    });
    return { name, ...split };
  });

  return { subjects: result, problems };
};
