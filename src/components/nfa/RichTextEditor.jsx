import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { Bold, Italic, Redo2, Table, Underline, Undo2 } from "lucide-react";

import { blocksToHtml, domToBlocks, htmlToBlocks } from "../../utils/nfaContent";

const NEW_TABLE = blocksToHtml([{ type: "table", rows: Array(3).fill([[], [], []]) }]);

const tool =
  "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-medium text-slate-600 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

// Keeps the text selection while a toolbar button is pressed.
const keep = (event) => event.preventDefault();

const Tool = ({ name, onClick, disabled, children }) => (
  <button type="button" disabled={disabled} title={name} aria-label={name} onMouseDown={keep} onClick={onClick} className={tool}>
    {children}
  </button>
);

// The browser's own undo does not know about table changes, so the editor
// keeps its own steps. The cursor is stored as a path of child positions.
const MAX_STEPS = 100;
const TYPING_PAUSE = 600;

const readCursor = (root) => {
  const { anchorNode, anchorOffset } = window.getSelection() || {};
  if (!anchorNode || !root.contains(anchorNode)) return null;
  const path = [];
  for (let node = anchorNode; node !== root; node = node.parentNode) {
    path.unshift([...node.parentNode.childNodes].indexOf(node));
  }
  return { path, offset: anchorOffset };
};

const placeCursor = (root, cursor) => {
  let node = root;
  for (const index of cursor?.path || []) node = node?.childNodes[index];
  const selection = window.getSelection();
  if (cursor && node) {
    const length = node.nodeType === 3 ? node.length : node.childNodes.length;
    selection.collapse(node, Math.min(cursor.offset, length));
  } else {
    selection.selectAllChildren(root);
    selection.collapseToEnd();
  }
};

/** Small editor: bold, italic, underline and tables, which is all the NFA PDF prints. */
export default function RichTextEditor({ ref, initial, label, minHeight = 220, onChange }) {
  const area = useRef(null);
  const [startHtml] = useState(() => blocksToHtml(initial) || "<p><br></p>");
  const history = useRef({ steps: [{ html: startHtml, cursor: null }], at: 0, typedAt: 0 });
  const [can, setCan] = useState({ undo: false, redo: false });

  // Filled once; React never re-renders the editable content.
  useLayoutEffect(() => {
    area.current.innerHTML = startHtml;
    document.execCommand("defaultParagraphSeparator", false, "p");
  }, [startHtml]);

  useImperativeHandle(ref, () => ({ getBlocks: () => domToBlocks(area.current) }));

  const showSteps = () => {
    const { steps, at } = history.current;
    setCan({ undo: at > 0, redo: at < steps.length - 1 });
    onChange?.();
  };

  // Typing without a pause counts as one step; every other change is its own.
  const record = (typing = false) => {
    const past = history.current;
    const step = { html: area.current.innerHTML, cursor: readCursor(area.current) };
    if (step.html === past.steps[past.at].html) return;
    const now = Date.now();
    const joins = typing && now - past.typedAt < TYPING_PAUSE;
    past.steps = past.steps.slice(0, joins ? past.at : past.at + 1).concat(step).slice(-MAX_STEPS);
    past.at = past.steps.length - 1;
    past.typedAt = typing ? now : 0;
    showSteps();
  };

  const move = (by) => {
    const past = history.current;
    const step = past.steps[past.at + by];
    if (!step) return;
    past.at += by;
    past.typedAt = 0;
    area.current.innerHTML = step.html;
    area.current.focus();
    placeCursor(area.current, step.cursor);
    showSteps();
  };

  const onKeyDown = (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    event.preventDefault();
    move(key === "y" || event.shiftKey ? 1 : -1);
  };

  // Commands also fire onInput; the flag keeps each one a step of its own.
  const commanding = useRef(false);
  const run = (command, value) => {
    area.current.focus();
    commanding.current = true;
    document.execCommand(command, false, value);
    commanding.current = false;
    record();
  };

  const currentCell = () => {
    const node = window.getSelection()?.anchorNode;
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    const cell = element?.closest("td,th");
    return cell && area.current.contains(cell) ? cell : null;
  };

  const editTable = (change) => {
    const cell = currentCell();
    if (!cell) return;
    change(cell, cell.closest("tr"), cell.closest("table"));
    record();
  };

  const addRow = () =>
    editTable((cell, row) => {
      const copy = row.cloneNode(true);
      [...copy.cells].forEach((c) => { c.innerHTML = "<br>"; });
      row.after(copy);
    });
  const addColumn = () =>
    editTable((cell, row, table) => {
      const index = cell.cellIndex;
      [...table.rows].forEach((r) => {
        const added = document.createElement("td");
        added.innerHTML = "<br>";
        (r.cells[index] || r.lastElementChild).after(added);
      });
    });
  const removeRow = () =>
    editTable((cell, row, table) => (table.rows.length > 1 ? row.remove() : table.remove()));
  const removeColumn = () =>
    editTable((cell, row, table) => {
      const index = cell.cellIndex;
      if (row.cells.length === 1) return table.remove();
      [...table.rows].forEach((r) => r.cells.length > 1 && r.cells[index]?.remove());
    });

  // Pasted content is reduced to the same simple blocks.
  const paste = (event) => {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    const blocks = html
      ? htmlToBlocks(html)
      : text.split(/\r?\n/).filter((line) => line.trim()).map((line) => ({ type: "p", runs: [{ text: line }] }));
    if (blocks.length === 1 && blocks[0].type === "p") {
      const inline = blocksToHtml(blocks).replace(/^<p[^>]*>|<\/p>$/g, "");
      run("insertHTML", inline);
    } else if (currentCell()) {
      run("insertText", text);
    } else {
      run("insertHTML", blocksToHtml(blocks));
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">
      <div className="flex flex-wrap gap-1 border-b border-slate-200 bg-slate-50 p-1.5">
        <Tool name="Undo (Ctrl+Z)" disabled={!can.undo} onClick={() => move(-1)}><Undo2 size={15} /></Tool>
        <Tool name="Redo (Ctrl+Y)" disabled={!can.redo} onClick={() => move(1)}><Redo2 size={15} /></Tool>
        <Tool name="Bold" onClick={() => run("bold")}><Bold size={15} /></Tool>
        <Tool name="Italic" onClick={() => run("italic")}><Italic size={15} /></Tool>
        <Tool name="Underline" onClick={() => run("underline")}><Underline size={15} /></Tool>
        <Tool name="Insert table" onClick={() => !currentCell() && run("insertHTML", NEW_TABLE)}><Table size={15} /> Table</Tool>
        <Tool name="Add row" onClick={addRow}>+ Row</Tool>
        <Tool name="Add column" onClick={addColumn}>+ Column</Tool>
        <Tool name="Delete row" onClick={removeRow}>− Row</Tool>
        <Tool name="Delete column" onClick={removeColumn}>− Column</Tool>
      </div>
      <div
        ref={area}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        onInput={() => !commanding.current && record(true)}
        onKeyDown={onKeyDown}
        onPaste={paste}
        onDrop={keep}
        style={{ minHeight, fontFamily: '"Times New Roman", Times, serif' }}
        className="max-h-[60vh] overflow-auto p-4 text-[16px] leading-7 text-slate-900 outline-none [&_p]:mb-3 [&_table]:mb-3 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-400 [&_td]:px-2 [&_td]:py-1"
      />
    </div>
  );
}
