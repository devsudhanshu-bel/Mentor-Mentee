
import { CheckCircle2, Circle } from "lucide-react";

const SemesterTabs = ({
  selectedSemester,
  onSelect,
  semesters = [],
  currentSemester = null,
}) => {
  const availableSemesters = Array.from(
    { length: Number(currentSemester) || 8 },
    (_, index) => index + 1
  );

  const hasRecord = (number) =>
    semesters.some((semester) => {
      const semesterNumber = Number(
        semester.semesterNumber ??
        semester.semester ??
        semester.number
      );

      return (
        semesterNumber === number &&
        semester.hasRecord !== false
      );
    });

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex">
        {availableSemesters.map((number) => {
          const selected = selectedSemester === number;
          const recorded = hasRecord(number);

          return (
            <button
              key={number}
              type="button"
              onClick={() => onSelect(number)}
              className={[
                "flex min-h-[56px] min-w-[90px] flex-1 flex-col items-center justify-center gap-1",
                "border-r border-slate-200 px-2 py-2 text-xs font-medium",
                "transition-colors last:border-r-0",
                selected
                  ? "bg-[#0B63F6] text-white"
                  : "text-slate-600 hover:bg-blue-50 hover:text-blue-700",
              ].join(" ")}
            >
              <span className="flex items-center gap-1.5">
                {selected ? (
                  <CheckCircle2 size={15} />
                ) : recorded ? (
                  <CheckCircle2 size={14} className="text-blue-500" />
                ) : (
                  // No record for this semester yet. A neutral marker, not a
                  // "+" (it is a tab, not an add action).
                  <Circle size={12} className="text-slate-300" aria-label="No record" />
                )}

                Semester {["I", "II", "III", "IV", "V", "VI", "VII", "VIII"][number - 1]}
              </span>

              {number === currentSemester && (
                <span className="text-[9px] uppercase opacity-75">
                  Current
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SemesterTabs;
