import { useState } from "react";
import { X } from "lucide-react";

import GoogleCalendarSync from "../common/GoogleCalendarSync";
import MeetingCalendar from "../Mentors/Meetings/MeetingCalendar";

const VIEWS = [
  ["week", "Week"],
  ["month", "Month"],
];

const getStart = (meeting) => meeting.startAt;
const getMentorName = (meeting) => meeting.teachers?.fullName || "";

const formatWhen = ({ startAt, endAt }) => {
  const time = { hour: "numeric", minute: "2-digit" };
  const start = new Date(startAt);
  return `${start.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}, ${start.toLocaleTimeString("en-IN", time)} – ${new Date(endAt).toLocaleTimeString("en-IN", time)}`;
};

const MeetingDetails = ({ meeting, onClose }) => {
  const link = meeting.mode === "ONLINE" ? meeting.meetingLink : null;

  return (
    <div role="region" aria-label="Meeting details" className="flex items-start justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-slate-700">
      <div className="min-w-0 space-y-1 break-words">
        <p className="font-semibold text-slate-900">{meeting.title}</p>
        <p>{formatWhen(meeting)}</p>
        {getMentorName(meeting) && <p>With {getMentorName(meeting)}</p>}
        {/^https:\/\//i.test(link || "") ? (
          <a href={link} target="_blank" rel="noreferrer" className="break-all text-blue-600 underline">
            Join online
          </a>
        ) : (
          meeting.venue && <p>{meeting.venue}</p>
        )}
        {meeting.agenda && <p className="text-slate-600">{meeting.agenda}</p>}
      </div>
      <button type="button" onClick={onClose} aria-label="Close meeting details" className="shrink-0 rounded-lg p-1 text-slate-500 hover:bg-blue-100">
        <X size={16} />
      </button>
    </div>
  );
};

/** Week / Month calendar of the student's meetings, with Google Calendar sync. */
const StudentMeetingCalendar = ({ meetings, loading }) => {
  const [view, setView] = useState("week");
  const [selected, setSelected] = useState(null);

  return (
    <div className="w-full min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm" role="group" aria-label="Calendar view">
          {VIEWS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={view === value}
              onClick={() => setView(value)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                view === value ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <GoogleCalendarSync />
      </div>

      {selected && <MeetingDetails meeting={selected} onClose={() => setSelected(null)} />}

      <div aria-busy={loading}>
        <MeetingCalendar
          meetings={meetings}
          view={view}
          onViewChange={setView}
          getStart={getStart}
          getDetail={getMentorName}
          onOpen={setSelected}
        />
      </div>
    </div>
  );
};

export default StudentMeetingCalendar;
