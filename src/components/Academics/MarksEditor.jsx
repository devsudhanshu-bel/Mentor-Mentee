import { useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";

import { saveCiaMarks, saveHonours, saveMarksCard, saveSupplementary } from "../../api/academic.api";
import { CIA_KEYS, monthLabel } from "../../utils/marksCard";
import { checkSections, oldLeftovers, readPage, toRequest, typedSection } from "../../utils/marksDraft";
import { notifyInfo, notifySuccess } from "../../utils/notify";
import MarksReview from "./MarksReview";

// In the order they are saved: supplementary results are added to the marks card.
const BOXES = [
  { key: "card", kind: "CARD", title: "Marks card", where: "Knowledge Pro: My Marks Card, exam type Regular" },
  { key: "supplementary1", kind: "SUPPLEMENTARY", title: "Supplementary 1", optional: true, where: "Knowledge Pro: Marks Card, exam type Supplementary. Only if you had a supplementary exam." },
  { key: "supplementary2", kind: "SUPPLEMENTARY", title: "Supplementary 2", optional: true, where: "Only if you wrote a second supplementary exam for this semester." },
  { key: "cia", kind: "CIA", title: "CIA 1, 2 and 3", where: "Knowledge Pro: CIA-Mid Sem Result, for this semester" },
  { key: "honours", kind: "HONOURS", title: "Honours or minors", optional: true, where: "Knowledge Pro: your honours or minors marks. The page lists all semesters; only this semester's subjects are added." },
];
// While a semester is running, only its CIA marks exist.
const CURRENT_BOXES = [
  { ...BOXES.find((box) => box.key === "cia"), title: "CIA marks", where: "Knowledge Pro: CIA-Mid Sem Result, for your current semester. Paste it again each time a new CIA is published." },
];
const SAVE = { CARD: saveMarksCard, SUPPLEMENTARY: saveSupplementary, CIA: saveCiaMarks, HONOURS: (_, body) => saveHonours(body) };
const titleOf = (key) => BOXES.find((box) => box.key === key).title;

/** Shows what was read from a box, before the marks are checked in full. */
const summary = (section) => {
  const count = `${section.rows.length} ${section.rows.length === 1 ? "subject" : "subjects"}`;
  if (section.kind === "CIA") {
    const published = CIA_KEYS.filter((key) => section.rows.some((row) => row.rows.some((part) => part[key] !== "")));
    return `${count}, CIA ${published.map((key) => key.slice(3)).join(", ")}`;
  }
  if (section.kind === "HONOURS") return `${count} for Semester ${section.rows[0].semester}`;
  const month = section.examMonth ? `, ${monthLabel(`${section.examMonth}-01`)}` : "";
  return `${count}${month}${section.gpa === null || section.gpa === undefined ? "" : `, GPA on the card ${section.gpa}`}`;
};

const PasteBox = ({ box, section, error, onPaste, onRemove }) => (
  <div className={`rounded-xl border p-4 ${section ? "border-emerald-300 bg-emerald-50/50" : error ? "border-red-300 bg-red-50/40" : "border-slate-200 bg-white"}`}>
    <label htmlFor={`paste-${box.key}`} className="text-sm font-semibold text-slate-800">
      {box.title} {box.optional && <span className="font-normal text-slate-500">(optional)</span>}
    </label>
    <p className="mt-0.5 text-xs text-slate-500">{box.where}</p>
    {section ? (
      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm font-medium text-emerald-700">
        <CheckCircle2 size={16} aria-hidden="true" /> {summary(section)}
        <button type="button" onClick={onRemove} className="ml-auto rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-white">Remove</button>
      </p>
    ) : (
      <textarea
        id={`paste-${box.key}`}
        rows={2}
        value=""
        onChange={() => {}}
        onPaste={(event) => {
          event.preventDefault();
          onPaste(event.clipboardData.getData("text/plain"));
        }}
        placeholder="Paste the copied page here (Ctrl+V)"
        className="mt-2 w-full rounded-lg border-2 border-dashed border-blue-300 bg-blue-50/40 p-3 text-xs outline-none focus:border-blue-600"
      />
    )}
    {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
  </div>
);

/** Add or correct marks: paste each Knowledge Pro page in its own box, or type them. */
const MarksEditor = ({ semester, onClose, onSaved }) => {
  const [pages, setPages] = useState({}); // box key -> section
  const [boxErrors, setBoxErrors] = useState({});
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const { subjects } = semester;
  const boxes = semester.isCurrent ? CURRENT_BOXES : BOXES;
  const sections = boxes.map((box) => pages[box.key]).filter(Boolean);
  const canType = [
    ...(semester.isCurrent ? [] : [["CARD", "Marks card"]]),
    ...(subjects.length || semester.isCurrent ? [["CIA", "CIA 1, 2 and 3"]] : []),
    ...(subjects.some((subject) => subject.grade === "F") ? [["SUPPLEMENTARY", "Supplementary result"]] : []),
  ];

  const setPage = (key, section) => setPages((current) => ({ ...current, [key]: section }));

  const paste = (box, page) => {
    const { section, error: problem } = readPage(box.key, box.kind, page, semester);
    setBoxErrors((current) => ({ ...current, [box.key]: problem }));
    if (section) setPage(box.key, section);
    setError("");
  };

  const review = () => {
    const problem = checkSections(sections, semester);
    setError(problem);
    setReviewing(!problem);
  };

  const save = async () => {
    let step = "";
    const saved = [];
    try {
      setError("");
      const requests = sections.map((section) => {
        step = titleOf(section.key);
        const old = oldLeftovers(section, semester).map((subject) => subject.id);
        return [section, { ...toRequest(section, sections), ...(old.length ? { removeSubjects: old } : {}) }];
      });
      setSaving(true);
      for (const [section, body] of requests) {
        step = titleOf(section.key);
        const response = await SAVE[section.kind](semester.semesterNumber, body);
        for (const item of (response?.data ?? response)?.waiting ?? []) {
          notifyInfo(`Semester ${item.semester} honours not saved yet: ${item.reason} Then paste the honours page again.`);
        }
        saved.push(section.key);
      }
      notifySuccess("Marks saved.");
      onSaved();
      onClose();
    } catch (err) {
      const message = err?.response?.data?.message || err.message || "The marks could not be saved. Please try again.";
      const done = saved.length ? `${saved.map(titleOf).join(" and ")} saved. ` : "";
      setError(`${done}${sections.length > 1 ? `${step}: ` : ""}${message}`);
      if (saved.length) onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-student-dialog className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-900/50 p-2 sm:p-4">
      <div role="dialog" aria-modal="true" aria-label="Add marks" className={`flex max-h-[95dvh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${reviewing ? "max-w-6xl" : "max-w-3xl"}`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="text-base font-semibold text-[#142970]">Semester {semester.semesterNumber}: {reviewing ? "Check your marks" : "Add marks"}</h2>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Close" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
          {!reviewing && (
            <>
              <p className="text-sm text-slate-700">
                Open {semester.isCurrent ? "the page" : "each page"} in Knowledge Pro, press <b>Ctrl+A</b> and <b>Ctrl+C</b>, then click {semester.isCurrent ? "the" : "its"} box here and press <b>Ctrl+V</b>.
                {semester.isCurrent ? "" : " You can add the pages you have now and the others later."}
              </p>
              {boxes.map((box) => (
                <PasteBox key={box.key} box={box} section={pages[box.key]} error={boxErrors[box.key]} onPaste={(page) => paste(box, page)} onRemove={() => setPage(box.key, undefined)} />
              ))}
              <p className="text-xs text-slate-500">Only your marks are read. Names and other personal details on the page are ignored.</p>
              <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
                Or type them:
                {canType.map(([kind, label]) => (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => {
                      const section = typedSection(kind, semester);
                      setPages({ [section.key]: section });
                      setBoxErrors({});
                      setError("");
                      setReviewing(true);
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          {reviewing && (
            <>
              <p className="text-sm text-slate-600">Check the marks and correct anything that is wrong, then save.</p>
              {sections.map((section) => (
                <section key={section.key} aria-label={titleOf(section.key)} className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#0B63F6]">{titleOf(section.key)}</h3>
                  {section.notes.map((note) => <p key={note} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{note}</p>)}
                  {oldLeftovers(section, semester).length > 0 && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                      Not on this marks card, so the old marks are removed when you save: <b>{oldLeftovers(section, semester).map((subject) => `${subject.courseName} (${subject.grade})`).join(", ")}</b>. Attendance is kept. Honours or minors subjects go in their own box.
                    </p>
                  )}
                  <MarksReview section={section} sections={sections} subjects={subjects} onChange={(next) => setPage(section.key, next)} />
                </section>
              ))}
            </>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-200 px-4 py-3 sm:px-6">
          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {error}
            </p>
          )}
          <div className="flex justify-between gap-3">
            <button type="button" onClick={() => (reviewing ? setReviewing(false) : onClose())} disabled={saving} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {reviewing ? "Back" : "Cancel"}
            </button>
            <button type="button" onClick={reviewing ? save : review} disabled={saving} className="rounded-lg bg-[#0B63F6] px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {saving ? "Saving..." : reviewing ? "Save" : "Check marks"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MarksEditor;
