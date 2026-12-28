import { Fragment, useState } from "react";

import {
  CIA_KEYS, CIA_LABELS, ciaText, componentsOf, courseCodeOf, groupByCategory,
  hasCiaSplit, inWords, isAdditional, monthLabel, show, summarise,
} from "../../utils/marksCard";

const COLUMNS = 16;
const cell = "border border-slate-200 px-2 py-2 text-center";
const heading = `${cell} bg-slate-50 font-semibold text-slate-700`;

/** The CIA 1 / 2 / 3 split-up, opened by clicking a subject's CIA marks. */
const CiaSplit = ({ id, components }) => {
  const rows = components.filter(hasCiaSplit);
  return (
    <tr id={id}>
      <td colSpan={COLUMNS} className="border border-slate-200 bg-blue-50/60 p-3">
        {rows.length ? (
          <table className="w-full max-w-xl border-collapse bg-white text-xs">
            <thead>
              <tr>
                <th className={heading}>Type</th>
                {CIA_KEYS.map((key) => <th key={key} className={heading}>{CIA_LABELS[key]}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((component) => (
                <tr key={component.componentType}>
                  <td className={cell}>{component.componentType === "PRACTICAL" ? "Practical" : "Theory"}</td>
                  {CIA_KEYS.map((key) => <td key={key} className={`${cell} font-semibold`}>{ciaText(component, key)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-xs text-slate-600">No CIA split-up has been added for this subject.</p>
        )}
      </td>
    </tr>
  );
};

/** Earlier results of a subject that was failed at first. */
const AttemptHistory = ({ attempts = [] }) => {
  if (!attempts.some((attempt) => attempt.examType === "SUPPLEMENTARY")) return null;
  const ordered = [...attempts].sort((a, b) => String(a.examMonth ?? "").localeCompare(String(b.examMonth ?? "")));
  return (
    <p className="mt-1 text-[10px] font-normal text-slate-500">
      {ordered.map((attempt) =>
        `${attempt.examType === "REGULAR" ? "Regular" : `Supplementary ${monthLabel(attempt.examMonth)}`}: ${show(attempt.totalMarksObtained)} (${attempt.grade})`,
      ).join(" → ")}
    </p>
  );
};

/** Read-only marks card, laid out like the college's end-of-semester card. */
const MarksCard = ({ semester }) => {
  const [openId, setOpenId] = useState(null);
  const subjects = semester?.subjects || [];
  const { maximum, total, failed, credits, result } = summarise(subjects);
  const groups = groupByCategory(subjects);
  const order = groups.flatMap(([, group]) => group);

  return (
    <div className="w-full overflow-x-auto overscroll-x-contain">
      <table className="w-full min-w-[860px] border-collapse text-[11px] text-slate-700">
        <thead>
          <tr>
            <th rowSpan={2} className={heading}>Sl No</th>
            <th rowSpan={2} className={`${heading} w-[230px] min-w-[180px] text-left`}>Subject</th>
            <th rowSpan={2} className={heading}>Type</th>
            <th colSpan={3} className={heading}>CIA</th>
            <th colSpan={2} className={heading}>Attendance</th>
            <th colSpan={3} className={heading}>ESE</th>
            <th colSpan={3} className={heading}>Total</th>
            <th rowSpan={2} className={heading}>Credits</th>
            <th rowSpan={2} className={heading}>Grade</th>
          </tr>
          <tr>
            {["Max", "Min", "Marks", "Max", "Marks", "Max", "Min", "Marks", "Max", "Min", "Marks"].map((label, index) => (
              <th key={index} className={heading}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groups.map(([category, group]) => (
            <Fragment key={category || "other"}>
              {category && (
                <tr>
                  <td colSpan={COLUMNS} className="border border-slate-200 bg-slate-50/60 px-3 py-2 font-semibold text-slate-800">
                    {category}
                    {isAdditional({ courseCategory: category }) && <span className="font-normal text-slate-500"> (not counted in the total or GPA)</span>}
                  </td>
                </tr>
              )}
              {group.map((subject) => {
                const components = componentsOf(subject);
                const rows = components.length;
                const isFailed = subject.grade === "F";
                const open = openId === subject.id;
                return (
                  <Fragment key={subject.id}>
                    {components.map((component, index) => (
                      <tr key={component.componentType || "plain"}>
                        {index === 0 && (
                          <>
                            <td rowSpan={rows} className={cell}>{order.indexOf(subject) + 1}</td>
                            <td rowSpan={rows} className={`${cell} text-left font-semibold text-slate-800`}>
                              {subject.courseName}
                              {courseCodeOf(subject) && <span className="block text-[10px] font-normal text-slate-500">{courseCodeOf(subject)}</span>}
                              <AttemptHistory attempts={subject.attempts} />
                            </td>
                          </>
                        )}
                        <td className={cell}>{{ THEORY: "Theory", PRACTICAL: "Practical" }[component.componentType] || "-"}</td>
                        <td className={cell}>{show(component.ciaMaximum)}</td>
                        <td className={cell}>{show(component.ciaMinimum)}</td>
                        <td className={cell}>
                          {show(component.ciaMarks) === "-" && !hasCiaSplit(component) ? "-" : (
                            <button
                              type="button"
                              aria-expanded={open}
                              aria-controls={`cia-${subject.id}`}
                              title="Show CIA 1, CIA 2 and CIA 3"
                              onClick={() => setOpenId(open ? null : subject.id)}
                              className={`rounded px-2 py-0.5 font-semibold text-[#0B63F6] underline underline-offset-2 hover:bg-blue-50 ${open ? "bg-blue-100" : ""}`}
                            >
                              {show(component.ciaMarks) === "-" ? "View" : component.ciaMarks}
                            </button>
                          )}
                        </td>
                        <td className={cell}>{show(component.attendanceMaximum)}</td>
                        <td className={cell}>{show(component.attendanceMarks)}</td>
                        <td className={cell}>{show(component.eseMaximum)}</td>
                        <td className={cell}>{show(component.eseMinimum)}</td>
                        <td className={`${cell} ${isFailed && component.eseMarks !== null && component.eseMarks < component.eseMinimum ? "font-semibold text-red-600" : ""}`}>
                          {show(component.eseMarks)}
                        </td>
                        {index === 0 && (
                          <>
                            <td rowSpan={rows} className={cell}>{show(subject.maximumMarks)}</td>
                            <td rowSpan={rows} className={cell}>{show(subject.minimumMarks)}</td>
                            <td rowSpan={rows} className={`${cell} font-semibold ${isFailed ? "text-red-600" : "text-slate-800"}`}>{show(subject.totalMarksObtained)}</td>
                            <td rowSpan={rows} className={cell}>{show(subject.credits)}</td>
                            <td rowSpan={rows} className={`${cell} font-semibold ${isFailed ? "text-red-600" : "text-slate-800"}`}>{show(subject.grade)}</td>
                          </>
                        )}
                      </tr>
                    ))}
                    {open && <CiaSplit id={`cia-${subject.id}`} components={components} />}
                  </Fragment>
                );
              })}
            </Fragment>
          ))}
        </tbody>
        {result && (
          <tfoot className="font-semibold text-slate-800">
            <tr>
              <td colSpan={11} className={cell}>Total Marks (In Words): {inWords(total)}</td>
              <td className={cell}>{maximum}</td>
              <td className={cell}>-</td>
              <td className={cell}>{total}</td>
              <td colSpan={2} className={cell} />
            </tr>
            <tr>
              <td colSpan={8} className={cell}>Result: <span className={failed ? "text-red-600" : "text-emerald-700"}>{result}</span></td>
              <td colSpan={3} className={cell}>Credits Awarded: {credits}</td>
              <td colSpan={5} className={cell}>Grade Point Average: {semester.needsUpdate ? "Not updated yet" : semester.sgpa === null || semester.sgpa === undefined ? "-" : Number(semester.sgpa).toFixed(2)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default MarksCard;
