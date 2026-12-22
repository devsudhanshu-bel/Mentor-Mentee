/* Reads the text of a PDF or image NFA inside the browser. Nothing is sent to
   an outside service: the recognition files are served with this website.
   Returns paragraph blocks (see nfaContent.js).                            */

const MAX_PAGES = 10;
const OCR_WIDTH = 2000;

/* ---------------- Lines to paragraphs ----------------
   A line is { x0, x1, y0, y1, runs, columns } with y growing downwards;
   columns marks wide gaps, as in a table row. */

const lineText = (line) => line.runs.map((run) => run.text).join("");

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] || 0;

const STANDS_ALONE = /^\W*(ref\b|date\s*:|note\s*for\s*approval|submitted\s+for|annexure)/i;
const LIST_ITEM = /^(?:[\u2022\u25cf\u25aa*\u2013-]|\(?(?:\d{1,2}|[a-z])[.)])\s/i;

const linesToBlocks = (lines) => {
  if (!lines.length) return [];
  const left = Math.min(...lines.map((line) => line.x0));
  const right = [...lines.map((line) => line.x1)].sort((a, b) => a - b)[Math.floor(lines.length * 0.85)];
  const pitch = median(lines.slice(1).map((line, i) => line.y1 - lines[i].y1).filter((gap) => gap > 0));

  const blocks = [];
  let previous = null;
  for (const line of lines) {
    const text = lineText(line);
    const starts =
      !previous ||
      line.y1 - previous.y1 > pitch * 1.25 ||
      previous.x1 < right - (right - left) * 0.15 ||
      line.columns ||
      previous.columns ||
      LIST_ITEM.test(text) ||
      STANDS_ALONE.test(text) ||
      STANDS_ALONE.test(lineText(previous));
    if (starts) blocks.push({ type: "p", runs: [...line.runs] });
    else blocks.at(-1).runs.push({ text: " " }, ...line.runs);
    previous = line;
  }
  return blocks;
};

// Justified text has wide spaces too, but not this wide.
const hasWideGap = (parts, height) =>
  parts.some((part, i) => i > 0 && part.x0 - parts[i - 1].x1 > height * 1.6);

// Joins pieces that sit on the same printed line, left to right.
const piecesToLines = (pieces) => {
  const rows = [];
  for (const piece of [...pieces].sort((a, b) => a.y1 - b.y1)) {
    const middle = (piece.y0 + piece.y1) / 2;
    const row = rows.find((r) => middle > r.y0 && middle < r.y1);
    if (row) row.pieces.push(piece);
    else rows.push({ y0: piece.y0, y1: piece.y1, pieces: [piece] });
  }
  return rows
    .sort((a, b) => a.y1 - b.y1)
    .map((row) => {
      const sorted = row.pieces.sort((a, b) => a.x0 - b.x0);
      const runs = [];
      sorted.forEach((piece, i) => {
        const before = sorted[i - 1];
        const gap = before && piece.x0 - before.x1 > (piece.y1 - piece.y0) * 0.12;
        const text = (gap && !runs.at(-1).text.endsWith(" ") ? " " : "") + piece.text;
        if (runs.length && Boolean(runs.at(-1).b) === Boolean(piece.b)) runs.at(-1).text += text;
        else runs.push({ text, ...(piece.b && { b: true }) });
      });
      return { x0: sorted[0].x0, x1: Math.max(...sorted.map((p) => p.x1)), y0: row.y0, y1: row.y1, runs, columns: row.pieces.some((p) => p.columns) || hasWideGap(sorted, row.y1 - row.y0) };
    })
    .filter((line) => lineText(line).trim());
};

/* ---------------- Text recognition for scans and photos ---------------- */

const createReader = async () => {
  const [{ createWorker }, workerPath, corePath] = await Promise.all([
    import("tesseract.js"),
    import("tesseract.js/dist/worker.min.js?url").then((m) => m.default),
    import("tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url").then((m) => m.default),
  ]);
  // A failed start is only reported through errorHandler; without it the page would wait forever.
  const worker = await new Promise((resolve, reject) => {
    createWorker("eng", 1, {
      workerPath,
      corePath,
      langPath: `${import.meta.env.BASE_URL}ocr`,
      workerBlobURL: false,
      errorHandler: reject,
    }).then(resolve, reject);
  });
  await worker.setParameters({ tessedit_pageseg_mode: "3" });

  return {
    read: async (canvas) => {
      eraseRuledLines(canvas);
      const { data } = await worker.recognize(canvas, {}, { blocks: true, text: false });
      const found = (data.blocks || [])
        .flatMap((block) => block.paragraphs)
        .flatMap((paragraph) => paragraph.lines)
        .filter((line) => line.confidence > 45 && /[a-z0-9]{2}/i.test(line.text))
        .map((line) => ({
          ...line.bbox,
          text: line.text.replace(/\s+/g, " ").trim(),
          columns: hasWideGap(line.words.map((word) => word.bbox), line.bbox.y1 - line.bbox.y0),
        }));
      return linesToBlocks(piecesToLines(found));
    },
    close: () => worker.terminate(),
  };
};

// Boxes, table borders and underlines hide the words next to them from the
// reader, so long straight dark lines are painted white first.
const EDGE = 4;
const eraseRuledLines = (canvas) => {
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  const image = context.getImageData(0, 0, width, height);
  const pixels = new Uint32Array(image.data.buffer);
  const dark = new Uint8Array(pixels.length);
  for (let i = 0; i < pixels.length; i += 1) {
    const at = i * 4;
    dark[i] = image.data[at] + image.data[at + 1] + image.data[at + 2] < 420 ? 1 : 0;
  }
  const sweep = (lanes, length, step, laneStep, longest) => {
    for (let lane = 0; lane < lanes; lane += 1) {
      let run = 0;
      for (let k = 0; k <= length; k += 1) {
        const at = lane * laneStep + k * step;
        if (k < length && dark[at]) run += 1;
        else {
          // Also clears the soft grey edge a scanner leaves beside the line.
          for (let side = -EDGE; run >= longest && side <= EDGE; side += 1) {
            if (lane + side < 0 || lane + side >= lanes) continue;
            const start = at + side * laneStep;
            for (let n = 1; n <= run; n += 1) pixels[start - n * step] = 0xffffffff;
          }
          run = 0;
        }
      }
    }
  };
  // Letters are about 40 pixels tall at this size, so these lengths spare them.
  sweep(height, width, 1, width, 130);
  sweep(width, height, width, 1, 130);
  context.putImageData(image, 0, 0);
};

const newCanvas = (width, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, context };
};

export const readImage = async (file, onProgress) => {
  onProgress("Reading the image. This can take up to a minute.");
  const bitmap = await createImageBitmap(file);
  const scale = OCR_WIDTH / bitmap.width;
  const { canvas, context } = newCanvas(OCR_WIDTH, bitmap.height * scale);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const reader = await createReader();
  try {
    return await reader.read(canvas);
  } finally {
    reader.close();
  }
};

/* ---------------- PDF ---------------- */

const multiply = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

// A scanned page is one picture covering the page. Scanners often hide their
// own poorly read text behind it, so such pages are read again from the picture.
const isScan = (operators, OPS, viewport) => {
  let matrix = [1, 0, 0, 1, 0, 0];
  const stack = [];
  return operators.fnArray.some((operation, i) => {
    const args = operators.argsArray[i];
    if (operation === OPS.save) stack.push(matrix);
    else if (operation === OPS.restore) matrix = stack.pop() || matrix;
    else if (operation === OPS.transform) matrix = multiply(matrix, args);
    else if (operation === OPS.paintFormXObjectBegin) {
      stack.push(matrix);
      if (args?.[0]) matrix = multiply(matrix, args[0]);
    } else if (operation === OPS.paintFormXObjectEnd) matrix = stack.pop() || matrix;
    else if (operation === OPS.paintImageXObject) {
      const area = Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2]);
      return area > viewport.width * viewport.height * 0.6;
    }
    return false;
  });
};

const pageLines = async (pdfjs, page, viewport) => {
  const { items } = await page.getTextContent();
  const isBold = (name) => {
    try {
      return /bold|black|heavy/i.test(page.commonObjs.get(name)?.name || "");
    } catch {
      return false;
    }
  };
  const pieces = items
    .filter((item) => item.str?.trim())
    .map((item) => {
      const [, , c, d, x, y] = pdfjs.Util.transform(viewport.transform, item.transform);
      const size = Math.hypot(c, d);
      return { x0: x, x1: x + item.width, y0: y - size * 0.8, y1: y + size * 0.2, text: item.str, b: isBold(item.fontName) };
    });
  return piecesToLines(pieces);
};

export const readPdf = async (file, onProgress) => {
  // The legacy build also runs in slightly older browsers.
  const [pdfjs, { default: PdfWorker }] = await Promise.all([
    import("pdfjs-dist/legacy/build/pdf.min.mjs"),
    import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?worker"),
  ]);
  const port = new PdfWorker();
  const pdfWorker = pdfjs.PDFWorker.create({ port });
  const task = pdfjs.getDocument({ data: await file.arrayBuffer(), worker: pdfWorker });
  let reader;
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) {
      throw Object.assign(new Error("Too many pages"), {
        userMessage: `This PDF has ${pdf.numPages} pages. The limit is ${MAX_PAGES}.`,
      });
    }

    const blocks = [];
    let scanned = false;
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      const viewport = page.getViewport({ scale: 1 });
      const operators = await page.getOperatorList();
      const lines = isScan(operators, pdfjs.OPS, viewport) ? [] : await pageLines(pdfjs, page, viewport);

      if (lines.length) {
        blocks.push(...linesToBlocks(lines));
        continue;
      }
      scanned = true;
      onProgress(`Reading scanned page ${number} of ${pdf.numPages}. This can take up to a minute.`);
      const large = page.getViewport({ scale: OCR_WIDTH / viewport.width });
      const { canvas } = newCanvas(large.width, large.height);
      // "print" keeps going when the teacher switches to another tab.
      await page.render({ canvas, viewport: large, intent: "print" }).promise;
      reader ||= await createReader();
      blocks.push(...(await reader.read(canvas)));
    }
    return { blocks, scanned };
  } finally {
    reader?.close();
    await task.destroy();
    port.terminate();
  }
};
