import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  User,
  LogOut,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Monitor,
  ChevronUp,
} from "lucide-react";

import logo from "../../assets/ai-department-logo.webp";
import { getMentorProfile } from "../../api/profile.api";
import authStorage from "../../utils/storage";
import { useTheme } from "../../utils/theme";
import DepartmentWordmark from "../common/DepartmentWordmark";
import { MENTOR_NAV } from "./mentorNav";


const COLLAPSE_KEY = "mentorSidebarCollapsed";

const readCollapsed = () => {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === "true";
  } catch {
    return false;
  }
};

const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

const MentorSidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { preference, setPreference } = useTheme();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mentorName, setMentorName] = useState("");
  const menuRef = useRef(null);

  // Profile name for the avatar menu.
  useEffect(() => {
    let active = true;
    getMentorProfile()
      .then((response) => {
        if (!active) return;
        const record = response?.profile;
        setMentorName(record?.fullName || record?.name || "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Shell-wide layout state (sidebar width variable + phone bottom bar padding).
  useEffect(() => {
    document.documentElement.classList.toggle("sidebar-collapsed", collapsed);
    try {
      localStorage.setItem(COLLAPSE_KEY, String(collapsed));
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    document.body.classList.add("mentor-shell");
    return () => document.body.classList.remove("mentor-shell");
  }, []);

  // Header hamburger opens the full menu on small screens.
  useEffect(() => {
    const toggle = () => setMobileOpen((previous) => !previous);
    const onKey = (event) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        setMenuOpen(false);
      }
    };
    const onClick = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setMenuOpen(false);
    };
    window.addEventListener("mentor-sidebar-toggle", toggle);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("mentor-sidebar-toggle", toggle);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const user = JSON.parse(authStorage.getItem("user") || "{}");
  const userName = mentorName || user?.fullName || user?.name || user?.username || "Mentor";
  const initial = userName.charAt(0).toUpperCase();

  const handleLogout = () => {
    authStorage.removeItem("accessToken");
    authStorage.removeItem("user");
    authStorage.removeItem("userRole");
    authStorage.removeItem("isAuthenticated");
    navigate("/login", { replace: true });
  };

  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const compact = collapsed && !mobileOpen;

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-line bg-surface transition-[transform,width] duration-200 ease-out lg:w-[var(--sidebar-w)] lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Brand */}
        <div className={`relative flex h-20 shrink-0 items-center gap-3 ${compact ? "justify-center px-2" : "px-5"}`}>
          <img
            src={logo}
            alt="Department of Artificial Intelligence, CHRIST University"
            draggable={false}
            className={`shrink-0 object-contain ${compact ? "h-11 w-11" : "h-14 w-14"}`}
          />
          {!compact && <DepartmentWordmark />}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3" aria-label="Mentor navigation">
          {MENTOR_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);

            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                title={compact ? item.title : undefined}
                aria-current={active ? "page" : undefined}
                className={`group relative flex items-center gap-3 rounded-lg py-2.5 text-sm font-medium transition-colors ${
                  compact ? "justify-center px-0" : "px-3"
                } ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-fg-muted hover:bg-surface-2 hover:text-fg"
                }`}
              >
                {active && (
                  <span aria-hidden="true" className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-gold" />
                )}
                <Icon size={18} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
                {!compact && <span className="truncate">{item.title}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Collapse (desktop) */}
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className={`mx-3 mb-2 hidden items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-fg-subtle hover:bg-surface-2 hover:text-fg lg:flex ${compact ? "justify-center" : ""}`}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          {!compact && "Collapse"}
        </button>

        {/* Avatar menu */}
        <div ref={menuRef} className="relative border-t border-line p-3">
          {menuOpen && (
            <div
              role="menu"
              className={`absolute bottom-full mb-2 w-60 overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-xl ${compact ? "left-2" : "left-3 right-3 w-auto"}`}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  navigate("/mentor/profile");
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-fg hover:bg-surface-2"
              >
                <User size={16} /> Profile
              </button>

              <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">Theme</div>
              <div className="grid grid-cols-3 gap-1 px-1.5 pb-1.5" role="group" aria-label="Theme">
                {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={preference === value}
                    onClick={() => setPreference(value)}
                    className={`flex flex-col items-center gap-1 rounded-lg py-2 text-[11px] font-medium ${
                      preference === value ? "bg-accent-soft text-accent" : "text-fg-muted hover:bg-surface-2"
                    }`}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
              </div>

              <div className="my-1 h-px bg-line" />
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <LogOut size={16} /> Log out
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Open account menu"
            className={`flex w-full items-center gap-3 rounded-lg p-1.5 text-left hover:bg-surface-2 ${compact ? "justify-center" : ""}`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-solid text-sm font-semibold text-white">
              {initial}
            </span>
            {!compact && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-fg">{userName}</span>
                  <span className="block text-xs text-fg-subtle">Mentor</span>
                </span>
                <ChevronUp size={16} className={`text-fg-subtle transition ${menuOpen ? "" : "rotate-180"}`} />
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Phone bottom tab bar */}
      <nav
        aria-label="Mentor quick navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {MENTOR_NAV.filter((item) => item.short).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <NavLink
              key={item.path}
              to={item.path}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-0.5 py-2.5 text-[10.5px] font-medium ${active ? "text-accent" : "text-fg-subtle"}`}
            >
              <Icon size={20} strokeWidth={active ? 2.2 : 1.8} />
              {item.short}
            </NavLink>
          );
        })}
      </nav>
    </>
  );
};

export default MentorSidebar;
