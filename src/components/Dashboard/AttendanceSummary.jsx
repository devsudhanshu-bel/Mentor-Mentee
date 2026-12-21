import { useNavigate } from "react-router-dom";

const REQUIRED = 75;

const AttendanceSummary = ({ attendanceData, loading = false }) => {
  const navigate = useNavigate();
  const held = Number(attendanceData?.classesHeld) || 0;
  const attended = Number(attendanceData?.classesAttended) || 0;
  const missed =
    attendanceData?.classesMissed != null
      ? Math.max(0, Number(attendanceData.classesMissed) || 0)
      : Math.max(0, held - attended);
  const raw =
    attendanceData?.percentage != null
      ? Number(attendanceData.percentage)
      : held > 0
        ? (attended / held) * 100
        : 0;
  const percentage = Math.min(100, Math.max(0, raw || 0));
  const low = held > 0 && percentage < REQUIRED;

  return (
    <section aria-labelledby="attendance-title" className="student-panel flex flex-col p-5 sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="attendance-title" className="text-base font-semibold text-fg">
          Attendance
        </h2>
        <button type="button" onClick={() => navigate("/student/attendance")} className="student-link">
          View details
        </button>
      </div>

      {loading ? (
        <p className="py-10 text-sm text-fg-muted">Loading attendance...</p>
      ) : held === 0 ? (
        <p className="py-10 text-sm text-fg-muted">
          No classes recorded yet. Add this semester’s subjects to start tracking.
        </p>
      ) : (
        <>
          <p className="mt-4 text-4xl font-semibold tracking-tight text-fg tabular-nums">
            {percentage.toFixed(2)}%
          </p>
          <div className="relative mt-5 h-2.5 rounded-full bg-surface-3">
            <div
              className={`h-full rounded-full ${low ? "bg-red-500" : "bg-emerald-500"}`}
              style={{ width: `${percentage}%` }}
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-1 -top-1 w-0.5 rounded bg-fg"
              style={{ left: `${REQUIRED}%` }}
            />
          </div>
          <p className={`mt-3 text-sm ${low ? "text-red-600" : "text-fg-muted"}`}>
            {low ? `Below the ${REQUIRED}% mark` : `Above the ${REQUIRED}% mark`}
          </p>
          <dl className="mt-auto grid grid-cols-3 gap-3 pt-5 text-sm">
            {[
              ["Held", held],
              ["Attended", attended],
              ["Missed", missed],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-fg-subtle">{label}</dt>
                <dd className="mt-0.5 font-semibold text-fg tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </section>
  );
};

export default AttendanceSummary;
