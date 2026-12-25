import { useState } from "react";
import { Star } from "lucide-react";

import api from "../api/axios";
import menteeMeetingsService from "../api/menteeMeetings.api";
import { getMyMentor } from "../api/mentor.api";
import Discussion from "../components/Mentor/Discussion";
import StudentMeetingCalendar from "../components/Mentor/StudentMeetingCalendar";
import { dateText, initialsOf, listOf, meetingLinkOf, nextMeetings, pastMeetings, placeOf, statusOf, timeText, unwrap, useLoad } from "./helpers";
import { Dialog, Loading, PageHead, Panel, Problem } from "./ui";

const loadMentor = async () => {
  const [mentor, meetings, attendance] = await Promise.all([
    getMyMentor().then(unwrap),
    menteeMeetingsService.getMeetings().then((response) => listOf(response, "meetings")),
    api.get("/mentee/mentoring-attendance").then((response) => unwrap(response.data)).catch(() => null),
  ]);
  return { mentor, meetings, attendance };
};

const lines = (value) => (Array.isArray(value) ? value.map((item) => item?.content ?? item?.title ?? item) : String(value ?? "").split(/\r?\n/)).map((item) => String(item).replace(/^[\s•*-]+/, "").trim()).filter(Boolean);
const notesOf = (meeting) => lines(meeting.mentor_meeting_notes ?? meeting.notes).join("\n");
const feedbackOf = (meeting) => [meeting.mentor_meeting_feedback].flat()[0] ?? null;

const writeToMentor = () => {
  const box = document.querySelector('[aria-label="Write a message"]');
  box?.scrollIntoView({ block: "center", behavior: "smooth" });
  box?.focus({ preventScroll: true });
};

const Next = ({ meeting }) => {
  const agenda = lines(meeting.agenda);
  const link = meetingLinkOf(meeting);
  return (
    <Panel tone="peach" size="wide">
      <div style={{ display: "flex", flexWrap: "wrap", gap: "22px 30px" }}>
        <div style={{ flex: "none", display: "grid", placeContent: "center", width: 104, height: 116, borderRadius: 24, background: "var(--ink)", color: "var(--cream)", textAlign: "center", lineHeight: 1 }}>
          <strong style={{ fontSize: "2.9rem" }}>{dateText(meeting.startAt, { day: "numeric" })}</strong>
          <span style={{ marginTop: 6, fontWeight: 500 }}>{dateText(meeting.startAt, { month: "short" })}, {dateText(meeting.startAt, { weekday: "short" })}</span>
        </div>
        <div style={{ flex: "1 1 260px", minWidth: 0 }}>
          <h2 className="big">{meeting.title || "Mentor meeting"}</h2>
          <p style={{ margin: "8px 0 14px" }}>{timeText(meeting.startAt)}{meeting.endAt && ` to ${timeText(meeting.endAt)}`}{placeOf(meeting) && `, ${placeOf(meeting)}`}</p>
          {agenda.length > 0 && (
            <>
              <strong style={{ fontWeight: 600 }}>To discuss</strong>
              <ul style={{ margin: "4px 0 18px", paddingLeft: 20, listStyle: "disc" }}>{agenda.map((item) => <li key={item}>{item}</li>)}</ul>
            </>
          )}
          <div className="s-actions">
            {link && <a className="s-btn" href={link} target="_blank" rel="noreferrer">Join online</a>}
            <button type="button" className={link ? "s-ghost" : "s-btn"} onClick={writeToMentor}>Write to your mentor</button>
          </div>
        </div>
      </div>
    </Panel>
  );
};

const Past = ({ meeting }) => {
  const notes = notesOf(meeting);
  const feedback = feedbackOf(meeting);
  const rating = Number(feedback?.rating) || 0;
  const missed = statusOf(meeting) === "NO_SHOW";
  return (
    <li style={{ alignItems: "flex-start" }}>
      <strong style={{ flex: "none", width: "4em", fontWeight: 600 }}>{dateText(meeting.startAt, { day: "numeric", month: "short" })}</strong>
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
        <strong style={{ fontWeight: 600 }}>{meeting.title || "Mentor meeting"}</strong>
        <p>{missed ? "You missed this one" : lines(meeting.agenda)[0]}</p>
        {rating > 0 && <p role="img" aria-label={`Rated ${rating} of 5`} style={{ display: "flex", gap: 2, margin: "4px 0" }}>{[1, 2, 3, 4, 5].map((star) => <Star key={star} size={17} strokeWidth={2} fill={star <= rating ? "var(--ink)" : "none"} />)}</p>}
        {feedback?.feedback && <p>“{feedback.feedback}”</p>}
        {notes && <details><summary style={{ cursor: "pointer", fontWeight: 500 }}>Meeting notes</summary><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{notes}</p></details>}
      </div>
    </li>
  );
};

const Mentor = () => {
  const { data, error, loading, reload } = useLoad(loadMentor);
  const [all, setAll] = useState(false);
  if (loading && !data) return <Loading what="your mentor" />;

  const mentor = data?.mentor?.assigned === false ? null : data?.mentor?.mentor;
  const meetings = data?.meetings ?? [];
  const next = nextMeetings(meetings)[0];
  const past = pastMeetings(meetings);
  const summary = data?.attendance?.summary;
  const history = (data?.attendance?.history ?? []).slice(0, 12).reverse();

  return (
    <>
      <PageHead title="Your mentor" />
      <Problem text={error} onRetry={reload} />
      {data && (
        <div className="s-grid">
          {next ? <Next meeting={next} /> : (
            <Panel tone="peach" size="wide" className="spread">
              <div><h2 className="big">No meeting planned</h2><p style={{ marginTop: 8 }}>Your mentor sets the meetings. Need one sooner? Send a message.</p></div>
              <button type="button" className="s-btn" style={{ alignSelf: "flex-start" }} onClick={writeToMentor}>Write to your mentor</button>
            </Panel>
          )}
          <Panel tone="sage">
            {mentor ? (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                  <span className="s-avatar" style={{ width: 64, height: 64, background: "var(--ink)", color: "var(--cream)", fontSize: "1.4rem" }}>
                    {mentor.profile?.profileImage ? <img src={mentor.profile.profileImage} alt="" /> : initialsOf(mentor.fullName)}
                  </span>
                  <div><h2>{mentor.fullName}</h2><p>{mentor.designation}</p></div>
                </div>
                <p style={{ marginTop: 18, overflowWrap: "anywhere" }}>
                  {mentor.email && <a href={`mailto:${mentor.email}`}>{mentor.email}</a>}
                  {mentor.phone && <><br /><a href={`tel:${mentor.phone.replace(/\s/g, "")}`}>{mentor.phone}</a></>}
                </p>
              </>
            ) : <><h2>No mentor yet</h2><p style={{ marginTop: 8 }}>The department will assign one to you.</p></>}
            {summary?.total > 0 && (
              <>
                <p style={{ margin: "18px 0 8px", fontWeight: 500 }}>You attended {summary.present} of {summary.total} mentoring {summary.total === 1 ? "session" : "sessions"}</p>
                <div aria-hidden="true" style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(0, 1fr)", gap: 5 }}>
                  {history.map((item, index) => <span key={index} style={{ height: 15, borderRadius: 99, background: statusOf(item) === "PRESENT" ? "var(--ink)" : "var(--cream)" }} />)}
                </div>
                <details style={{ marginTop: 10 }}>
                  <summary style={{ cursor: "pointer", fontWeight: 500 }}>See dates</summary>
                  <ul style={{ marginTop: 6 }}>{data.attendance.history.map((item) => <li key={item.markedAt ?? item.sessionDate} className="s-row"><span>{dateText(item.sessionDate, { day: "numeric", month: "short", year: "numeric" })}</span><span>{statusOf(item) === "PRESENT" ? "Attended" : "Missed"}</span></li>)}</ul>
                </details>
              </>
            )}
          </Panel>
          <div style={{ flex: "999 1 560px", minWidth: 0 }}><Discussion /></div>
          <Panel tone="lilac">
            <h2>Past meetings</h2>
            {past.length ? <ul className="s-list" style={{ marginTop: 6 }}>{past.slice(0, 3).map((meeting) => <Past key={meeting.id} meeting={meeting} />)}</ul> : <p style={{ marginTop: 10 }}>None yet.</p>}
            {past.length > 3 && <button type="button" className="s-link" onClick={() => setAll(true)}>See all {past.length} meetings</button>}
          </Panel>
          <div style={{ flex: "1 1 100%", minWidth: 0 }}><StudentMeetingCalendar meetings={meetings} loading={loading} /></div>
        </div>
      )}
      {all && <Dialog title="Past meetings" onClose={() => setAll(false)}><ul className="s-list ruled">{past.map((meeting) => <Past key={meeting.id} meeting={meeting} />)}</ul></Dialog>}
    </>
  );
};

export default Mentor;
