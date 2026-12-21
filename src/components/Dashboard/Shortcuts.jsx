import { Link } from "react-router-dom";
import { STUDENT_PAGES } from "../layouts/studentNav";

// Pages without their own section on the dashboard.
const PATHS = [
  "/student/documents",
  "/student/internships",
  "/student/projects",
  "/student/research",
  "/student/co-curricular",
  "/student/profile",
];
const PAGES = PATHS.map((path) => STUDENT_PAGES.find((page) => page.path === path));

const Shortcuts = ({ kpis = {} }) => {
  const counts = {
    "/student/documents": kpis.documentCount,
    "/student/internships": kpis.internshipCount,
  };

  return (
    <nav aria-label="Shortcuts" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      {PAGES.map(({ path, title, icon: Icon }) => (
        <Link
          key={path}
          to={path}
          className="flex min-w-0 items-center gap-2.5 rounded-xl border border-line px-3.5 py-3 text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent"
        >
          <Icon size={17} strokeWidth={1.8} className="shrink-0 text-fg-subtle" />
          <span className="truncate">{title}</span>
          {counts[path] != null && (
            <span className="ml-auto text-fg-subtle tabular-nums">{counts[path]}</span>
          )}
        </Link>
      ))}
    </nav>
  );
};

export default Shortcuts;
