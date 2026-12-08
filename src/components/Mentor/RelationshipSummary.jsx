import React from "react";
import {
  ClipboardCheck,
  UserRound,
  CalendarDays,
  ShieldCheck,
} from "lucide-react";

const formatDate = (value) => {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const RelationshipSummary = ({ mentorData, loading = false }) => {
  // ==========================================================
  // LOADING STATE
  // ==========================================================
  if (loading) {
    return (
      <div className="w-full min-w-0 h-full rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="mb-5 flex items-center gap-2">
          <ClipboardCheck size={16} className="shrink-0 text-blue-600" />

          <h3 className="text-[13px] font-semibold text-blue-600 sm:text-[14px]">
            Relationship Summary
          </h3>
        </div>

        <div className="animate-pulse space-y-4">
          <div className="h-4 w-3/4 rounded bg-slate-200" />
          <div className="h-4 w-2/3 rounded bg-slate-200" />
          <div className="h-4 w-1/2 rounded bg-slate-200" />
          <div className="h-4 w-3/4 rounded bg-slate-200" />
        </div>
      </div>
    );
  }

  // ==========================================================
  // ASSIGNMENT DATA
  // ==========================================================
  const assigned = mentorData?.assigned === true;

  const assignment = mentorData?.assignment;
  const relationship = mentorData?.relationship;

  // Support both the current backend response and a future
  // normalized relationship response.
  const term = relationship?.term ?? assignment?.term;

  const mentorSince =
    relationship?.mentorSince ?? assignment?.assignedAt;

  const assignmentStatus =
    relationship?.assignmentStatus ?? assignment?.status;

  const semesterNumber = term?.semesterNumber;

  const termName =
    term?.name ||
    (semesterNumber ? `Semester ${semesterNumber}` : null);

  const items = [
    {
      icon: <UserRound size={15} />,
      label: "Mentor Since",
      value: assigned ? formatDate(mentorSince) : "Not assigned",
    },
    {
      icon: <CalendarDays size={15} />,
      label: "Current Term",
      value: assigned ? termName || "Not available" : "Not assigned",
    },
    {
      icon: <ShieldCheck size={15} />,
      label: "Assignment Status",
      value: assigned ? assignmentStatus || "Not available" : "Not assigned",
    },
    {
      icon: <CalendarDays size={15} />,
      label: "Term Ends",
      value: term?.endDate ? formatDate(term.endDate) : "Not available",
    },
  ];

  // ==========================================================
  // RENDER
  // ==========================================================
  return (
    <div className="
        w-full
        min-w-0
        h-full
        rounded-xl
        border
        border-slate-200
        bg-white
        p-3
        shadow-sm
        transition-all
        duration-300
        hover:shadow-md
        sm:p-4
      ">
      {/* Header */}
      <div className="mb-4 flex items-center gap-2 sm:mb-5">
        <ClipboardCheck size={16} className="shrink-0 text-blue-600" />

        <h3 className="text-[13px] font-semibold text-blue-600 sm:text-[14px]">
          Relationship Summary
        </h3>
      </div>

      {/* Details */}
      <div className="space-y-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-2 text-slate-600">
              {item.icon}

              <span className="text-[12px]">{item.label}</span>
            </div>

            <span className="text-[12px] font-semibold text-slate-700 text-right">
              {item.value}
            </span>
          </div>
        ))}
      </div>

      {/* Information */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="text-[10px] leading-4 text-slate-400">
          Assignment information is based on your current mentor record.
        </p>
      </div>
    </div>
  );
};

export default RelationshipSummary;