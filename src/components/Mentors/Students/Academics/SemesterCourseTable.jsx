import { onlyCia } from "../../../../utils/marksCard";
import CiaTable from "../../../Academics/CiaTable";
import MarksCard from "../../../Academics/MarksCard";
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

/** The student's marks card, read-only, for mentors and admins. */
const SemesterCourseTable = ({
  semesterNumber = 1,
  semesterData = null,
  loading = false,
  error = "",
}) => {
  const hasSubjects = semesterData?.subjects?.length > 0;
  const ciaOnly = hasSubjects && onlyCia(semesterData.subjects);
  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-4">
        <h3 className="text-sm font-semibold text-[#0B3B8F]">
          Semester {ROMAN[semesterNumber - 1] ?? semesterNumber} - {ciaOnly ? "CIA Marks" : "Marks Card"}
        </h3>
        {hasSubjects && (
          <p className="mt-1 text-[11px] text-slate-500">
            Entered by the student.{ciaOnly ? "" : " Click a CIA mark to see CIA 1, CIA 2 and CIA 3."}
          </p>
        )}
      </div>

      {error && (
        <div role="alert" className="m-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 p-4">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-10 animate-pulse rounded-md bg-slate-100" />
          ))}
        </div>
      ) : hasSubjects ? (
        ciaOnly ? <CiaTable subjects={semesterData.subjects} /> : <MarksCard key={semesterNumber} semester={semesterData} />
      ) : (
        <div className="px-4 py-10 text-center">
          <p className="text-sm font-medium text-slate-700">No marks available</p>
          <p className="mt-1 text-xs text-slate-500">The student has not entered marks for this semester yet.</p>
        </div>
      )}
    </section>
  );
};

export default SemesterCourseTable;
