import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Download,
  Eye,
  FolderKanban,
  RefreshCw,
  Search,
  UserRound,
  Users,
} from "lucide-react";
import { getAdminProjectStudents } from "../../../api/adminProjects.api";
import ProjectRosterExportModal from "../../../components/Admin/Projects/ProjectRosterExportModal";
import { generateProjectRosterReport } from "../../../utils/generateProjectRosterReport";

export default function AdminProjects() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [mentorFilter, setMentorFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminProjectStudents();
      setStudents(Array.isArray(data.students) ? data.students : []);
      setMentors(Array.isArray(data.mentors) ? data.mentors : []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not load the student project directory."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return students.filter((student) => {
      const matchesSearch =
        !query ||
        [
          student.fullName,
          student.registerNumber,
          student.email,
          student.mentorName,
        ].some((value) => String(value || "").toLowerCase().includes(query));
      return (
        matchesSearch &&
        (mentorFilter === "ALL" || student.mentorId === mentorFilter)
      );
    });
  }, [students, search, mentorFilter]);

  const exportRoster = async (projectAssignment, selectedMentorId) => {
    setExporting(true);
    setExportError("");
    try {
      const selectedMentor = mentors.find(
        (mentor) => mentor.id === selectedMentorId
      );
      const roster =
        selectedMentorId === "ALL"
          ? students
          : students.filter((student) => student.mentorId === selectedMentorId);
      await generateProjectRosterReport(
        roster,
        projectAssignment,
        selectedMentor?.name ||
          (selectedMentorId === "ALL" ? "All Mentors" : "Selected Mentor")
      );
      setExportOpen(false);
    } catch (exportFailure) {
      setExportError(
        exportFailure.message || "Could not generate the project report."
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-w-0 space-y-5 p-3 sm:space-y-6 sm:p-6 lg:p-8">
      <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review student projects and submissions across mentors.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <button
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            disabled={loading || students.length === 0}
            onClick={() => {
              setExportError("");
              setExportOpen(true);
            }}
            type="button"
          >
            <Download size={16} /> Export student list
          </button>
          <button
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
            disabled={loading}
            onClick={load}
            type="button"
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat icon={<Users size={18} />} label="Students" value={students.length} />
        <Stat icon={<UserRound size={18} />} label="Mentors" value={mentors.length} />
        <Stat
          icon={<FolderKanban size={18} />}
          label="Projects"
          value={students.reduce((total, student) => total + (student.projectCount || 0), 0)}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 md:flex-row">
        <div className="relative min-w-0 flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            size={18}
          />
          <input
            className="w-full min-w-0 rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-indigo-400"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search student, register number, email, mentor..."
            value={search}
          />
        </div>
        <select
          className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-indigo-400 md:w-auto md:min-w-56"
          onChange={(event) => setMentorFilter(event.target.value)}
          value={mentorFilter}
        >
          <option value="ALL">All mentors</option>
          {mentors.map((mentor) => (
            <option key={mentor.id} value={mentor.id}>
              {mentor.name || "Mentor"}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-3 py-4 sm:px-5">
          <h2 className="font-semibold text-slate-900">All students</h2>
          <p className="mt-1 text-sm text-slate-500">
            {filtered.length} students match the current filters
          </p>
        </div>
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading students...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            No students found for these filters.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((student) => (
              <div
                className="flex flex-col gap-4 px-5 py-4 hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                key={student.id}
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900">
                    {student.fullName || "Unnamed student"}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    {student.registerNumber || "No register number"}
                    {student.email ? ` · ${student.email}` : ""}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                    <UserRound size={15} />
                    {student.mentorName || "Not currently assigned"}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="whitespace-nowrap rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700">
                    {student.projectCount || 0} projects
                  </span>
                  <button
                    className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                    onClick={() =>
                      navigate(`/admin/projects/${encodeURIComponent(student.id)}`)
                    }
                    type="button"
                  >
                    <Eye size={16} /> View Projects
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {exportOpen && (
        <ProjectRosterExportModal
          defaultMentorId={mentorFilter}
          error={exportError}
          exporting={exporting}
          mentors={mentors}
          onClose={() => setExportOpen(false)}
          onExport={exportRoster}
          students={students}
        />
      )}
    </div>
  );
}

function Stat({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        {icon}
      </div>
      <div>
        <div className="text-xs text-slate-500">{label}</div>
        <div className="text-xl font-bold text-slate-900">{value}</div>
      </div>
    </div>
  );
}
