import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogOut, Menu, X } from "lucide-react";

import logo from "../../assets/ai-department-logo.webp";
import { logout } from "../../api/auth.api";
import studentProjectsApi from "../../api/studentProjects.api";
import authStorage from "../../utils/storage";
import DepartmentWordmark from "../common/DepartmentWordmark";
import FontSizeSettings from "../common/FontSizeSettings";
import { STUDENT_NAV, STUDENT_PAGES } from "./studentNav";

const PROJECTS_PATH = "/student/projects";

// Every student page mounts its own Sidebar, so the menu position is kept
// outside the component to survive page changes.
let savedScrollTop = 0;

const UnreadBadge = ({ count }) =>
  count > 0 ? (
    <span
      aria-label={`${count} unread project assignments`}
      title={`${count} new project${count === 1 ? "" : "s"}`}
      className="student-badge ml-auto"
    >
      {count > 99 ? "99+" : count}
    </span>
  ) : null;

const Sidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const navRef = useRef(null);

  const [unreadProjects, setUnreadProjects] = useState(0);
  const [mobileOpen, setMobileOpen] = useState(false);

  useLayoutEffect(() => {
    if (navRef.current) navRef.current.scrollTop = savedScrollTop;
  }, []);

  // Unread project count: on page change, on focus and every 30 seconds.
  useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const count = await studentProjectsApi.getUnreadCount();
        if (active) setUnreadProjects(count);
      } catch (error) {
        if (active) console.warn("Could not refresh unread project count:", error);
      }
    };

    refresh();
    const intervalId = window.setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    window.addEventListener("student-projects-read", refresh);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("student-projects-read", refresh);
    };
  }, [location.pathname]);

  // Other parts of the page can open the drawer through these events.
  useEffect(() => {
    const open = () => setMobileOpen(true);
    const toggle = () => setMobileOpen((previous) => !previous);

    window.addEventListener("open-student-mobile-sidebar", open);
    window.addEventListener("toggle-student-mobile-sidebar", toggle);
    return () => {
      window.removeEventListener("open-student-mobile-sidebar", open);
      window.removeEventListener("toggle-student-mobile-sidebar", toggle);
    };
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const onKey = (event) => {
      if (event.key === "Escape") setMobileOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    setMobileOpen(false);
    try {
      await logout();
    } catch (error) {
      console.error("Logout request failed:", error.response?.data?.message || error.message);
    } finally {
      authStorage.clear();
      navigate("/login", { replace: true });
    }
  };

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-[70] bg-black/40 lg:hidden"
        />
      )}

      <aside
        id="student-mobile-sidebar"
        aria-label="Student navigation"
        className={`fixed inset-y-0 left-0 z-[80] flex w-[272px] max-w-[85vw] flex-col border-r border-line bg-surface transition-[transform,visibility] duration-200 ease-out lg:z-50 lg:w-[var(--sidebar-w)] lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full max-lg:invisible"
        }`}
      >
        <div className="flex min-h-20 shrink-0 items-center gap-3 px-5 py-3">
          <img
            src={logo}
            alt="Department of Artificial Intelligence, CHRIST University"
            draggable={false}
            className="h-12 w-12 shrink-0 object-contain"
          />
          <DepartmentWordmark />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="ml-auto flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <nav
          ref={navRef}
          onScroll={(event) => {
            savedScrollTop = event.currentTarget.scrollTop;
          }}
          className="flex-1 overflow-y-auto px-3 pb-4"
        >
          {STUDENT_NAV.map((group) => (
            <div key={group.label || "home"} className="mt-4 first:mt-1">
              {group.label && <p className="mb-1 px-3 text-xs text-fg-subtle">{group.label}</p>}
              {group.items.map(({ title, path, icon: Icon }) => {
                const active = isActive(path);
                return (
                  <NavLink
                    key={path}
                    to={path}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm transition-colors lg:py-[7px] ${
                      active
                        ? "bg-accent-soft font-semibold text-accent"
                        : "font-medium text-fg-muted hover:bg-surface-2 hover:text-fg"
                    }`}
                  >
                    <Icon size={17} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
                    <span className="truncate">{title}</span>
                    {path === PROJECTS_PATH && <UnreadBadge count={unreadProjects} />}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-line p-3">
          <div className="mb-1 flex items-center justify-between gap-2 px-3 text-sm text-fg-muted">
            Font size
            <FontSizeSettings compact />
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium text-fg-muted transition-colors hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={17} strokeWidth={1.8} /> Log out
          </button>
        </div>
      </aside>

      {/* Phone tab bar: the four daily pages, plus everything else. */}
      <div
        role="navigation"
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {STUDENT_PAGES.filter((item) => item.short).map(({ short, path, icon: Icon }) => {
          const active = isActive(path);
          return (
            <NavLink
              key={path}
              to={path}
              className={`flex min-w-0 flex-col items-center gap-1 py-2.5 text-[11px] ${
                active ? "font-semibold text-accent" : "font-medium text-fg-subtle"
              }`}
            >
              <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              {short}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-expanded={mobileOpen}
          aria-controls="student-mobile-sidebar"
          className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-fg-subtle"
        >
          <Menu size={20} strokeWidth={1.8} />
          More
          {unreadProjects > 0 && (
            <span aria-hidden="true" className="absolute right-[calc(50%-16px)] top-2 h-2 w-2 rounded-full bg-[var(--student-now)]" />
          )}
        </button>
      </div>
    </>
  );
};

export default Sidebar;
