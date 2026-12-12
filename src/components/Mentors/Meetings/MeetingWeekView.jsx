import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const DAY_MS = 86400000;

const startOfWeek = (offset) => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7) + offset * 7);
  return date;
};

const tone = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "IN_PROGRESS":
      return "border-l-amber-500 bg-amber-50 text-amber-900";
    case "COMPLETED":
      return "border-l-emerald-500 bg-emerald-50 text-emerald-900";
    case "CANCELLED":
    case "NO_SHOW":
      return "border-l-slate-400 bg-slate-100 text-slate-500 line-through";
    default:
      return "border-l-blue-600 bg-blue-50 text-blue-900";
  }
};

/** Monday–Sunday calendar of meetings; click a block to open it. */
const MeetingWeekView = ({ meetings = [], getStart, onOpen }) => {
  const [offset, setOffset] = useState(0);
  const start = startOfWeek(offset);
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * DAY_MS));
  const todayKey = new Date().toDateString();

  const byDay = days.map((day) =>
    meetings
      .filter((meeting) => {
        const at = new Date(getStart(meeting));
        return !Number.isNaN(at.getTime()) && at.toDateString() === day.toDateString();
      })
      .sort((a, b) => new Date(getStart(a)) - new Date(getStart(b)))
  );

  const label = `${days[0].toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <section className="no-lift rounded-xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div className="text-sm font-semibold text-fg">{label}</div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous week" onClick={() => setOffset((v) => v - 1)} className="rounded-md p-1.5 text-fg-muted hover:bg-surface-2"><ChevronLeft size={16} /></button>
          <button type="button" onClick={() => setOffset(0)} className="rounded-md px-2.5 py-1 text-xs font-medium text-fg-muted hover:bg-surface-2">Today</button>
          <button type="button" aria-label="Next week" onClick={() => setOffset((v) => v + 1)} className="rounded-md p-1.5 text-fg-muted hover:bg-surface-2"><ChevronRight size={16} /></button>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-7 sm:divide-x sm:divide-y-0">
        {days.map((day, i) => {
          const isToday = day.toDateString() === todayKey;
          return (
            <div key={day.toISOString()} className="min-h-[120px] p-2 sm:min-h-[340px]">
              <div className={`mb-2 flex items-baseline gap-1.5 px-1 text-xs ${isToday ? "text-accent" : "text-fg-subtle"}`}>
                <span className="font-semibold uppercase tracking-wider">{day.toLocaleDateString("en-IN", { weekday: "short" })}</span>
                <span className={`tabular-nums ${isToday ? "rounded-full bg-accent-solid px-1.5 font-semibold text-white" : ""}`}>{day.getDate()}</span>
              </div>
              <div className="space-y-1.5">
                {byDay[i].map((meeting) => {
                  const at = new Date(getStart(meeting));
                  return (
                    <button
                      key={meeting.id ?? `${i}-${at.getTime()}`}
                      type="button"
                      onClick={() => onOpen(meeting)}
                      className={`w-full rounded-md border-l-[3px] px-2 py-1.5 text-left text-xs transition hover:brightness-95 ${tone(meeting.status)}`}
                    >
                      <div className="font-semibold tabular-nums">{at.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</div>
                      <div className="truncate">{meeting.title || meeting.students?.fullName || "Meeting"}</div>
                    </button>
                  );
                })}
                {byDay[i].length === 0 && <div className="hidden px-1 text-[11px] text-fg-subtle/70 sm:block">—</div>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default MeetingWeekView;
