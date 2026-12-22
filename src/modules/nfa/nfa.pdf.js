import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";

const LOGO = fileURLToPath(new URL("../../assets/christ-logo.png", import.meta.url));

const LEFT = 62;
const WIDTH = 595.28 - LEFT * 2;
const TOP = 56;
const BOTTOM = 841.89 - 50;
const SIZE = 11.5;

// The built-in Times font has no rupee sign or non-Latin letters.
const clean = (text) =>
  String(text ?? "")
    .replace(/₹\s*/g, "Rs. ")
    .replace(/[\u00a0\t\u2000-\u200a]/g, " ")
    .replace(/[\u200b-\u200d\ufeff\r]/g, "")
    .replace(/[\u2010\u2011\u2212]/g, "-");

const fontOf = ({ b, i }) =>
  b && i ? "Times-BoldItalic" : b ? "Times-Bold" : i ? "Times-Italic" : "Times-Roman";

const formatDate = (value) => {
  const [y, m, d] = new Date(value)
    .toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
    .split("-");
  return `${d}-${m}-${y}`;
};

// Split styled runs into lines of words that fit the width.
const layout = (doc, runs, width, size) => {
  const measure = (piece) => doc.font(fontOf(piece)).fontSize(size).widthOfString(piece.text);
  const space = doc.font("Times-Roman").fontSize(size).widthOfString(" ");
  const lines = [];
  let line = { words: [], width: 0, last: false };
  let word = { pieces: [], width: 0 };

  const endLine = (last) => {
    lines.push({ ...line, last });
    line = { words: [], width: 0, last: false };
  };
  const endWord = () => {
    if (!word.pieces.length) return;
    if (line.words.length && line.width + space * line.words.length + word.width > width) {
      endLine(false);
    }
    line.words.push(word);
    line.width += word.width;
    word = { pieces: [], width: 0 };
  };
  const add = (piece) => {
    const w = measure(piece);
    if (word.width + w <= width) {
      word.pieces.push({ ...piece, w });
      word.width += w;
      return;
    }
    // A single word wider than the line (e.g. a URL) is broken by character.
    for (const char of piece.text) {
      const charPiece = { ...piece, text: char };
      const cw = measure(charPiece);
      if (word.pieces.length && word.width + cw > width) endWord();
      word.pieces.push({ ...charPiece, w: cw });
      word.width += cw;
    }
  };

  for (const run of runs) {
    for (const token of clean(run.text).split(/(\n| +)/)) {
      if (!token) continue;
      if (token === "\n") {
        endWord();
        endLine(true);
      } else if (token.trim() === "") {
        endWord();
      } else {
        add({ ...run, text: token });
      }
    }
  }
  endWord();
  endLine(true);
  return { lines, space };
};

const drawLine = (doc, { line, space, x, y, width, size, align }) => {
  const count = line.words.length;
  if (!count) return;
  const natural = line.width + space * (count - 1);
  const gap =
    align === "justify" && !line.last && count > 1
      ? (width - line.width) / (count - 1)
      : space;
  let cursor = align === "center" ? x + (width - natural) / 2 : x;
  line.words.forEach((word, n) => {
    for (const piece of word.pieces) {
      doc
        .font(fontOf(piece))
        .fontSize(size)
        .text(piece.text, cursor, y, { lineBreak: false, underline: Boolean(piece.u) });
      cursor += piece.w;
    }
    // Carry the underline across the space between two underlined words.
    if (word.pieces.at(-1).u && line.words[n + 1]?.pieces[0].u) {
      const lineY = y + doc.currentLineHeight() - 1;
      doc.lineWidth(1).moveTo(cursor, lineY).lineTo(cursor + gap, lineY).stroke();
    }
    cursor += gap;
  });
};

// The budget and request lines are always bold, as on the paper form.
const emphasise = (block) => {
  if (block.type !== "p") return block;
  const text = block.runs.map((run) => run.text).join("").trim();
  const isRequest = /^this may (kindly )?be (kindly )?permitted/i.test(text);
  if (!isRequest && !/^total budget\b/i.test(text)) return block;
  return {
    ...block,
    runs: block.runs.map((run) => ({ ...run, b: true, ...(isRequest && { i: true }) })),
  };
};

/**
 * signers: [{ name, designation, signature?: Buffer }] in the order
 * teacher, HOD, Dean, Assistant Director, Director.
 */
export const buildNfaPdf = ({ title, refNo, nfaDate, body, annexure, signers }) =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
      info: { Title: `NFA - ${title}` },
    });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    let y = TOP;

    const newPage = () => {
      doc.addPage();
      y = TOP;
    };
    const ensure = (height) => {
      if (y + height > BOTTOM) newPage();
    };

    const paragraph = (runs, { align = "justify", size = SIZE, after = 9, leading = 1.55 } = {}) => {
      const { lines, space } = layout(doc, runs, WIDTH, size);
      for (const line of lines) {
        ensure(size * leading);
        drawLine(doc, { line, space, x: LEFT, y, width: WIDTH, size, align });
        y += size * leading;
      }
      y += after;
    };

    const table = (rows) => {
      const columns = Math.max(...rows.map((row) => row.length));
      const size = 10.5;
      const pad = 5;
      const weights = Array.from({ length: columns }, (_, c) =>
        Math.min(
          40,
          Math.max(6, ...rows.map((row) => (row[c] || []).reduce((n, run) => n + run.text.length, 0)))
        )
      );
      const total = weights.reduce((a, b) => a + b, 0);
      const widths = weights.map((weight) => (weight / total) * WIDTH);

      for (const row of rows) {
        const cells = widths.map((w, c) => layout(doc, row[c] || [], w - pad * 2, size));
        const height = Math.max(...cells.map((cell) => cell.lines.length)) * size * 1.25 + pad * 2;
        ensure(height);
        let x = LEFT;
        cells.forEach((cell, c) => {
          doc.lineWidth(0.6).rect(x, y, widths[c], height).stroke();
          cell.lines.forEach((line, n) =>
            drawLine(doc, {
              line,
              space: cell.space,
              x: x + pad,
              y: y + pad + n * size * 1.25,
              width: widths[c] - pad * 2,
              size,
              align: "left",
            })
          );
          x += widths[c];
        });
        y += height;
      }
      y += 12;
    };

    const blocks = (list) =>
      list.forEach((block) =>
        block.type === "table"
          ? table(block.rows)
          : paragraph(block.runs, { align: block.align || "justify" })
      );

    // ---------------- Letterhead ----------------
    doc.image(LOGO, 595.28 - 158, 14, { width: 140 });
    y = 62;
    for (const text of [
      "School of Engineering and Technology",
      "Kengeri Campus, Mysore Road",
      "Bangalore \u2013 560 074, India",
    ]) {
      paragraph([{ text }], { align: "center", size: 16, after: 0, leading: 1.18 });
    }

    // ---------------- Title box ----------------
    y += 6;
    const heading = layout(doc, [{ text: title, b: true, u: true }], WIDTH - 40, 12.5);
    const boxHeight = heading.lines.length * 16 + 24;
    doc.lineWidth(2.2).rect(LEFT - 4, y, WIDTH + 8, boxHeight).stroke();
    doc.lineWidth(0.7).rect(LEFT, y + 4, WIDTH, boxHeight - 8).stroke();
    heading.lines.forEach((line, n) =>
      drawLine(doc, {
        line,
        space: heading.space,
        x: LEFT + 20,
        y: y + 13 + n * 16,
        width: WIDTH - 40,
        size: 12.5,
        align: "center",
      })
    );
    y += boxHeight + 24;

    paragraph([{ text: "NOTE FOR APPROVAL", u: true }], { align: "center", size: 13, after: 4 });

    const dateText = `Date: ${formatDate(nfaDate)}`;
    doc.font("Times-Roman").fontSize(SIZE);
    doc.text(dateText, LEFT + WIDTH - doc.widthOfString(dateText), y, { lineBreak: false });
    if (refNo) doc.text(clean(`Ref: ${refNo}`), LEFT, y, { width: WIDTH - 120 });
    y = Math.max(y + 16, refNo ? doc.y : 0) + 14;

    // ---------------- Body ----------------
    blocks(body.map(emphasise));
    paragraph([{ text: "Submitted for kind approval." }], { after: 4 });

    // ---------------- Signatures ----------------
    // Same spots as the printed NFA: teacher left and HOD right, then three below.
    const column = WIDTH / 3;
    const textWidth = column - 4;
    const spots = [
      [signers[0], null, signers[1]],
      [signers[2], signers[3], signers[4]],
    ];
    const rowHeight = (row) => {
      doc.font("Times-Roman").fontSize(10.5);
      return (
        58 +
        Math.max(
          ...row.filter(Boolean).map(
            (s) =>
              doc.heightOfString(clean(s.name) || " ", { width: textWidth }) +
              doc.heightOfString(clean(s.designation) || " ", { width: textWidth })
          )
        ) +
        8
      );
    };
    const heights = spots.map(rowHeight);
    ensure(heights[0] + heights[1]);

    spots.forEach((row, r) => {
      row.forEach((signer, c) => {
        if (!signer) return;
        const x = LEFT + c * column + 2;
        if (signer.signature) {
          doc.image(signer.signature, x + 10, y + 6, {
            fit: [textWidth - 20, 46],
            align: "center",
            valign: "bottom",
          });
        }
        doc.font("Times-Roman").fontSize(10.5);
        doc.text(clean(signer.name) || " ", x, y + 56, { width: textWidth, align: "center" });
        doc.text(clean(signer.designation) || " ", x, doc.y, { width: textWidth, align: "center" });
      });
      y += heights[r];
    });

    // ---------------- Annexure ----------------
    if (annexure.length) {
      newPage();
      blocks(annexure);
    }

    doc.end();
  });

// Throws when the image cannot be placed in a PDF.
export const assertUsableSignature = async (buffer) => {
  const probe = new PDFDocument();
  const image = probe.openImage(buffer);
  if (image.width > 4000 || image.height > 4000) throw new Error("Image too large");
  await buildNfaPdf({
    title: "Test",
    nfaDate: new Date(),
    body: [],
    annexure: [],
    signers: Array(5).fill({ name: "", designation: "", signature: buffer }),
  });
};
