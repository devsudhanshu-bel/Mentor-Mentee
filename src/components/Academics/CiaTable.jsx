import { CIA_KEYS, CIA_LABELS, ciaText, componentsOf, courseCodeOf, hasCiaSplit } from "../../utils/marksCard";

const cell = "border border-slate-200 px-3 py-2.5 text-center";
const heading = `${cell} bg-slate-50 font-semibold text-slate-700`;

/** CIA marks of a semester that has no marks card yet, such as the current one. */
const CiaTable = ({ subjects }) => (
  <div className="w-full overflow-x-auto overscroll-x-contain">
    <table className="w-full min-w-[560px] border-collapse text-xs text-slate-700">
      <thead>
        <tr>
          <th className={heading}>Sl No</th>
          <th className={`${heading} text-left`}>Subject</th>
          {CIA_KEYS.map((key) => <th key={key} className={heading}>{CIA_LABELS[key]}</th>)}
        </tr>
      </thead>
      <tbody>
        {subjects.map((subject, index) => {
          const rows = componentsOf(subject).filter(hasCiaSplit);
          const both = rows.length > 1;
          return (
            <tr key={subject.id}>
              <td className={cell}>{index + 1}</td>
              <td className={`${cell} text-left font-semibold text-slate-800`}>
                {subject.courseName}
                {courseCodeOf(subject) && <span className="block text-[10px] font-normal text-slate-500">{courseCodeOf(subject)}</span>}
              </td>
              {CIA_KEYS.map((key) => (
                <td key={key} className={`${cell} font-semibold`}>
                  {rows.length ? rows.map((row) => (
                    <span key={row.componentType} className="block">
                      {both && <span className="font-normal text-slate-500">{row.componentType === "PRACTICAL" ? "Practical " : "Theory "}</span>}
                      {ciaText(row, key)}
                    </span>
                  )) : "-"}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

export default CiaTable;
