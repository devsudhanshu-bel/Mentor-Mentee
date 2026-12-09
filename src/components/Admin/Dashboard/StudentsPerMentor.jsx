import React from "react";
import { useNavigate } from "react-router-dom";

const StudentsPerMentor = ({ mentors = [] }) => {
  const navigate = useNavigate();
  const visibleMentors = mentors.slice(0, 5);

  const maxStudents = Math.max(
    30,
    ...visibleMentors.map((mentor) => mentor.students || 0),
  );

  return (
    <div className="flex h-[420px] min-w-0 flex-col rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-6">
      {/* ================= Header ================= */}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 sm:mb-8">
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
              className="grid grid-cols-[150px_1fr_38px] items-center gap-5"
            >
              <p
                className="text-[13px] font-medium text-slate-700 truncate"
                title={mentor.name}
              >
                {mentor.name}
              </p>

              <div className="relative">
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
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

              <span className="text-sm font-bold text-slate-700 text-right">
                {mentor.students}
              </span>
            </div>
          ))
        )}
      </div>

      {/* ================= Axis ================= */}

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_32px] gap-2 sm:mt-8 sm:grid-cols-[150px_minmax(0,1fr)_38px] sm:gap-5">
        <div className="col-start-2 flex min-w-0 justify-between text-[11px] text-slate-400">
          <span>0</span>
          <span>{Math.round(maxStudents / 3)}</span>
          <span>{Math.round((maxStudents * 2) / 3)}</span>
          <span>{maxStudents}</span>
        </div>

        <div className="col-start-2 mt-1 flex justify-center">
          <span className="whitespace-nowrap text-[11px] font-medium text-slate-500">
            Number of Students
          </span>
        </div>
      </div>
    </div>
  );
};

export default StudentsPerMentor;
