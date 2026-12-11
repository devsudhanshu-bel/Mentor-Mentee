import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Users, CalendarDays, CornerDownLeft } from "lucide-react";

import api from "../../api/axios";
import authStorage from "../../utils/storage";
import { MENTOR_NAV } from "./mentorNav";

// Students/meetings are loaded only when the palette opens, cached 60 s per
// login token (same rule as the old header search).
const CACHE_MS = 60_000;
let cache = null;

const loadIndex = async () => {
  const token = authStorage.getAccessToken() || "";
  if (cache && cache.token === token && Date.now() - cache.at < CACHE_MS) return cache.promise;

  const promise = Promise.all([api.get("/mentor/students"), api.get("/mentor/meetings")]).then(
    ([studentsResult, meetingsResult]) => {
      const sp = studentsResult.data?.data;
      const mp = meetingsResult.data?.data;
      return {
        students: Array.isArray(sp) ? sp : sp?.students || [],
        meetings: Array.isArray(mp) ? mp : mp?.meetings || [],
      };
    }
  );
  cache = { token, at: Date.now(), promise: promise.catch((error) => { cache = null; throw error; }) };
  return cache.promise;
};

const matches = (text, query) => String(text || "").toLowerCase().includes(query);

const CommandPalette = ({ onClose }) => {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(null); // null while loading
  const loading = index === null;
  const [active, setActive] = useState(0);

  // Mounted fresh each time it opens (see MentorHeader), so state starts clean.
  useEffect(() => {
    let cancelled = false;
    loadIndex()
      .then((data) => !cancelled && setIndex(data))
      .catch(() => !cancelled && setIndex({ students: [], meetings: [] }));
    const id = setTimeout(() => inputRef.current?.focus(), 10);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, []);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages = MENTOR_NAV.filter((item) => !q || matches(item.title, q)).map((item) => ({
      key: `page-${item.path}`,
      group: "Pages",
      icon: item.icon,
      label: item.title,
      run: () => navigate(item.path),
    }));
    if (!q) return pages;

    const students = (index?.students || [])
      .filter((s) => matches(s.name || s.fullName, q) || matches(s.registerNumber, q))
      .slice(0, 6)
      .map((s) => ({
        key: `student-${s.studentId || s.id}`,
        group: "Students",
        icon: Users,
        label: s.name || s.fullName || "Student",
        hint: s.registerNumber,
        run: () => navigate(`/mentor/students/${encodeURIComponent(s.studentId || s.id)}/overview`),
      }));

    const meetings = (index?.meetings || [])
      .filter((m) => matches(m.title, q) || matches(m.students?.fullName, q))
      .slice(0, 6)
      .map((m) => ({
        key: `meeting-${m.id}`,
        group: "Meetings",
        icon: CalendarDays,
        label: m.title || "Meeting",
        hint: m.startAt ? new Date(m.startAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "",
        run: () => navigate("/mentor/meetings", { state: { meetingId: m.id } }),
      }));

    return [...students, ...meetings, ...pages];
  }, [query, index, navigate]).map((item, i, list) => ({ ...item, header: i === 0 || list[i - 1].group !== item.group ? item.group : null }));


  const choose = (item) => {
    onClose();
    item?.run();
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((value) => Math.min(value + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((value) => Math.max(value - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[active]);
    } else if (event.key === "Escape") {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9000] flex items-start justify-center bg-ink/40 px-4 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label="Search" className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search size={18} className="text-fg-subtle" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search students, meetings or pages…"
            aria-label="Search students, meetings or pages"
            className="h-14 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-subtle"
          />
          <kbd className="rounded-md border border-line px-1.5 py-0.5 text-[11px] text-fg-subtle">Esc</kbd>
        </div>

        <ul className="max-h-[50vh] overflow-y-auto p-2" role="listbox">
          {loading && query && <li className="px-3 py-6 text-center text-sm text-fg-subtle">Searching…</li>}
          {!loading && results.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-fg-subtle">No matches for “{query}”.</li>
          )}
          {results.map((item, i) => {
            const Icon = item.icon;
            const header = item.header;
            return (
              <li key={item.key} role="presentation">
                {header && <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">{header}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(item)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm ${i === active ? "bg-accent-soft text-accent" : "text-fg"}`}
                >
                  <Icon size={16} className="shrink-0 opacity-80" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint && <span className="text-xs text-fg-subtle">{item.hint}</span>}
                  {i === active && <CornerDownLeft size={14} className="opacity-60" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export default CommandPalette;
