import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { Menu, Search } from "lucide-react";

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
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button
        type="button"
        aria-label="Open navigation menu"
        onClick={() => window.dispatchEvent(new Event("mentor-sidebar-toggle"))}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-fg-muted hover:bg-surface-2 lg:hidden"
      >
        <Menu size={20} />
      </button>

      <h1 className="min-w-0 truncate font-display text-xl font-bold text-navy sm:text-2xl">{title}</h1>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          aria-label="Search (Ctrl+K)"
          className="flex h-9 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-fg-subtle transition hover:border-fg-subtle/40 hover:text-fg-muted sm:w-64"
        >
          <Search size={16} />
          <span className="hidden flex-1 text-left sm:inline">Search…</span>
          <kbd className="hidden rounded border border-line px-1.5 text-[10px] sm:inline">Ctrl K</kbd>
        </button>
        <ThemeToggle />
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
