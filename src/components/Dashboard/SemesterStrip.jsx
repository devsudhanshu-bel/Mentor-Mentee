import { useNavigate } from "react-router-dom";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const MAX_GPA = 4;

const isGpa = (value) =>
  value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));

/**
 * The whole degree at a glance: one column per semester. Finished semesters
 * rise with their SGPA, the current one is marked, future ones are outlines.
 */
const SemesterStrip = ({ dashboardData, loading = false }) => {
  const navigate = useNavigate();
  const kpis = dashboardData?.kpis ?? {};
  const student = dashboardData?.student ?? {};
  const current = Number(kpis.currentSemester ?? student.currentSemester) || 0;
  const cgpa = kpis.cgpa ?? student.currentCGPA;

  const sgpaBySemester = {};
  for (const item of Array.isArray(dashboardData?.sgpaTrend) ? dashboardData.sgpaTrend : []) {
    const number =
      Number(item.semesterNumber) || Number(String(item.semester ?? "").replace(/\D/g, ""));
    const sgpa = Number(item.sgpa);
    if (number >= 1 && number <= 8 && isGpa(item.sgpa) && sgpa >= 0 && sgpa <= MAX_GPA) {
      sgpaBySemester[number] = sgpa;
    }
  }

  return (
    <section aria-labelledby="degree-title" aria-busy={loading} className="student-panel p-5 sm:p-7">
      <div className="flex flex-col gap-7 md:flex-row md:items-stretch md:gap-10">
        <div className="flex shrink-0 items-end justify-between gap-6 md:w-40 md:flex-col md:items-start">
          <div>
            <h2 id="degree-title" className="text-sm text-fg-muted">
              CGPA
            </h2>
            <p className="mt-1 text-5xl font-semibold tracking-tight text-fg tabular-nums">
              {isGpa(cgpa) ? Number(cgpa).toFixed(2) : "—"}
            </p>
            <p className="mt-1 text-sm text-fg-subtle">out of {MAX_GPA}</p>
          </div>
          <button type="button" onClick={() => navigate("/student/academics")} className="student-link">
            See all marks
          </button>
        </div>

        <ol className="grid min-w-0 flex-1 grid-cols-8 gap-1.5 sm:gap-3" aria-label="SGPA by semester">
          {ROMAN.map((numeral, index) => {
            const number = index + 1;
            const sgpa = sgpaBySemester[number];
            const isCurrent = number === current;
            const hasResult = sgpa !== undefined;
            const status = hasResult
              ? `SGPA ${sgpa.toFixed(2)}`
              : isCurrent
                ? "in progress"
                : number < current
                  ? "no result yet"
                  : "upcoming";

            return (
              <li
                key={numeral}
                aria-label={`Semester ${number}: ${status}${isCurrent && hasResult ? ", current" : ""}`}
                className="flex min-w-0 flex-col items-center"
              >
                <span className="flex h-36 w-full flex-col items-center justify-end sm:h-40">
                  <span
                    className={`mb-1.5 text-xs font-medium tabular-nums sm:text-sm ${
                      isCurrent && !hasResult ? "text-[var(--student-now-text)]" : "text-fg"
                    }`}
                  >
                    {hasResult ? sgpa.toFixed(2) : isCurrent ? "Now" : ""}
                  </span>
                  <span
                    className={`w-full max-w-11 rounded-lg ${
                      isCurrent
                        ? "bg-[var(--student-now)]"
                        : hasResult
                          ? "bg-accent-solid"
                          : "bg-surface-3"
                    }`}
                    style={{ height: hasResult ? `${Math.max(6, (sgpa / MAX_GPA) * 78)}%` : isCurrent ? "28%" : "6px" }}
                  />
                </span>
                <span className={`mt-2 text-xs ${isCurrent ? "font-semibold text-fg" : "text-fg-subtle"}`}>
                  {numeral}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};

export default SemesterStrip;
