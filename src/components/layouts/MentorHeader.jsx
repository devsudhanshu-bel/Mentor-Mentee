import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { Menu, Search } from "lucide-react";

import universityLogo from "../../assets/logo.png";
import ThemeToggle from "../common/ThemeToggle";
import CommandPalette from "./CommandPalette";
import { BackToTop, ScrollProgress } from "../common/Motion";

// Page title from the route (serif display title on the left of the top bar).
const TITLES = [
  [/^\/mentor\/dashboard/, "Dashboard"],
  [/^\/mentor\/students\/[^/]+/, "Student profile"],
  [/^\/mentor\/students/, "My Students"],
  [/^\/mentor\/meetings/, "Meetings"],
  [/^\/mentor\/discussions/, "Discussions"],
  [/^\/mentor\/projects/, "Projects"],
  [/^\/mentor\/profile/, "Profile"],
];

const MentorHeader = () => {
  const { pathname } = useLocation();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const title = TITLES.find(([pattern]) => pattern.test(pathname))?.[1] || "Mentor";

  // Ctrl+K / Cmd+K opens the command palette from anywhere.
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="sticky top-0 z-30 grid h-24 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur-md sm:px-6 md:grid-cols-[minmax(0,1fr)_minmax(0,40rem)_minmax(0,1fr)] lg:px-8">
      {/* Left: menu (small screens) + page title */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={() => window.dispatchEvent(new Event("mentor-sidebar-toggle"))}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 lg:hidden"
        >
          <Menu size={20} />
        </button>
        <h1 className="min-w-0 truncate font-display text-2xl font-bold text-navy sm:text-3xl">{title}</h1>
      </div>

      {/* Centre: search */}
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        aria-label="Search (Ctrl+K)"
        className="hidden h-14 w-full items-center gap-3.5 rounded-2xl border border-line bg-surface px-5 text-base text-fg-subtle shadow-[var(--app-shadow)] transition hover:border-fg-subtle/40 hover:text-fg-muted md:flex"
      >
        <Search size={22} />
        <span className="flex-1 truncate text-left">Search students, meetings or pages…</span>
        <kbd className="rounded-md border border-line px-2.5 py-1 text-xs">Ctrl K</kbd>
      </button>

      {/* Right: theme + university logo */}
      <div className="flex items-center justify-end gap-1.5 sm:gap-3">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label="Search"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 md:hidden"
        >
          <Search size={19} />
        </button>
        <ThemeToggle />
        {/* White plate in dark mode keeps the blue lettering readable. */}
        <img
          src={universityLogo}
          alt="CHRIST University"
          draggable={false}
          className="h-11 w-auto shrink-0 object-contain sm:h-16 dark:rounded-lg dark:bg-white dark:px-2 dark:py-1"
        />
      </div>

      {/* Rendered at <body>: the header's backdrop blur would otherwise trap
          fixed-position overlays inside the header strip. */}
      {createPortal(
        <>
          {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
          <ScrollProgress />
          <BackToTop />
        </>,
        document.body
      )}
    </header>
  );
};

export default MentorHeader;
