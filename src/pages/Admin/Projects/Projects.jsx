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
import ListPagination from "../../../components/common/ListPagination";

const PAGE_SIZE = 25;
import ProjectRosterExportModal from "../../../components/Admin/Projects/ProjectRosterExportModal";
import { generateProjectRosterReport } from "../../../utils/generateProjectRosterReport";

export default function AdminProjects() {
  const navigate = useNavigate();
  const [students, setStudents] = useState([]);
  const [mentors, setMentors] = useState([]);
  const [mentorFilter, setMentorFilter] = useState("ALL");
  const [mentorSearch, setMentorSearch] = useState("");
  // ALL | ASSIGNED (mentor has assigned at least one project) | NOT_ASSIGNED
  const [assignmentFilter, setAssignmentFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [onlyWithProjects, setOnlyWithProjects] = useState(true);
  const [sortBy, setSortBy] = useState("projects");
  const [page, setPage] = useState(1);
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

  useEffect(() => { load(); }, []);

  // Mentors who have assigned at least one project (mentor_projects.mentorId).
  const mentorsWithProjects = useMemo(() => {
    const ids = new Set();
    students.forEach((s) => (s.projects || []).forEach((p) => { if (p.mentorId) ids.add(p.mentorId); }));
    return ids;
  }, [students]);

  const matchesAssignment = (mentorId) =>
    assignmentFilter === "ALL"
    || (assignmentFilter === "ASSIGNED" ? mentorsWithProjects.has(mentorId) : !mentorsWithProjects.has(mentorId));

  // Options for the mentor dropdown: narrowed by the mentor search box and the
  // project-assignment filter.
  const mentorOptions = useMemo(() => {
    const query = mentorSearch.trim().toLowerCase();
    return mentors.filter((m) =>
      (!query || String(m.name || "").toLowerCase().includes(query)) && matchesAssignment(m.id));
  }, [mentors, mentorSearch, assignmentFilter, mentorsWithProjects]);

  // If the selected mentor drops out of the narrowed list, go back to "All".
  useEffect(() => {
    if (mentorFilter !== "ALL" && !mentorOptions.some((m) => m.id === mentorFilter)) setMentorFilter("ALL");
  }, [mentorOptions, mentorFilter]);

  const changeAssignmentFilter = (value) => {
    setAssignmentFilter(value);
    // Students of mentors without projects all have 0 projects.
    if (value === "NOT_ASSIGNED") setOnlyWithProjects(false);
  };

  const filtered = useMemo(() => students.filter((s) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [s.fullName, s.registerNumber, s.email, s.mentorName].some((v) => String(v || "").toLowerCase().includes(query));
    return matchesSearch
      && (mentorFilter === "ALL" || s.mentorId === mentorFilter)
      && (assignmentFilter === "ALL" || (s.mentorId && matchesAssignment(s.mentorId)))
      && (!onlyWithProjects || (s.projectCount || 0) > 0);
  }).sort((a, b) => sortBy === "projects"
    ? (b.projectCount || 0) - (a.projectCount || 0) || String(a.fullName || "").localeCompare(String(b.fullName || ""))
    : String(a.fullName || "").localeCompare(String(b.fullName || ""))
  ), [students, search, mentorFilter, onlyWithProjects, sortBy, assignmentFilter, mentorsWithProjects]);

  useEffect(() => { setPage(1); }, [search, mentorFilter, onlyWithProjects, sortBy, assignmentFilter]);
  const paged = useMemo(() => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [filtered, page]);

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

  return <div className="min-w-0 space-y-5 p-3 sm:space-y-6 sm:p-6 lg:p-8">
    <div className="flex min-w-0 flex-col items-start justify-between gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
      <div><h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Projects</h1><p className="mt-1 text-sm text-slate-500">Review student projects and submissions across mentors.</p></div>
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        <button type="button" disabled={loading || students.length === 0} onClick={() => { setExportError(""); setExportOpen(true); }} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"><Download size={16}/> Export student list</button>
        <button type="button" disabled={loading} onClick={load} className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:w-auto"><RefreshCw size={16}/> Refresh</button>
      </div>
    </div>
    <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
      <Stat icon={<Users size={18}/>} label="Students" value={students.length}/>
      <Stat icon={<UserRound size={18}/>} label="Mentors with students" value={mentors.length}/>
      <Stat icon={<FolderKanban size={18}/>} label="Projects" value={students.reduce((n,s)=>n+(s.projectCount||0),0)}/>
    </div>
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 md:flex-row md:flex-wrap md:items-center">
      <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18}/><input aria-label="Search students" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search student, register number, email, mentor..." className="w-full min-w-0 rounded-xl border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-blue-400"/></div>
      <div className="relative w-full min-w-0 md:w-52"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/><input aria-label="Search mentor" value={mentorSearch} onChange={e=>setMentorSearch(e.target.value)} placeholder="Search mentor..." className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-400 pl-9"/></div>
      <select aria-label="Filter by mentor" value={mentorFilter} onChange={e=>setMentorFilter(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-400 md:w-auto md:min-w-56"><option value="ALL">{mentorSearch.trim() || assignmentFilter !== "ALL" ? `All matching mentors (${mentorOptions.length})` : "All mentors"}</option>{mentorOptions.map(m=><option key={m.id} value={m.id}>{m.name || "Mentor"}</option>)}</select>
      <select aria-label="Filter by project assignment" value={assignmentFilter} onChange={e=>changeAssignmentFilter(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-400 md:w-auto"><option value="ALL">All mentors (projects)</option><option value="ASSIGNED">Mentors who assigned projects ({mentors.filter(m=>mentorsWithProjects.has(m.id)).length})</option><option value="NOT_ASSIGNED">Mentors who haven't assigned projects ({mentors.filter(m=>!mentorsWithProjects.has(m.id)).length})</option></select>
      <select aria-label="Sort students" value={sortBy} onChange={e=>setSortBy(e.target.value)} className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-400 md:w-auto"><option value="projects">Most projects first</option><option value="name">Name (A–Z)</option></select>
      <label className="inline-flex items-center gap-2 whitespace-nowrap px-1 text-sm text-slate-700"><input type="checkbox" checked={onlyWithProjects} onChange={e=>setOnlyWithProjects(e.target.checked)} className="h-4 w-4 accent-blue-600"/>Only students with projects</label>
    </div>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-3 py-4 sm:px-5"><h2 className="font-semibold text-slate-900">{onlyWithProjects ? "Students with projects" : "All students"}</h2><p className="mt-1 text-sm text-slate-500">{filtered.length} students match the current filters</p></div>
      {loading ? <div className="p-12 text-center text-sm text-slate-500">Loading students...</div> : filtered.length === 0 ? <div className="p-12 text-center text-sm text-slate-500">No students found for these filters.</div> : <div className="divide-y divide-slate-100">{paged.map(s=><div key={s.id} className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70">
        <div className="min-w-0"><div className="font-semibold text-slate-900">{s.fullName || "Unnamed student"}</div><div className="mt-1 text-sm text-slate-500">{s.registerNumber || "No register number"}{s.email ? ` · ${s.email}` : ""}</div><div className="mt-2 flex items-center gap-2 text-sm text-slate-600"><UserRound size={15}/>{s.mentorName || "Not currently assigned"}</div></div>
        <div className="flex items-center gap-3"><span className="whitespace-nowrap rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700">{s.projectCount || 0} projects</span><button onClick={()=>navigate(`/admin/projects/${encodeURIComponent(s.id)}`)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"><Eye size={16}/> View Projects</button></div>
      </div>)}</div>}
      {!loading && filtered.length > PAGE_SIZE && <div className="border-t border-slate-100 px-3 py-3 sm:px-5"><ListPagination totalItems={filtered.length} currentPage={page} pageSize={PAGE_SIZE} onPageChange={setPage} label="students" /></div>}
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
  </div>;
}

function Stat({icon,label,value}) { return <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 sm:p-4"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">{icon}</div><div><div className="text-xs text-slate-500">{label}</div><div className="text-xl font-bold text-slate-900">{value}</div></div></div>; }
