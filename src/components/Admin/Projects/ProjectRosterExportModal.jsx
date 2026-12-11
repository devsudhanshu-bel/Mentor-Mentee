import React, { useMemo, useState } from "react";
import { Download, FolderKanban, Users, X } from "lucide-react";

export default function ProjectRosterExportModal({
  students,
  mentors = [],
  defaultMentorId = "ALL",
  onClose,
  onExport,
  exporting = false,
  error = "",
}) {
  const [selection, setSelection] = useState("ASSIGNED");
  const [mentorId, setMentorId] = useState(defaultMentorId || "ALL");
  const scopedStudents = useMemo(
    () =>
      mentorId === "ALL"
        ? students
        : students.filter((student) => student.mentorId === mentorId),
    [students, mentorId]
  );
  const counts = useMemo(() => {
    return scopedStudents.reduce(
      (result, student) => {
        const hasProjects = Array.isArray(student.projects) && student.projects.length > 0;
        result[hasProjects ? "ASSIGNED" : "UNASSIGNED"] += 1;
        return result;
      },
      { ASSIGNED: 0, UNASSIGNED: 0 }
    );
  }, [scopedStudents]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !exporting) onClose();
      }}
    >
      <section
        aria-labelledby="project-export-title"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="project-export-title" className="text-lg font-semibold text-slate-900">
              Export student project list
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Choose which students to include in the PDF.
            </p>
          </div>
          <button
            aria-label="Close export dialog"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            disabled={exporting}
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Mentor
            </span>
            <select
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-400"
              onChange={(event) => setMentorId(event.target.value)}
              value={mentorId}
            >
              <option value="ALL">All mentors</option>
              {mentors.map((mentor) => (
                <option key={mentor.id} value={mentor.id}>
                  {mentor.name || "Mentor"}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-slate-500">
            {mentorId === "ALL"
              ? `Showing all ${scopedStudents.length} students.`
              : `Showing ${scopedStudents.length} students assigned to ${mentors.find((mentor) => mentor.id === mentorId)?.name || "this mentor"}.`}
          </p>
          <Choice
            checked={selection === "ASSIGNED"}
            count={counts.ASSIGNED}
            description="Students who have at least one project assigned."
            icon={<FolderKanban size={18} />}
            label="Assigned with project"
            onChange={() => setSelection("ASSIGNED")}
          />
          <Choice
            checked={selection === "UNASSIGNED"}
            count={counts.UNASSIGNED}
            description="Students who do not currently have a project assigned."
            icon={<Users size={18} />}
            label="Not assigned with project"
            onChange={() => setSelection("UNASSIGNED")}
          />
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Counts use each selected mentor’s current mentees. All mentors includes the full student roster.
        </p>
        {error && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse justify-end gap-2 sm:flex-row">
          <button
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            disabled={exporting}
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={exporting || counts[selection] === 0}
            onClick={() => onExport(selection, mentorId)}
            type="button"
          >
            <Download size={16} />
            {exporting ? "Generating PDF…" : "Generate PDF"}
          </button>
        </div>
      </section>
    </div>
  );
}

function Choice({ checked, count, description, icon, label, onChange }) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-xl border p-4 transition ${
        checked
          ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-100"
          : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
      }`}
    >
      <input
        checked={checked}
        className="mt-1 accent-indigo-600"
        onChange={onChange}
        type="radio"
        name="project-roster-type"
      />
      <span className="mt-0.5 text-indigo-600">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-900">{label}</span>
          <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-600">
            {count}
          </span>
        </span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>
      </span>
    </label>
  );
}
