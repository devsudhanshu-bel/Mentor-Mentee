import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, LayoutGrid, List } from "lucide-react";

import MentorSidebar from "../../../components/layouts/MentorSidebar";
import MentorHeader from "../../../components/layouts/MentorHeader";

// Mentor Dashboard components

// Students components
import StudentFilters from "../../../components/Mentors/Students/List/StudentFilters";
import StudentGridHeader from "../../../components/Mentors/Students/List/StudentGridHeader";
import StudentCard from "../../../components/Mentors/Students/List/StudentCard";
import StudentTable from "../../../components/Mentors/Students/List/StudentTable";
import { Stagger, StaggerItem } from "../../../components/common/Motion";

import api from "../../../api/axios";

const STUDENTS_PER_PAGE = 9;

const Students = () => {
  // ==========================================================
  // STUDENTS
  // ==========================================================

  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ==========================================================
  // FILTERS
  // ==========================================================

  const [searchTerm, setSearchTerm] = useState("");
  const [programme, setProgramme] = useState("");
  const [semester, setSemester] = useState("");
  const [status, setStatus] = useState("");

  // ==========================================================
  // SORT AND PAGINATION
  // ==========================================================

  const [sortBy, setSortBy] = useState("name-asc");
  // Grid or table view, remembered between visits.
  const [view, setView] = useState(() => {
    try {
      return localStorage.getItem("mentorStudentsView") || "grid";
    } catch {
      return "grid";
    }
  });
  const changeView = (next) => {
    setView(next);
    try {
      localStorage.setItem("mentorStudentsView", next);
    } catch {
      /* ignore */
    }
  };
  const [currentPage, setCurrentPage] = useState(1);

  // ==========================================================
  // FETCH MY STUDENTS
  // ==========================================================

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/mentor/students");
      const studentList = response.data?.data?.students || [];

      setStudents(studentList);
    } catch (err) {
      console.error("Failed to fetch mentor students:", err);

      setError(
        err.response?.data?.message || "Unable to load your students.",
      );

      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // ==========================================================
  // INITIAL LOAD
  // ==========================================================

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // ==========================================================
  // FILTER + SORT STUDENTS
  // ==========================================================

  const filteredStudents = useMemo(() => {
    let result = [...students];

    // SEARCH

    const search = searchTerm.trim().toLowerCase();

    if (search) {
      result = result.filter((student) => {
        const name = student.name?.toLowerCase() || "";
        const registerNumber =
          student.registerNumber?.toLowerCase() || "";

        return (
          name.includes(search) ||
          registerNumber.includes(search)
        );
      });
    }

    // PROGRAMME

    if (programme) {
      result = result.filter(
        (student) =>
          student.programme?.toLowerCase() === programme.toLowerCase(),
      );
    }

    // SEMESTER

    if (semester) {
      result = result.filter(
        (student) =>
          String(student.semester) === String(semester),
      );
    }

    // STATUS

    if (status) {
      result = result.filter(
        (student) => student.status === status,
      );
    }

    // SORT

    result.sort((a, b) => {
      switch (sortBy) {
        case "name-desc":
          return (b.name || "").localeCompare(a.name || "");

        case "cgpa-high":
          return (
            (Number(b.currentCGPA) || 0) -
            (Number(a.currentCGPA) || 0)
          );

        case "cgpa-low":
          return (
            (Number(a.currentCGPA) || 0) -
            (Number(b.currentCGPA) || 0)
          );

        case "assigned-newest":
          return (
            new Date(b.assignedAt || 0) -
            new Date(a.assignedAt || 0)
          );

        case "assigned-oldest":
          return (
            new Date(a.assignedAt || 0) -
            new Date(b.assignedAt || 0)
          );

        case "name-asc":
        default:
          return (a.name || "").localeCompare(b.name || "");
      }
    });

    return result;
  }, [
    students,
    searchTerm,
    programme,
    semester,
    status,
    sortBy,
  ]);

  // Return to page one when the filter or sort changes.
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, programme, semester, status, sortBy]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / STUDENTS_PER_PAGE),
  );

  // Keep the displayed page valid if the filtered result count changes.
  const displayedPage = Math.min(currentPage, totalPages);
  const firstStudentIndex = (displayedPage - 1) * STUDENTS_PER_PAGE;

  const currentStudents = filteredStudents.slice(
    firstStudentIndex,
    firstStudentIndex + STUDENTS_PER_PAGE,
  );

  const firstItem =
    filteredStudents.length === 0 ? 0 : firstStudentIndex + 1;

  const lastItem = Math.min(
    firstStudentIndex + STUDENTS_PER_PAGE,
    filteredStudents.length,
  );

  // ==========================================================
  // RESET FILTERS
  // ==========================================================

  const handleResetFilters = () => {
    setSearchTerm("");
    setProgramme("");
    setSemester("");
    setStatus("");
    setSortBy("name-asc");
    setCurrentPage(1);
  };

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-clip bg-bg">
      {/* Sidebar */}

      <MentorSidebar />

      {/* Main Content */}

      <div className="ml-0 min-h-screen min-w-0 w-full lg:ml-[var(--sidebar-w)] lg:w-[calc(100%-var(--sidebar-w))]">
        <MentorHeader />

        <main className="mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-4 sm:p-6 lg:p-8">
          {/* My Students (dashboard widgets now live on /mentor/dashboard) */}

          <section id="my-students" className="min-w-0 space-y-4">
            {/* Students Heading */}

            <div className="flex min-w-0 flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm text-fg-muted">
                  Manage and track the progress of your assigned mentees.
                </p>
              </div>

              <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="View">
                <button type="button" aria-pressed={view === "grid"} title="Grid view" aria-label="Grid view" onClick={() => changeView("grid")} className={`rounded-md p-1.5 ${view === "grid" ? "bg-accent-soft text-accent" : "text-fg-subtle hover:text-fg"}`}><LayoutGrid size={16} /></button>
                <button type="button" aria-pressed={view === "table"} title="Table view" aria-label="Table view" onClick={() => changeView("table")} className={`rounded-md p-1.5 ${view === "table" ? "bg-accent-soft text-accent" : "text-fg-subtle hover:text-fg"}`}><List size={16} /></button>
              </div>
              <span className="inline-flex w-fit items-center rounded-full bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent">
                {loading
                  ? "Loading students..."
                  : `${filteredStudents.length} ${filteredStudents.length === 1
                    ? "student"
                    : "students"
                  } shown`}
              </span>
              </div>
            </div>

            {/* Student Filters */}

            <StudentFilters
              searchTerm={searchTerm}
              programme={programme}
              semester={semester}
              status={status}
              onSearchChange={setSearchTerm}
              onProgrammeChange={setProgramme}
              onSemesterChange={setSemester}
              onStatusChange={setStatus}
              onReset={handleResetFilters}
            />

            {/* Student Grid Header */}

            <StudentGridHeader
              totalStudents={filteredStudents.length}
              sortBy={sortBy}
              onSortChange={setSortBy}
            />

            {/* Loading State */}

            {loading && (
              <section className="flex min-h-[250px] min-w-0 items-center justify-center rounded-2xl border border-slate-200 bg-surface px-3 sm:px-5">
                <div className="text-center">
                  <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600" />

                  <p className="text-sm font-medium text-slate-600">
                    Loading your students...
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Please wait a moment.
                  </p>
                </div>
              </section>
            )}

            {/* Error State */}

            {!loading && error && (
              <section className="flex min-h-[250px] min-w-0 items-center justify-center rounded-2xl border border-red-100 bg-surface px-4 sm:px-5">
                <div className="text-center">
                  <h3 className="text-base font-semibold text-red-600">
                    Unable to load students
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {error}
                  </p>

                  <button
                    type="button"
                    onClick={fetchStudents}
                    className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    Try Again
                  </button>
                </div>
              </section>
            )}

            {/* Empty State */}

            {!loading &&
              !error &&
              filteredStudents.length === 0 && (
                <section className="flex min-h-[250px] min-w-0 items-center justify-center rounded-2xl border border-slate-200 bg-surface px-4 sm:px-5">
                  <div className="text-center">
                    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-slate-400"
                      >
                        <path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="10" cy="7" r="4" />
                        <path d="M20 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </div>

                    <h3 className="text-base font-semibold text-slate-800">
                      {students.length === 0
                        ? "No Students Assigned"
                        : "No Students Found"}
                    </h3>

                    <p className="mt-2 text-sm text-slate-500">
                      {students.length === 0
                        ? "You currently don't have any active mentees assigned to you."
                        : "Try adjusting your search or filters to find a student."}
                    </p>

                    {students.length > 0 && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-4 rounded-lg border border-blue-200 px-4 py-2 text-sm font-semibold text-accent transition hover:bg-blue-50"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                </section>
              )}

            {/* Student Cards */}

            {!loading &&
              !error &&
              filteredStudents.length > 0 && (
                view === "table" ? (
                  <StudentTable students={currentStudents} />
                ) : (
                <Stagger key={`${currentPage}-${view}`} className="grid min-w-0 grid-cols-1 items-stretch gap-3 sm:gap-4 md:grid-cols-2 xl:grid-cols-3" gap={0.04}>
                  {currentStudents.map((student) => (
                    <StaggerItem key={student.assignmentId} className="h-full">
                      <StudentCard student={student} />
                    </StaggerItem>
                  ))}
                </Stagger>
                )
              )}

            {/* Pagination */}

            {!loading &&
              !error &&
              filteredStudents.length > 0 && (
                <nav
                  aria-label="Student pagination"
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-surface px-4 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <p className="text-[12px] text-slate-500">
                    Showing{" "}
                    <span className="font-semibold text-slate-700">
                      {firstItem}
                    </span>{" "}
                    to{" "}
                    <span className="font-semibold text-slate-700">
                      {lastItem}
                    </span>{" "}
                    of{" "}
                    <span className="font-semibold text-accent">
                      {filteredStudents.length}
                    </span>{" "}
                    students
                  </p>

                  <div className="flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) => Math.max(1, page - 1))
                      }
                      disabled={displayedPage === 1}
                      aria-label="Previous page"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft size={15} />
                    </button>

                    {Array.from(
                      { length: totalPages },
                      (_, index) => index + 1,
                    ).map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setCurrentPage(page)}
                        aria-label={`Go to page ${page}`}
                        aria-current={
                          displayedPage === page ? "page" : undefined
                        }
                        className={`h-8 w-8 rounded-lg text-[12px] font-medium transition ${displayedPage === page
                          ? "bg-blue-600 font-semibold text-white"
                          : "border border-slate-300 text-slate-600 hover:bg-slate-100"
                          }`}
                      >
                        {page}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((page) =>
                          Math.min(totalPages, page + 1),
                        )
                      }
                      disabled={displayedPage === totalPages}
                      aria-label="Next page"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>

                  <span className="text-center text-[12px] text-slate-500 sm:text-right">
                    {STUDENTS_PER_PAGE} students per page
                  </span>
                </nav>
              )}
          </section>
        </main>
      </div>
    </div>
  );
};

export default Students;