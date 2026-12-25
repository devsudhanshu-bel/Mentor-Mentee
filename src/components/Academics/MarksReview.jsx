import { CIA_KEYS, CIA_LABELS, GRADES, courseCodeOf, findSubject, hasAttendance } from "../../utils/marksCard";
import { FIELDS, blankCia, blankSubject, emptyRow, isMatched, subjectProblem } from "../../utils/marksDraft";

const input = "h-8 w-14 rounded border border-slate-300 bg-white px-1 text-center text-xs outline-none focus:border-blue-500";
const cell = "border border-slate-200 px-1.5 py-1.5 text-center";
const heading = `${cell} bg-slate-50 font-semibold`;

const MarkInput = ({ value, label, onChange }) => (
  <input
    type="text"
    inputMode="decimal"
    value={value}
    aria-label={label}
    onChange={(event) => /^\d{0,3}(\.\d{0,2})?$/.test(event.target.value) && onChange(event.target.value)}
    className={input}
  />
);

/** One pasted or typed page, to be checked and corrected before saving. */
const MarksReview = ({ section, sections, subjects, onChange }) => {
  const { kind, rows } = section;
  const ownSubjects = !hasAttendance(subjects); // Semesters 1 and 2

  const setRows = (next) => onChange({ ...section, rows: next });
  const change = (index, patch) => setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const changePart = (index, key, part, patch) =>
    change(index, { [key]: rows[index][key].map((row, i) => (i === part ? { ...row, ...patch } : row)) });
  const setType = (index, value) => {
    const wanted = { THEORY: ["THEORY"], PRACTICAL: ["PRACTICAL"], BOTH: ["THEORY", "PRACTICAL"], NONE: [] }[value];
    change(index, { components: wanted.map((type) => rows[index].components.find((row) => row.type === type) || emptyRow(type)) });
  };

  // Shown when a name on the page differs from the saved subject's name.
  const used = new Set(rows.map((row) => row.id));
  const matcher = (row, index) => {
    const byName = findSubject(subjects, row.name);
    if (kind === "HONOURS" || row.typed || (row.id && byName?.id === row.id) || (row.addNew && ownSubjects)) return null;
    if (!row.id && !row.addNew && isMatched(row, section, sections)) return null;
    if (!section.registerNumber && kind !== "CIA") return null;
    return (
      <label className="mt-1 block text-[11px] font-normal text-amber-700">
        Not found by name. Which subject is it?
        <select
          value={row.addNew ? "new" : row.id}
          onChange={(event) => change(index, event.target.value === "new" ? { id: "", addNew: true } : { id: event.target.value, addNew: false })}
          className="mt-1 block w-full rounded border border-amber-300 bg-white px-2 py-1 text-xs text-slate-800"
        >
          <option value="">Choose...</option>
          {subjects.filter((subject) => subject.id === row.id || !used.has(subject.id)).map((subject) => (
            <option key={subject.id} value={subject.id}>{subject.courseName} {courseCodeOf(subject)}</option>
          ))}
          {kind === "CARD" && <option value="new">It has no attendance: add it</option>}
          {kind === "CIA" && <option value="new">Leave this subject out</option>}
        </select>
      </label>
    );
  };

  if (kind === "CIA") {
    return (
      <div className="space-y-3 overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-[11px] text-slate-700">
          <thead>
            <tr>
              <th className={`${heading} text-left`}>Subject</th>
              <th className={heading}>Type</th>
              {CIA_KEYS.map((key) => <th key={key} className={heading}>{CIA_LABELS[key]}<span className="block font-normal text-slate-500">marks / out of</span></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => row.rows.map((part, partIndex) => (
              <tr key={`${index}-${part.type}`}>
                {partIndex === 0 && (
                  <td rowSpan={2} className={`${cell} text-left font-semibold text-slate-800`}>
                    {row.typed ? (
                      <input type="text" value={row.name} onChange={(event) => change(index, { name: event.target.value })} aria-label={`Subject ${index + 1} name`} placeholder="Subject name" maxLength={200} className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs outline-none focus:border-blue-500" />
                    ) : row.name}
                    {matcher(row, index)}
                  </td>
                )}
                <td className={cell}>{part.type === "theory" ? "Theory" : "Practical"}</td>
                {CIA_KEYS.map((key) => (
                  <td key={key} className={cell}>
                    <span className="inline-flex items-center gap-1">
                      <MarkInput value={part[key]} label={`${row.name} ${part.type} ${CIA_LABELS[key]}`} onChange={(value) => changePart(index, "rows", partIndex, { [key]: value })} />
                      /
                      <MarkInput value={part[`${key}Maximum`]} label={`${row.name} ${part.type} ${CIA_LABELS[key]} out of`} onChange={(value) => changePart(index, "rows", partIndex, { [`${key}Maximum`]: value })} />
                    </span>
                  </td>
                ))}
              </tr>
            )))}
          </tbody>
        </table>
        {section.addsSubjects && (
          <button type="button" onClick={() => setRows([...rows, blankCia()])} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Add subject</button>
        )}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {kind === "SUPPLEMENTARY" && (
        <label className="flex w-fit items-center gap-2 text-sm font-medium text-slate-700">
          Exam month
          <input type="month" value={section.examMonth} onChange={(event) => onChange({ ...section, examMonth: event.target.value })} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" />
        </label>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1150px] border-collapse text-[11px] text-slate-700">
          <thead>
            <tr>
              <th rowSpan={2} className={`${heading} min-w-[210px] text-left`}>Subject</th>
              <th rowSpan={2} className={heading}>Type</th>
              <th colSpan={3} className={heading}>CIA</th>
              <th colSpan={2} className={heading}>Attendance</th>
              <th colSpan={3} className={heading}>ESE</th>
              <th colSpan={3} className={heading}>Total</th>
              <th rowSpan={2} className={heading}>Credits</th>
              <th rowSpan={2} className={heading}>Grade</th>
            </tr>
            <tr>{["Max", "Min", "Marks", "Max", "Marks", "Max", "Min", "Marks", "Max", "Min", "Marks"].map((label, i) => <th key={i} className={heading}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const parts = row.components.length ? row.components : [null];
              const type = row.components.length === 2 ? "BOTH" : row.components[0]?.type || "NONE";
              const problem = subjectProblem(row);
              return parts.map((part, partIndex) => (
                <tr key={`${index}-${partIndex}`} className={problem ? "bg-red-50" : ""}>
                  {partIndex === 0 && (
                    <td rowSpan={parts.length} className={`${cell} text-left font-semibold text-slate-800`}>
                      {row.typed ? (
                        <input type="text" value={row.name} onChange={(event) => change(index, { name: event.target.value })} aria-label={`Subject ${index + 1} name`} placeholder="Subject name" maxLength={200} className="h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs outline-none focus:border-blue-500" />
                      ) : row.name}
                      {row.semester && <span className="mt-0.5 block font-normal text-slate-500">Semester {row.semester}</span>}
                      <select value={type} onChange={(event) => setType(index, event.target.value)} aria-label={`${row.name} type`} className="mt-1 block rounded border border-slate-200 bg-white px-1 py-0.5 text-[10px] font-normal text-slate-600">
                        <option value="THEORY">Theory only</option>
                        <option value="PRACTICAL">Practical only</option>
                        <option value="BOTH">Theory and Practical</option>
                        <option value="NONE">Grade only</option>
                      </select>
                      {matcher(row, index)}
                      {problem && <span className="mt-1 block font-normal text-red-700">{problem}</span>}
                    </td>
                  )}
                  <td className={cell}>{part ? (part.type === "THEORY" ? "Theory" : "Practical") : "-"}</td>
                  {FIELDS.map((field) => (
                    <td key={field} className={cell}>
                      {part ? <MarkInput value={part[field]} label={`${row.name} ${part.type} ${field}`} onChange={(value) => changePart(index, "components", partIndex, { [field]: value })} /> : "-"}
                    </td>
                  ))}
                  {partIndex === 0 && (
                    <>
                      {["maximumMarks", "minimumMarks", "totalMarks", "credits"].map((field) => (
                        <td key={field} rowSpan={parts.length} className={cell}><MarkInput value={row[field]} label={`${row.name} ${field}`} onChange={(value) => change(index, { [field]: value })} /></td>
                      ))}
                      <td rowSpan={parts.length} className={cell}>
                        <select value={row.grade} onChange={(event) => change(index, { grade: event.target.value })} aria-label={`${row.name} grade`} className="h-8 rounded border border-slate-300 bg-white px-1 text-xs">
                          <option value="">-</option>
                          {GRADES.map((grade) => <option key={grade}>{grade}</option>)}
                        </select>
                      </td>
                    </>
                  )}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>
      {kind === "CARD" && !section.registerNumber && ownSubjects && (
        <button type="button" onClick={() => setRows([...rows, blankSubject()])} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Add subject</button>
      )}
    </div>
  );
};

export default MarksReview;
