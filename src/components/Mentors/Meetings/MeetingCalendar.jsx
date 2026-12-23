import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_PER_DAY = 2;

const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (value, days) => {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date;
};

// Weeks start on Monday, like the rest of the Meetings page.
const startOfWeek = (value) => {
  const date = startOfDay(value);
  return addDays(date, -((date.getDay() + 6) % 7));
};

const dayKey = (value) => value.toDateString();

const statusOf = (meeting) => String(meeting?.status || "").trim().toUpperCase();
const isClosed = (status) => ["CANCELLED", "CANCELED", "NO_SHOW"].includes(status);

const STYLES = {
  IN_PROGRESS: { block: "border-l-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100", dot: "bg-amber-500" },
  COMPLETED: { block: "border-l-emerald-500 bg-emerald-50 text-emerald-900 hover:bg-emerald-100", dot: "bg-emerald-500" },
  CLOSED: { block: "border-l-slate-400 bg-slate-100 text-slate-500 line-through hover:bg-slate-200", dot: "bg-slate-400" },
  SCHEDULED: { block: "border-l-blue-600 bg-blue-50 text-blue-900 hover:bg-blue-100", dot: "bg-blue-600" },
};

const LEGEND = [
  ["SCHEDULED", "Scheduled"],
  ["IN_PROGRESS", "In progress"],
  ["COMPLETED", "Completed"],
  ["CLOSED", "Cancelled / no show"],
];

const formatTime = (date) =>
  date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

// A group's records are one per student: summarise them as one status.
const groupStatus = (members) => {
  const statuses = members.map(statusOf);
  if (statuses.includes("IN_PROGRESS")) return "IN_PROGRESS";
  if (statuses.every(isClosed)) return "CLOSED";
  if (statuses.every((status) => status === "COMPLETED" || isClosed(status))) return "COMPLETED";
  return "SCHEDULED";
};

const buildEvents = (meetings, getStart, getDetail) => {
  const groups = new Map();

  for (const meeting of meetings) {
    const start = new Date(getStart(meeting) || NaN);
    if (Number.isNaN(start.getTime())) continue;

    const groupId = meeting.groupId ?? meeting.rawMeeting?.groupId;
    const key = groupId ? `group-${groupId}-${start.getTime()}` : `meeting-${meeting.id ?? groups.size}`;

    if (groups.has(key)) groups.get(key).members.push(meeting);
    else groups.set(key, { key, start, isGroup: Boolean(groupId), members: [meeting] });
  }

  return [...groups.values()]
    .map((event) => {
      const meeting = event.members[0];
      const student =
        meeting.students?.fullName || meeting.student?.fullName || meeting.studentName || "";

      return {
        ...event,
        meeting,
        status: groupStatus(event.members),
        title: meeting.title || "Meeting",
        detail: getDetail
          ? getDetail(meeting)
          : event.isGroup ? `${event.members.length} students` : student,
      };
    })
    .sort((a, b) => a.start - b.start);
};

const EventBlock = ({ event, compact = false, onOpen }) => (
  <button
    type="button"
    onClick={() => onOpen(event.meeting)}
    title={[formatTime(event.start), event.title, event.detail].filter(Boolean).join(" · ")}
    className={`block w-full min-w-0 rounded-md border-l-[3px] text-left text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
      compact ? "truncate px-1.5 py-1" : "px-2 py-1.5"
    } ${STYLES[event.status].block}`}
  >
    {compact ? (
      <>
        <span className="font-semibold tabular-nums">{formatTime(event.start)}</span> {event.title}
      </>
    ) : (
      <>
        <span className="block font-semibold tabular-nums">{formatTime(event.start)}</span>
        <span className="block break-words">{event.title}</span>
        {event.detail && (
          <span className="mt-0.5 flex items-center gap-1 text-[11px] opacity-75">
            {event.isGroup && <Users size={11} className="shrink-0" />}
            <span className="truncate">{event.detail}</span>
          </span>
        )}
      </>
    )}
  </button>
);

/**
 * Week / Month calendar of a mentor's or student's meetings.
 * getDetail (optional) replaces the student name shown under each title.
 * Clicking a meeting opens its details; clicking a day in the month view
 * opens that week.
 */
const MeetingCalendar = ({ meetings = [], view = "week", onViewChange, getStart, getDetail, onOpen }) => {
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const isMonth = view === "month";

  const eventsByDay = useMemo(() => {
    const map = new Map();
    for (const event of buildEvents(meetings, getStart, getDetail)) {
      const key = dayKey(event.start);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    }
    return map;
  }, [meetings, getStart, getDetail]);

  const firstOfMonth = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = startOfWeek(isMonth ? firstOfMonth : cursor);
  const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const leadingDays = (firstOfMonth.getDay() + 6) % 7;
  const dayCount = isMonth ? Math.ceil((leadingDays + daysInMonth) / 7) * 7 : 7;
  const days = Array.from({ length: dayCount }, (_, index) => addDays(gridStart, index));
  const todayKey = dayKey(new Date());

  const label = isMonth
    ? cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
    : `${days[0].toLocaleDateString("en-IN", { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`;

  const move = (direction) =>
    setCursor((current) =>
      isMonth
        ? new Date(current.getFullYear(), current.getMonth() + direction, 1)
        : addDays(current, direction * 7)
    );

  const openWeek = (day) => {
    setCursor(startOfDay(day));
    onViewChange?.("week");
  };

  const navButton =
    "rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

  return (
    <section
      aria-label={isMonth ? "Month calendar" : "Week calendar"}
      className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-2">
        <h2 className="text-sm font-semibold text-slate-800 sm:text-base" aria-live="polite">{label}</h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => move(-1)} aria-label={isMonth ? "Previous month" : "Previous week"} className={navButton}>
            <ChevronLeft size={17} />
          </button>
          <button type="button" onClick={() => setCursor(startOfDay(new Date()))} className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100">
            Today
          </button>
          <button type="button" onClick={() => move(1)} aria-label={isMonth ? "Next month" : "Next week"} className={navButton}>
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      {isMonth ? (
        <>
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
            {WEEKDAYS.map((day) => (
              <div key={day} className="px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-2 sm:text-left">
                {day}
              </div>
            ))}
          </div>

          {/* 1px gaps over a grey background draw the grid lines. */}
          <div className="grid grid-cols-7 gap-px bg-slate-200">
            {days.map((day) => {
              const events = eventsByDay.get(dayKey(day)) || [];
              const outside = day.getMonth() !== cursor.getMonth();
              const isToday = dayKey(day) === todayKey;

              return (
                <div key={dayKey(day)} className={`min-h-[64px] min-w-0 p-1 sm:min-h-[92px] sm:p-1.5 ${outside ? "bg-slate-50" : "bg-white"}`}>
                  <button
                    type="button"
                    onClick={() => openWeek(day)}
                    aria-label={`Open week of ${day.toLocaleDateString("en-IN", { day: "numeric", month: "long" })}, ${events.length} meeting${events.length === 1 ? "" : "s"}`}
                    className="flex w-full flex-col items-center gap-1 rounded-md py-0.5 hover:bg-slate-100 sm:mb-1 sm:items-start sm:px-1"
                  >
                    <span
                      className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold tabular-nums ${
                        isToday ? "bg-blue-600 text-white" : outside ? "text-slate-400" : "text-slate-700"
                      }`}
                    >
                      {day.getDate()}
                    </span>
                    {/* Phones: dots only */}
                    <span className="flex h-2 gap-0.5 sm:hidden">
                      {events.slice(0, MAX_PER_DAY).map((event) => (
                        <span key={event.key} className={`h-1.5 w-1.5 rounded-full ${STYLES[event.status].dot}`} />
                      ))}
                    </span>
                  </button>

                  <div className="hidden space-y-1 sm:block">
                    {events.slice(0, MAX_PER_DAY).map((event) => (
                      <EventBlock key={event.key} event={event} compact onOpen={onOpen} />
                    ))}
                    {events.length > MAX_PER_DAY && (
                      <button type="button" onClick={() => openWeek(day)} className="px-1.5 text-[11px] font-semibold text-blue-600 hover:underline">
                        +{events.length - MAX_PER_DAY} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 divide-y divide-slate-200 md:grid-cols-7 md:divide-x md:divide-y-0">
          {days.map((day, index) => {
            const events = eventsByDay.get(dayKey(day)) || [];
            const isToday = dayKey(day) === todayKey;

            return (
              <div key={dayKey(day)} className="min-w-0 p-2 md:min-h-[220px]">
                <div className={`mb-2 flex items-center gap-1.5 px-1 text-xs ${isToday ? "text-blue-600" : "text-slate-500"}`}>
                  <span className="font-semibold uppercase tracking-wide">{WEEKDAYS[index]}</span>
                  <span className={`tabular-nums ${isToday ? "rounded-full bg-blue-600 px-2 py-0.5 font-semibold text-white" : ""}`}>{day.getDate()}</span>
                </div>
                <div className="space-y-1.5">
                  {events.map((event) => (
                    <EventBlock key={event.key} event={event} onOpen={onOpen} />
                  ))}
                  {events.length === 0 && <p className="px-1 text-xs text-slate-400">No meetings</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500">
        {LEGEND.map(([status, text]) => (
          <span key={status} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${STYLES[status].dot}`} />
            {text}
          </span>
        ))}
      </div>
    </section>
  );
};

export default MeetingCalendar;
