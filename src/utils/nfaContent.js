/* NFA text is stored as plain blocks, never as HTML:
     { type: "p", align?, runs: [{ text, b?, i?, u? }] }
     { type: "table", rows: [[runs]] }                                  */

const BLOCK_TAGS = new Set([
  "P", "DIV", "LI", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6",
  "BLOCKQUOTE", "SECTION", "ARTICLE", "HEADER", "FOOTER",
]);
const SKIP_TAGS = new Set(["STYLE", "SCRIPT", "META", "LINK", "TITLE", "HEAD", "IMG"]);

const styleOf = (node, parent) => {
  const { tagName: tag, style } = node;
  const weight = style?.fontWeight;
  const decoration = style?.textDecorationLine || style?.textDecoration || "";
  return {
    b: weight
      ? weight === "bold" || Number(weight) >= 600
      : parent.b || /^(B|STRONG|TH|H[1-6])$/.test(tag),
    i: style?.fontStyle ? style.fontStyle === "italic" : parent.i || /^(I|EM)$/.test(tag),
    u: parent.u || tag === "U" || decoration.includes("underline"),
  };
};

const makeRun = (text, { b, i, u }) => ({
  text,
  ...(b && { b }),
  ...(i && { i }),
  ...(u && { u }),
});

const trimRuns = (runs) => {
  const result = runs.map((run) => ({ ...run }));
  while (result.length && !(result[0].text = result[0].text.trimStart())) result.shift();
  while (result.length && !(result.at(-1).text = result.at(-1).text.trimEnd())) result.pop();
  return result;
};

export const domToBlocks = (root) => {
  const blocks = [];
  let runs = [];
  let align;

  const flush = () => {
    const trimmed = trimRuns(runs);
    if (trimmed.length) blocks.push({ type: "p", ...(align && { align }), runs: trimmed });
    runs = [];
  };

  const readTable = (table) => {
    const rows = [...table.rows]
      .map((row) =>
        [...row.cells].flatMap((cell) => {
          const cellRuns = domToBlocks(cell).flatMap((block, index) => [
            ...(index ? [{ text: "\n" }] : []),
            ...(block.type === "p"
              ? block.runs
              : [{ text: block.rows.map((r) => r.map(runsText).join(" ")).join("\n") }]),
          ]);
          const bold = cell.tagName === "TH" ? cellRuns.map((r) => ({ ...r, b: true })) : cellRuns;
          // Keep later columns lined up when Word merged cells across.
          return [bold, ...Array(Math.max(0, cell.colSpan - 1)).fill([])];
        })
      )
      .filter((row) => row.length);
    if (rows.length) blocks.push({ type: "table", rows });
  };

  const walk = (node, style) => {
    if (node.nodeType === 3) {
      const text = node.data.replace(/[\s\u00a0]+/g, " ");
      if (text) runs.push(makeRun(text, style));
      return;
    }
    if (node.nodeType !== 1 || SKIP_TAGS.has(node.tagName)) return;
    if (node.tagName === "BR") {
      runs.push({ text: "\n" });
      return;
    }
    if (node.tagName === "TABLE") {
      flush();
      readTable(node);
      return;
    }

    const isBlock = BLOCK_TAGS.has(node.tagName);
    const outerAlign = align;
    if (isBlock) {
      flush();
      const own = node.style?.textAlign || node.getAttribute("align");
      if (["left", "center", "justify"].includes(own)) align = own;
      if (node.tagName === "LI") {
        const list = node.parentElement;
        const number = [...(list?.children || [])].indexOf(node) + 1;
        runs.push({ text: list?.tagName === "OL" ? `${number}. ` : "\u2022 " });
      }
    }
    const nextStyle = styleOf(node, style);
    node.childNodes.forEach((child) => walk(child, nextStyle));
    if (isBlock) {
      flush();
      align = outerAlign;
    }
  };

  root.childNodes.forEach((child) => walk(child, {}));
  flush();
  return blocks;
};

const parseHtml = (html) => new DOMParser().parseFromString(html, "text/html").body;
export const htmlToBlocks = (html) => domToBlocks(parseHtml(html));

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const runsToHtml = (runs) =>
  runs
    .map(({ text, b, i, u }) => {
      let html = escapeHtml(text).replace(/\n/g, "<br>");
      if (u) html = `<u>${html}</u>`;
      if (i) html = `<i>${html}</i>`;
      if (b) html = `<b>${html}</b>`;
      return html;
    })
    .join("");

export const blocksToHtml = (blocks) =>
  blocks
    .map((block) =>
      block.type === "table"
        ? `<table><tbody>${block.rows
            .map((row) => `<tr>${row.map((c) => `<td>${runsToHtml(c) || "<br>"}</td>`).join("")}</tr>`)
            .join("")}</tbody></table><p><br></p>`
        : `<p${
            ["left", "center", "justify"].includes(block.align)
              ? ` style="text-align:${block.align}"`
              : ""
          }>${runsToHtml(block.runs)}</p>`
    )
    .join("");

const runsText = (runs) => runs.map((run) => run.text).join("");
const blockText = (block) =>
  block.type === "table"
    ? block.rows.map((row) => row.map(runsText).join(" ")).join("\n")
    : runsText(block.runs);

/* ==========================================================
   FILE IMPORT
   Reads an NFA typed in the usual NFA format into the form fields.
   The letterhead and signature lines are left out: the app adds them.
========================================================== */

const LETTERHEAD = /school of engineering|kengeri campus|bangalore|bengaluru|christ|deemed to be/i;
const REF = /\bref(?:erence)?\.?\s*(?:no\.?)?\s*[:.]\s*(.*?)\s*(?=\bdate\b|$)/i;
const DATE = /\bdate\s*[:.-]?\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4}|\d{2})\b/i;

// The budget and request lines are always bold, as on the paper form.
// The PDF does the same; this shows it in the editor after an upload.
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

export const parseNfaBlocks = (blocks) => {
  const texts = blocks.map((block) => blockText(block).replace(/\s+/g, " ").trim());
  const find = (pattern, from = 0) => {
    const index = texts.findIndex((text, i) => i >= from && pattern.test(text));
    return index;
  };
  const result = { title: "", refNo: "", nfaDate: "", warnings: [] };

  const heading = find(/^\W*note\s*for\s*approval\W*$/i);
  let start = heading + 1;
  if (heading > 0) {
    result.title =
      blocks
        .slice(0, heading)
        .flatMap((block) => blockText(block).split("\n"))
        .map((text) => text.replace(/\s+/g, " ").replace(/^[\s|_]+|[\s|_]+$/g, ""))
        .filter((text) => /[a-z]{3}/i.test(text) && !LETTERHEAD.test(text))
        .at(-1) || "";
  }

  // The Ref and Date lines sit directly under the heading.
  for (let i = start; i < Math.min(texts.length, start + 4); i += 1) {
    const ref = texts[i].match(/^ref/i) && texts[i].match(REF);
    const date = texts[i].match(/^(ref|date)/i) && texts[i].match(DATE);
    if (!ref && !date) continue;
    if (ref) result.refNo = ref[1].trim();
    if (date) {
      const [, d, m, y] = date;
      const iso = `${y.length === 2 ? `20${y}` : y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
      if (!Number.isNaN(Date.parse(iso))) result.nfaDate = iso;
    }
    start = i + 1;
  }

  const closing = find(/^\W*submitted\s+for\s+(your\s+)?(kind\s+)?approval/i, start);
  const annexure = find(/^annexure[\s\-:\u2013]*\w{0,4}\b/i, closing >= 0 ? closing : start);
  const annexureStart =
    annexure >= 0 && (closing >= 0 || texts[annexure].length < 60) ? annexure : blocks.length;

  result.body = blocks.slice(start, closing >= 0 ? closing : annexureStart).map(emphasise);
  result.annexure = blocks.slice(annexureStart);

  if (!result.title) result.warnings.push("the title");
  if (!result.refNo) result.warnings.push("the reference number");
  if (!result.nfaDate) result.warnings.push("the date");
  if (closing < 0) {
    result.warnings.push('the "Submitted for kind approval" line (remove any signature lines from the text)');
  }
  return result;
};

const readWord = async (file) => {
  const { default: mammoth } = await import("mammoth");
  const { value } = await mammoth.convertToHtml(
    { arrayBuffer: await file.arrayBuffer() },
    { styleMap: ["u => u"], ignoreEmptyParagraphs: true }
  );
  return htmlToBlocks(value);
};

/** Reads a Word, PDF or image NFA into the form fields. */
export const readNfaFile = async (file, onProgress) => {
  if (/\.docx$/i.test(file.name)) {
    return { ...parseNfaBlocks(await readWord(file)), scanned: false, plainTables: false };
  }
  const { readImage, readPdf } = await import("./nfaScan");
  const { blocks, scanned } = /\.pdf$/i.test(file.name)
    ? await readPdf(file, onProgress)
    : { blocks: await readImage(file, onProgress), scanned: true };
  if (!blocks.length) {
    throw Object.assign(new Error("No text"), {
      userMessage: "No readable text was found. Try a straighter, sharper scan or photo.",
    });
  }
  return { ...parseNfaBlocks(blocks), scanned, plainTables: true };
};
