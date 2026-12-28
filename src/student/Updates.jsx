// The bell at the top: what changed in the portal, newest first.
import { Link } from "react-router-dom";

import { markSeen, unseenOf } from "../utils/updatesSeen";
import { Dialog } from "./ui";

// Newest first. Add new ones at the top; an id is never used twice.
const UPDATES = [
  {
    id: "2026-12-marks", date: "28 December", tone: "butter", go: "Open Marks", to: "/student/academics",
    title: "Paste your marks card instead of typing it",
    text: "Copy the page in Knowledge Pro, paste it here, and your subjects, marks and grades fill in.",
  },
  {
    id: "2026-12-results", date: "28 December", tone: "peach", go: "Open Marks", to: "/student/academics",
    title: "CIA, supplementary and honours marks",
    text: "Your marks now look like the college marks card. Click a CIA mark to see CIA 1, 2 and 3. Supplementary results and honours or minors have their own boxes.",
  },
  {
    id: "2026-12-attendance", date: "28 December", tone: "sage", go: "Open Attendance", to: "/student/attendance",
    title: "Paste attendance, or upload screenshots",
    text: "Copy your attendance page and paste it. If a page can't be copied, upload screenshots of it.",
  },
  {
    id: "2026-12-look", date: "28 December", tone: "lilac",
    title: "The portal has a new look",
    text: "Every student page is redesigned for laptops and phones. Everything you saved is still here.",
  },
  {
    id: "2026-12-calendar", date: "25 December", tone: "butter", go: "Connect calendar", to: "/student/settings",
    title: "Mentor meetings in your Google Calendar",
    text: "Connect once in Settings. New meetings are added by themselves, with reminders before they start. Any Google account works.",
  },
];

export const unseenUpdates = () => unseenOf(UPDATES);
export const markUpdatesSeen = () => markSeen(UPDATES);

/** Which finished semesters still need marks: typed in the old form, or never added. */
export const marksToDo = (overview) => {
  const current = Number(overview?.currentSemester) || 0;
  const done = (overview?.semesters ?? []).filter((item) => item.semesterNumber < current);
  const numbers = (items) => items.map((item) => item.semesterNumber);
  return { old: numbers(done.filter((item) => item.needsUpdate)), missing: numbers(done.filter((item) => !item.needsUpdate && !item.sgpa)) };
};

export const semesterList = (numbers) =>
  `Semester${numbers.length === 1 ? "" : "s"} ${new Intl.ListFormat("en-GB").format(numbers.map(String))}`;

const Updates = ({ marks, unseen, onTour, onClose }) => (
  <Dialog title="Updates" onClose={onClose}>
    {marks.old.length > 0 && (
      <section className="s-update peach">
        <h3>Update your marks to see your GPA</h3>
        <p>{semesterList(marks.old)} {marks.old.length === 1 ? "was" : "were"} saved in our old form. Paste {marks.old.length === 1 ? "that marks card" : "those marks cards"} once, and your GPA is worked out from the college&apos;s own card. Your old marks stay until you do.</p>
        <Link className="s-btn" to={`/student/academics?semester=${marks.old[0]}`} onClick={onClose}>Update marks</Link>
      </section>
    )}
    {marks.missing.length > 0 && (
      <section className="s-update peach">
        <h3>Add your {semesterList(marks.missing)} marks</h3>
        <p>You no longer have to type them. Copy your marks card and paste it.</p>
        <Link className="s-btn" to={`/student/academics?semester=${marks.missing[0]}`} onClick={onClose}>Add marks</Link>
      </section>
    )}
    <ul className="s-updates">
      {UPDATES.map(({ id, date, tone, title, text, go, to }) => (
        <li key={id}>
          <span aria-hidden="true" className={`dot ${tone}`} />
          <div>
            <h3>{title}{unseen.includes(id) && <span className="s-tag butter">New</span>}</h3>
            <p>{text}</p>
            <p className="s-muted">{date}{to && <Link className="s-link" to={to} onClick={onClose}>{go}</Link>}</p>
          </div>
        </li>
      ))}
    </ul>
    <footer><button type="button" className="s-ghost" onClick={onTour}>Show the short tour</button></footer>
  </Dialog>
);

export default Updates;
