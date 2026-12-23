import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";

import { getMentorFollowUp, sendMentorReminders } from "../../../api/adminInsights.api";

const formatDay = (value, withYear = false) =>
  new Date(value).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });

const weekText = (data) =>
  `${formatDay(data.weekStart)} to ${formatDay(new Date(data.weekEnd).getTime() - 1, true)}`;

const defaultMessage = (data) =>
  `Our records show no mentoring meeting for the week of ${weekText(data)}. ` +
  "Please meet your mentees and record the meeting in the portal. " +
  "If you have already met them, please add the meeting so the records are up to date.";

const MentorFollowUpPanel = ({ week }) => {
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(() => new Set());
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMentorFollowUp(week)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setMessage(defaultMessage(result));
        // Mentors already reminded for this week start unticked.
        setSelected(
          new Set(result.mentors.filter((m) => m.canRemind && !m.remindedAt).map((m) => m.id)),
        );
      })
      .catch((err) => {
        if (!cancelled) setError(err?.response?.data?.message || "Unable to load the mentor list.");
      });
    return () => {
      cancelled = true;
    };
  }, [week]);

  const mentors = data?.mentors ?? [];
  const remindable = mentors.filter((mentor) => mentor.canRemind);
  const allSelected = remindable.length > 0 && remindable.every((m) => selected.has(m.id));

  const toggle = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const send = async () => {
    setSending(true);
    setError("");
    setNotice("");
    try {
      const result = await sendMentorReminders({ week, mentorIds: [...selected], message });
      setNotice(
        `Reminder sent to ${result.sent} mentor${result.sent === 1 ? "" : "s"}.` +
          (result.skipped ? ` ${result.skipped} skipped because they no longer need it.` : ""),
      );
      setSelected(new Set());
      setData(await getMentorFollowUp(week));
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to send the reminder.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-labelledby="mentor-follow-up-title"
      className="rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="border-b border-slate-200 px-4 py-4 sm:px-5">
        <h2 id="mentor-follow-up-title" className="text-[16px] font-semibold text-slate-800 sm:text-[18px]">
          Mentors without meetings
        </h2>
        <p className="mt-0.5 text-sm text-slate-600">
          {data ? `${weekText(data)} · ${mentors.length} mentor${mentors.length === 1 ? "" : "s"}` : error ? "" : "Loading…"}
        </p>
      </header>

      <div className="flex flex-col lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1 px-4 py-3 sm:px-5">
          {error && <p role="alert" className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="mb-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

          {data && mentors.length === 0 && (
            <p className="py-10 text-center text-sm text-slate-600">
              Every active mentor held a meeting in the chosen week.
            </p>
          )}

          {remindable.length > 0 && (
            <label className="flex items-center gap-3 border-b border-slate-200 py-2 text-sm font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(remindable.map((m) => m.id)))}
                className="h-4 w-4 accent-blue-600"
              />
              Select all
            </label>
          )}

          <ul className="divide-y divide-slate-100">
            {mentors.map((mentor) => (
              <li key={mentor.id} className="flex items-center gap-3 py-2.5">
                <input
                  type="checkbox"
                  aria-label={`Select ${mentor.fullName}`}
                  checked={selected.has(mentor.id)}
                  disabled={!mentor.canRemind}
                  onChange={() => toggle(mentor.id)}
                  className="h-4 w-4 shrink-0 accent-blue-600"
                />
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/admin/mentor/${mentor.id}?tab=meetings`}
                    className="text-sm font-semibold text-slate-800 hover:text-blue-700 hover:underline"
                  >
                    {mentor.fullName}
                  </Link>
                  <p className="text-xs text-slate-600">
                    {mentor.students} student{mentor.students === 1 ? "" : "s"} ·{" "}
                    {mentor.lastMeetingAt
                      ? `last meeting ${formatDay(mentor.lastMeetingAt, true)}`
                      : "no meeting recorded"}
                  </p>
                </div>
                {mentor.remindedAt ? (
                  <span className="shrink-0 text-xs font-medium text-emerald-700">
                    Reminded {formatDay(mentor.remindedAt)}
                  </span>
                ) : (
                  !mentor.canRemind && <span className="shrink-0 text-xs text-slate-500">No login account</span>
                )}
              </li>
            ))}
          </ul>
        </div>

        {remindable.length > 0 && (
          <aside aria-label="Send a reminder" className="order-first border-b border-slate-200 bg-slate-50 px-4 py-4 sm:px-5 lg:sticky lg:order-none lg:top-32 lg:m-4 lg:w-80 lg:shrink-0 lg:rounded-xl lg:border">
            <label className="block text-xs font-semibold text-slate-600">
              Message (shown in the mentor&apos;s portal announcements)
              <textarea
                value={message}
                maxLength={2000}
                rows={7}
                onChange={(event) => setMessage(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-500"
              />
            </label>
            <button
              type="button"
              onClick={send}
              disabled={sending || selected.size === 0 || !message.trim()}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Send size={16} />
              {sending ? "Sending…" : `Send reminder to ${selected.size} mentor${selected.size === 1 ? "" : "s"}`}
            </button>
          </aside>
        )}
      </div>
    </section>
  );
};

export default MentorFollowUpPanel;
