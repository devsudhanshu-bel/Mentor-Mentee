import React from "react";
import { useNavigate } from "react-router-dom";

const StudentsPerMentor = ({ mentors = [] }) => {
  const navigate = useNavigate();
  const visibleMentors = mentors.slice(0, 5);

  const maxStudents = Math.max(
    30,
    ...visibleMentors.map((mentor) => mentor.students || 0),
  );

  const axisTicks = [
    0,
    Math.round(maxStudents / 3),
    Math.round((maxStudents * 2) / 3),
    maxStudents,
  ];

  return (
    <div className="flex h-[420px] min-w-0 flex-col rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {/* ================= Header ================= */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 sm:mb-7">
        <h2 className="text-[16px] font-semibold text-slate-800 sm:text-lg">
          Students per Mentor
        </h2>

        <button
          type="button"
          onClick={() => navigate("/admin/mentors")}
          className="shrink-0 text-sm font-semibold text-blue-600 transition hover:text-blue-700"
        >
          View All
        </button>
      </div>

      {/* ================= Chart ================= */}

      <div className="flex flex-1 min-w-0 flex-col justify-around">
        {visibleMentors.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
            No mentor workload data available.
          </div>
        ) : (
          visibleMentors.map((mentor) => (
            <div
              key={mentor.id}
              className="grid grid-cols-[minmax(88px,112px)_minmax(0,1fr)_32px] items-center gap-3 sm:grid-cols-[140px_minmax(0,1fr)_36px] sm:gap-4"
            >
              <p
                className="min-w-0 truncate text-[13px] font-medium text-slate-700"
                title={mentor.name}
              >
                {mentor.name}
              </p>

              <div className="min-w-0">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        (mentor.students / maxStudents) * 100,
                        100,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <span className="text-right text-sm font-bold tabular-nums text-slate-700">
                {mentor.students}
              </span>
            </div>
          ))
        )}
      </div>

      {/* ================= Axis ================= */}

      <div className="mt-5 grid grid-cols-[minmax(88px,112px)_minmax(0,1fr)_32px] items-start gap-x-3 gap-y-2 border-t border-slate-100 pt-3 sm:mt-6 sm:grid-cols-[140px_minmax(0,1fr)_36px] sm:gap-x-4">
        <div className="col-start-2 flex min-w-0 items-center justify-between text-[11px] font-medium tabular-nums text-slate-400">
          {axisTicks.map((tick, index) => (
            <span key={`${tick}-${index}`} className="leading-none">
              {tick}
            </span>
          ))}
        </div>

        <div className="col-start-2 flex justify-center">
          <span className="text-center text-[11px] font-medium text-slate-500">
            Number of Students
          </span>
        </div>
      </div>
    </div>
  );
};

export default StudentsPerMentor;