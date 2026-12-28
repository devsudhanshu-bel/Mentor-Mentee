import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { Link } from "react-router-dom";

import { markSeen, unseenOf } from "../../utils/updatesSeen";

// Newest first. Add new ones at the top; an id is never used twice.
const UPDATES = [
  {
    id: "2026-12-mentor-gpa", date: "28 December",
    title: "Some students show \"Not updated yet\"",
    text: "Marks saved in our old form could give a wrong GPA, so it is hidden until the student pastes the college marks card. Please remind them: they copy the page and paste it.",
  },
  {
    id: "2026-12-mentor-marks", date: "28 December", go: "Open students", to: "/mentor/students",
    title: "Marks look like the college marks card",
    text: "Open a student's Academics to see it. Click a CIA mark for CIA 1, 2 and 3. Supplementary results are included.",
  },
  {
    id: "2026-12-mentor-calendar", date: "25 December", go: "Open Meetings", to: "/mentor/meetings",
    title: "Your meetings in Google Calendar",
    text: "Connect once on the Meetings page. New meetings are added by themselves, and cancelling one in your calendar cancels it here too. Any Google account works.",
  },
];

/** The bell in the mentor header: what changed in the portal. */
const MentorUpdates = () => {
  const [open, setOpen] = useState(false);
  const [unseen, setUnseen] = useState(() => unseenOf(UPDATES));

  const close = () => {
    markSeen(UPDATES);
    setUnseen([]);
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative ml-2 shrink-0 sm:ml-4">
      <button
        type="button"
        aria-label={unseen.length ? `Updates, ${unseen.length} new` : "Updates"}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
      >
        <Bell size={20} aria-hidden="true" />
        {unseen.length > 0 && (
          <span aria-hidden="true" className="absolute right-0 top-0 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-semibold leading-[18px] text-white">{unseen.length}</span>
        )}
      </button>

      {open && (
        <>
          <button type="button" tabIndex={-1} aria-label="Close updates" className="fixed inset-0 z-40 cursor-default" onClick={close} />
          <section aria-label="Updates" className="fixed inset-x-3 top-20 z-50 max-h-[75dvh] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-800">Updates</h2>
              <button type="button" aria-label="Close" onClick={close} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><X size={16} aria-hidden="true" /></button>
            </div>
            <ul className="divide-y divide-slate-100">
              {UPDATES.map(({ id, date, title, text, go, to }) => (
                <li key={id} className="px-4 py-3">
                  <h3 className="text-sm font-semibold text-slate-800">
                    {title}
                    {unseen.includes(id) && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">New</span>}
                  </h3>
                  <p className="mt-1 text-[13px] leading-5 text-slate-600">{text}</p>
                  <p className="mt-1.5 text-xs text-slate-500">
                    {date}
                    {to && <Link to={to} onClick={close} className="ml-3 font-semibold text-blue-700 hover:underline">{go}</Link>}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
};

export default MentorUpdates;
