// Reads screenshots of the older course-wise attendance page, which cannot be
// copied. Each subject is a card: name on the left, then Total, Present,
// Absent and Percent. Everything runs in the browser; no image is uploaded.

const LABELS = ["Total", "Present", "Absent", "Percent"];
const INK = 150; // after greying, text is darker than this
const TEXT_HEIGHT = 30; // labels are enlarged to this height for reading
const MAX_BYTES = 10 * 1024 * 1024;

const nameKey = (name) => String(name).toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * Checks one row. The percentage proves the two numbers: a misread digit no
 * longer gives the printed percentage, so those rows are left for the student.
 */
export const checkRow = ([total, present, , percent] = []) => {
  const number = (text) => (/^\d{1,3}$/.test(text ?? "") ? Number(text) : null);
  // The % sign is sometimes read as another digit, so keep two decimals only.
  const shown = String(percent ?? "").match(/^\d{1,3}(\.\d{1,2})?/)?.[0];
  const percentage = shown === undefined ? null : Number(shown);
  const fits = (held, attended) => held > 0 && attended <= held && Math.abs((attended / held) * 100 - percentage) < 0.011;

  let held = number(total);
  let attended = number(present);
  if (percentage === null) return null;
  // One number was not read, but the other two may leave only one answer.
  const only = (test) => {
    const options = Array.from({ length: 300 }, (_, i) => i + 1).filter(test);
    return options.length === 1 ? options[0] : null;
  };
  if (held === null && attended > 0) held = only((value) => fits(value, attended));
  else if (attended === null && held !== null) attended = only((value) => fits(held, value));
  return held !== null && attended !== null && fits(held, attended) ? { held, attended } : null;
};

/**
 * Combines several attempts at one row. Numbers that were read and fit the
 * percentage win; otherwise one may be worked out from the other two. If the
 * attempts allow two different answers, the row is left for the student.
 */
export const resolveRow = (attempts) => {
  const seen = (index) => [...new Set(attempts.map((values) => values[index]).filter(Boolean))];
  const answers = (totals, presents) => {
    const found = new Map();
    for (const total of totals) for (const present of presents) for (const percent of seen(3)) {
      const row = checkRow([total, present, "", percent]);
      if (row) found.set(`${row.held}/${row.attended}`, row);
    }
    return [...found.values()];
  };
  const read = answers(seen(0), seen(1));
  if (read.length) return read.length === 1 ? read[0] : null;
  const worked = [...answers(seen(0), [""]), ...answers([""], seen(1))];
  return new Set(worked.map((row) => `${row.held}/${row.attended}`)).size === 1 ? worked[0] : null;
};

/** Subject names are in capitals, where the reader sees "III" as "lll" or "|||". */
export const tidyName = (text) => {
  const name = text.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9)|]+$/g, "");
  const letters = name.replace(/[^A-Za-z]/g, "");
  const capitals = letters.replace(/[^A-Z]/g, "").length;
  return capitals > letters.length * 0.7 ? name.replace(/[l|]/g, "I").toUpperCase() : name;
};

/** Splits a row of numbers at its wide gaps. columns[x] is true where there is ink. */
export const splitColumns = (columns, minimumGap) => {
  const parts = [];
  let start = null;
  let end = 0;
  for (let x = 0; x <= columns.length + minimumGap; x += 1) {
    if (columns[x]) {
      if (start === null) start = x;
      end = x + 1;
    } else if (start !== null && x - end >= minimumGap) {
      parts.push([start, end]);
      start = null;
    }
  }
  return parts;
};

/** Adds newly read subjects to the ones already there; overlaps are joined by name. */
export const mergeSubjects = (current, incoming) => {
  const merged = current.map((subject) => ({ ...subject }));
  const problems = [];
  for (const subject of incoming) {
    const same = merged.find((item) => nameKey(item.name) === nameKey(subject.name));
    if (!same) merged.push({ ...subject });
    else if (same.held === null) Object.assign(same, { held: subject.held, attended: subject.attended });
    else if (subject.held !== null && (same.held !== subject.held || same.attended !== subject.attended)) {
      problems.push(`${same.name}: two screenshots show different hours. Please check it.`);
    }
  }
  return { subjects: merged, problems };
};

/* ---------------- Image ---------------- */

const newCanvas = (width, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return { canvas, context: canvas.getContext("2d", { willReadFrequently: true }) };
};

// Dark text on white, whatever the page's colours: the brightest channel keeps
// green, orange and red digits clear on the dark page, the darkest on a light one.
const toGrey = async (file) => {
  const bitmap = await createImageBitmap(file);
  const { canvas, context } = newCanvas(bitmap.width, bitmap.height);
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;

  let light = 0;
  for (let i = 0; i < data.length; i += 4000) light += data[i] + data[i + 1] + data[i + 2] > 384 ? 1 : -1;
  for (let i = 0; i < data.length; i += 4) {
    const value = light > 0 ? Math.min(data[i], data[i + 1], data[i + 2]) : 255 - Math.max(data[i], data[i + 1], data[i + 2]);
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return { canvas, context };
};

const crop = (source, x, y, width, height, scale) => {
  const margin = 25;
  const { canvas, context } = newCanvas(width * scale + margin * 2, height * scale + margin * 2);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(source, x, y, width, height, margin, margin, width * scale, height * scale);
  // The page behind the text becomes plain white.
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.max(0, Math.min(255, ((image.data[i] - 60) / 130) * 255));
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
  }
  context.putImageData(image, 0, 0);
  return canvas;
};

/* ---------------- Text recognition ---------------- */

const createReader = async () => {
  const [{ createWorker }, workerPath, corePath] = await Promise.all([
    import("tesseract.js"),
    import("tesseract.js/dist/worker.min.js?url").then((module) => module.default),
    import("tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url").then((module) => module.default),
  ]);
  // A failed start is only reported through errorHandler; without it the page would wait forever.
  return new Promise((resolve, reject) => {
    createWorker("eng", 1, {
      workerPath,
      corePath,
      langPath: `${import.meta.env.BASE_URL}ocr`,
      workerBlobURL: false,
      errorHandler: reject,
    }).then(resolve, reject);
  });
};

const readText = async (worker, canvas, allowed = "", mode = "7") => {
  await worker.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: allowed });
  // A data URL, because browsers delay canvas.toBlob() in a background tab.
  const { data } = await worker.recognize(canvas.toDataURL());
  return data.text.replace(/\s+/g, " ").trim();
};

/** Finds the Total / Present / Absent / Percent headings of every card. */
const findCards = async (worker, { canvas }) => {
  const left = canvas.width * 0.55; // headings are on the right side
  const scale = 2;
  const { canvas: part, context } = newCanvas((canvas.width - left) * scale, canvas.height * scale);
  context.imageSmoothingQuality = "high";
  context.drawImage(canvas, left, 0, canvas.width - left, canvas.height, 0, 0, part.width, part.height);

  await worker.setParameters({ tessedit_pageseg_mode: "11", tessedit_char_whitelist: "" });
  const { data } = await worker.recognize(part.toDataURL(), {}, { blocks: true, text: false });
  const words = (data.blocks || [])
    .flatMap((block) => block.paragraphs)
    .flatMap((paragraph) => paragraph.lines)
    .flatMap((line) => line.words)
    .filter((word) => LABELS.includes(word.text.trim()))
    .map((word) => ({
      label: word.text.trim(),
      x: word.bbox.x0 / scale + left,
      y: word.bbox.y0 / scale,
      height: (word.bbox.y1 - word.bbox.y0) / scale,
    }));

  const heights = words.map((word) => word.height).sort((a, b) => a - b);
  const unit = heights[Math.floor(heights.length / 2)] || 0;
  const cards = [];
  for (const word of words.sort((a, b) => a.y - b.y)) {
    const card = cards.find((item) => Math.abs(item.y - word.y) < unit * 1.5);
    if (card) card[word.label] = word.x;
    else cards.push({ y: word.y, [word.label]: word.x });
  }
  return { unit, cards: cards.filter((card) => card.Total !== undefined || card.Present !== undefined) };
};

const readCard = async (worker, { canvas, context }, card, unit) => {
  const start = Math.max(0, card.Total !== undefined ? card.Total - unit * 1.4 : card.Present - unit * 6.3);
  const scale = TEXT_HEIGHT / unit;

  // The numbers sit just below the headings.
  const top = Math.round(card.y + unit * 1.4);
  // Wide enough for the whole percentage; the arrow after it is a fifth part, which is dropped.
  const width = Math.round(Math.min(unit * 32, canvas.width - start));
  const height = Math.round(Math.min(unit * 3, canvas.height - top));
  if (height < unit * 2.4) return null; // the card is cut off at the bottom

  const { data } = context.getImageData(start, top, width, height);
  const columns = Array.from({ length: width }, (_, x) => {
    for (let y = 0; y < unit * 2; y += 1) if (data[(y * width + x) * 4] < INK) return true;
    return false;
  });

  const parts = splitColumns(columns, Math.round(unit * 1.3)).slice(0, 4);
  const readValues = async (size, mode) => {
    const values = ["", "", "", ""]; // Absent is not needed: the percentage checks the other two
    for (const [index, [from, to]] of parts.entries()) {
      if (index === 2) continue;
      const image = crop(canvas, start + from - unit * 0.5, top, to - from + unit, height, size);
      values[index] = await readText(worker, image, index < 3 ? "0123456789" : "0123456789.%", mode);
    }
    return values;
  };
  const attempts = [await readValues(scale, "7")];
  // Some digits are only read at another size, or as a single word.
  for (const [size, mode] of [[1.4, "8"], [0.8, "7"], [1.2, "13"]]) {
    if (attempts.some((values) => values[0] && values[1] && checkRow(values))) break;
    attempts.push(await readValues(scale * size, mode));
  }

  const nameTop = Math.max(0, card.y - unit * 0.2);
  const name = tidyName(await readText(worker, crop(canvas, 0, nameTop, start - unit * 2, unit * 3.6, scale)));
  return /[A-Za-z]{3}/.test(name) ? { name, courseCode: "", parts: [], held: null, attended: null, ...resolveRow(attempts) } : null;
};

/**
 * Returns { subjects, problems }. A subject whose numbers did not pass the
 * check has held and attended set to null, to be typed by the student.
 */
export const readAttendanceScreenshots = async (files, onProgress = () => {}) => {
  const images = files.filter((file) => file.type.startsWith("image/"));
  if (!images.length) throw new Error("Please choose screenshots (PNG or JPG images).");
  if (images.some((file) => file.size > MAX_BYTES)) throw new Error("Each screenshot must be smaller than 10 MB.");

  onProgress("Getting ready to read...");
  let worker;
  try {
    worker = await createReader();
  } catch {
    throw new Error("The screenshot reader could not start. Please type your attendance instead.");
  }

  try {
    let subjects = [];
    const problems = [];
    for (const [index, file] of images.entries()) {
      onProgress(`Reading screenshot ${index + 1} of ${images.length}...`);
      const image = await toGrey(file).catch(() => null);
      const { unit, cards } = image ? await findCards(worker, image) : { cards: [] };
      const read = [];
      for (const card of cards) {
        const subject = await readCard(worker, image, card, unit);
        if (subject) read.push(subject);
      }
      if (!read.length) {
        problems.push(`No subjects were found in screenshot ${index + 1}. Please take it at full size, with the subject names and Total, Present, Absent and Percent showing.`);
        continue;
      }
      const merged = mergeSubjects(subjects, read);
      subjects = merged.subjects;
      problems.push(...merged.problems);
    }
    return { subjects, problems };
  } finally {
    worker.terminate();
  }
};
