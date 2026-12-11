
import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate, useParams } from "react-router-dom";
import { CalendarPlus, ChevronDown, MessageSquare } from "lucide-react";
import api from "../../../../api/axios";

/* ==========================================================
   STUDENT PROFILE TABS
========================================================== */

const StudentTabs = () => {
  const { id, mentorId, studentId } = useParams();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef(null);

  useEffect(() => {
    if (!moreOpen) return undefined;
    const close = (event) => {
      if (moreRef.current && !moreRef.current.contains(event.target)) setMoreOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [moreOpen]);

  /* ========================================================
     ROUTE CONFIGURATION
  ======================================================== */

  const isAdminRoute = location.pathname.startsWith("/admin/");

  const resolvedStudentId = isAdminRoute
    ? studentId || id
    : id;

  const basePath = isAdminRoute
    ? mentorId && studentId
      ? `/admin/mentor/${mentorId}/student/${studentId}`
      : `/admin/overview/students/${resolvedStudentId}`
    : `/mentor/students/${resolvedStudentId}`;

  /* ========================================================
     TAB CONFIGURATION
  ======================================================== */

  const tabs = [
    { name: "Overview", path: "overview" },
    { name: "Academics", path: "academics" },
    { name: "Attendance", path: "attendance" },
    { name: "Internships", path: "internships" },
    { name: "Research", path: "research" },
    { name: "Co-Curricular", path: "co-curricular" },
    { name: "Extra Curricular", path: "extra-curricular" },
    { name: "Awards & Achievements", path: "awards-achievements" },
    { name: "Documents", path: "documents" },
    { name: "Certificates", path: "certificates" },
  ];

  /* ========================================================
     ROUTE MATCHING
  ======================================================== */

  const normalizePath = (path) =>
    path.replace(/\/+$/, "") || "/";

  const currentPath = normalizePath(location.pathname);

  // Five most-used sections stay visible; the rest go under "More".
  const primary = tabs.slice(0, 5);
  const secondary = tabs.slice(5);
  const isActiveTab = (tab) => {
    const target = normalizePath(`${basePath}/${tab.path}`);
    return currentPath === target || currentPath.startsWith(`${target}/`);
  };
  const activeSecondary = secondary.find(isActiveTab);

  const pill = (active) =>
    `whitespace-nowrap rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
      active ? "bg-accent-soft text-accent" : "text-fg-muted hover:bg-surface-2 hover:text-fg"
    }`;

  return (
    <div className="space-y-3">
      {!isAdminRoute && <StudentHeaderBand studentId={resolvedStudentId} />}

      <nav aria-label="Student profile sections" className="flex items-center gap-1 overflow-x-auto rounded-xl border border-line bg-surface p-1">
        {primary.map((tab) => (
          <NavLink key={tab.path} to={`${basePath}/${tab.path}`} end aria-current={isActiveTab(tab) ? "page" : undefined} className={pill(isActiveTab(tab))}>
            {tab.name}
          </NavLink>
        ))}

        <div className="relative ml-auto shrink-0" ref={moreRef}>
          <button type="button" aria-haspopup="menu" aria-expanded={moreOpen} onClick={() => setMoreOpen((v) => !v)} className={`${pill(Boolean(activeSecondary))} inline-flex items-center gap-1`}>
            {activeSecondary ? activeSecondary.name : "More"} <ChevronDown size={14} />
          </button>
          {moreOpen && (
            <div role="menu" className="fixed z-30 mt-1 w-56 rounded-xl border border-line bg-surface p-1.5 shadow-xl" style={{ right: 32 }}>
              {secondary.map((tab) => (
                <NavLink key={tab.path} to={`${basePath}/${tab.path}`} end role="menuitem" onClick={() => setMoreOpen(false)} className={`block ${pill(isActiveTab(tab))}`}>
                  {tab.name}
                </NavLink>
              ))}
            </div>
          )}
        </div>
      </nav>
    </div>
  );
};

/* Mentor-only header band: who this student is, at a glance. */
const StudentHeaderBand = ({ studentId }) => {
  const navigate = useNavigate();
  const [student, setStudent] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get("/mentor/students")
      .then((response) => {
        const payload = response.data?.data;
        const list = Array.isArray(payload) ? payload : payload?.students || [];
        if (active) setStudent(list.find((item) => String(item.studentId) === String(studentId)) || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [studentId]);

  if (!student) return null;

  const stat = (label, value) => (
    <div className="min-w-[84px]">
      <div className="text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{label}</div>
      <div className="mt-0.5 text-base font-semibold tabular-nums text-fg">{value}</div>
    </div>
  );

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:p-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-lg font-semibold text-accent">
          {student.profileImage ? <img src={student.profileImage} alt="" className="h-full w-full object-cover" /> : String(student.name || "?").charAt(0)}
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-bold text-navy">{student.name}</h2>
          <p className="truncate text-sm text-fg-muted">
            {[student.registerNumber, student.programme].filter(Boolean).join(" · ")}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-6">
        {stat("CGPA", student.currentCGPA != null && student.currentCGPA !== "" ? Number(student.currentCGPA).toFixed(2) : "—")}
        {stat("Semester", student.semester ?? "—")}
        {stat("Status", String(student.status || "—").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()))}
        <div className="flex gap-2">
          <button type="button" onClick={() => navigate("/mentor/discussions")} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-fg hover:bg-surface-2">
            <MessageSquare size={15} /> Message
          </button>
          <button type="button" onClick={() => navigate("/mentor/meetings")} className="inline-flex items-center gap-1.5 rounded-lg bg-accent-solid px-3 py-2 text-sm font-semibold text-white hover:bg-accent-solid-hover">
            <CalendarPlus size={15} /> Schedule
          </button>
        </div>
      </div>
    </section>
  );
};

export default StudentTabs;
