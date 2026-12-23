import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";

import { getStudentsNeedingAttention } from "../../../api/adminInsights.api";
import ListPagination from "../../common/ListPagination";

const PAGE_SIZE = 12;

const REASONS = {
  LOW_ATTENDANCE: { label: "Low attendance", chip: "bg-red-50 text-red-700" },
  BACKLOGS: { label: "Backlogs", chip: "bg-orange-50 text-orange-700" },
  SGPA_DROP: { label: "Falling SGPA", chip: "bg-amber-50 text-amber-800" },
  NO_MENTOR: { label: "No mentor", chip: "bg-violet-50 text-violet-700" },
  NO_RECENT_MEETING: { label: "No recent meeting", chip: "bg-slate-100 text-slate-700" },
};

const NeedsAttentionPanel = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState("PRIORITY");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    getStudentsNeedingAttention()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.response?.data?.message || "Unable to load students who need attention.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // A missing meeting alone is common, so "Priority" leaves those students to
  // their own filter and keeps academic problems at the top.
  const priority = useMemo(
    () => (data?.students ?? []).filter((s) => s.reasons.some((r) => r.code !== "NO_RECENT_MEETING")),
    [data],
  );
  const visible = useMemo(
    () =>
      filter === "PRIORITY"
        ? priority
        : (data?.students ?? []).filter((s) => s.reasons.some((r) => r.code === filter)),
    [data, filter, priority],
  );

  const filters = [
    { code: "PRIORITY", label: "Priority", count: priority.length },
    ...Object.entries(REASONS).map(([code, { label }]) => ({
      code,
      label,
      count: data?.counts?.[code] ?? 0,
    })),
  ];

  return (
    <section
      aria-labelledby="needs-attention-title"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50">
          <AlertTriangle size={20} className="text-red-600" />
        </span>
        <div>
          <h2 id="needs-attention-title" className="text-[16px] font-semibold text-slate-800 sm:text-[18px]">
            Students to follow up
          </h2>
          {data && (
            <p className="text-xs text-slate-600">
              Attendance below {data.rules.attendanceBelow}%, active backlogs, SGPA down by{" "}
              {data.rules.sgpaDrop} or more, or no meeting in {data.rules.meetingWindowDays} days.
            </p>
          )}
        </div>
      </div>

      {error ? (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button
            type="button"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold"
          >
            Retry
          </button>
        </div>
      ) : !data ? (
        <div aria-label="Loading students who need attention" className="mt-4 h-64 animate-pulse rounded-xl bg-slate-100" />
      ) : (
        <>
          <div role="group" aria-label="Filter by reason" className="mt-4 flex flex-wrap gap-2">
            {filters.map(({ code, label, count }) => (
              <button
                key={code}
                type="button"
                aria-pressed={filter === code}
                onClick={() => {
                  setFilter(code);
                  setPage(1);
                }}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  filter === code
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {label} ({count})
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-600">No students in this group.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((student) => (
                <li
                  key={student.id}
                  className="grid gap-2 py-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1fr)] md:items-center md:gap-4"
                >
                  <div className="min-w-0">
                    <Link
                      to={`/admin/overview/students/${student.id}`}
                      className="block truncate text-sm font-semibold text-slate-800 hover:text-blue-700 hover:underline"
                    >
                      {student.fullName}
                    </Link>
                    <p className="truncate text-xs text-slate-600">
                      {[
                        student.registerNumber,
                        student.semester && `Sem ${student.semester}`,
                        student.section && `Section ${student.section}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {student.reasons.map((reason) => (
                      <span
                        key={reason.code}
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${REASONS[reason.code]?.chip ?? "bg-slate-100 text-slate-700"}`}
                      >
                        {reason.label}
                      </span>
                    ))}
                  </div>
                  <p className="min-w-0 truncate text-xs text-slate-600 md:text-right">
                    {student.mentor ? (
                      <Link to={`/admin/mentor/${student.mentor.id}`} className="hover:text-blue-700 hover:underline">
                        {student.mentor.fullName}
                      </Link>
                    ) : (
                      "Unassigned"
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {visible.length > PAGE_SIZE && (
            <ListPagination
              totalItems={visible.length}
              currentPage={page}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              label="students"
            />
          )}

          {(data.missingAttendance > 0 || data.missingSgpa > 0) && (
            <p className="mt-3 rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
              <strong>Data missing:</strong> {data.missingAttendance} of {data.totalStudents} students have no
              attendance and {data.missingSgpa} have no SGPA recorded, so they can&apos;t be checked for those.
            </p>
          )}
        </>
      )}
    </section>
  );
};

export default NeedsAttentionPanel;
