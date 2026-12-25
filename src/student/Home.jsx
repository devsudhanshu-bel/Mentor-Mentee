import { useState } from "react";
import { Link } from "react-router-dom";

import { getAcademicOverview } from "../api/academic.api";
import { getSemesterAttendance } from "../api/attendance.api";
import api from "../api/axios";
import dashboardApi from "../api/dashboard.api";
import { getDocumentsDashboard } from "../api/document.api";
import menteeMeetingsService from "../api/menteeMeetings.api";
import studentProjectsApi from "../api/studentProjects.api";
import AnnouncementDialog from "../components/Announcements/AnnouncementDialog";
import GoogleCalendarReminder from "../components/Dashboard/GoogleCalendarReminder";
import internshipService from "../services/internshipService";
import { dateText, internshipDocuments, isLate, listOf, mentorOf, nextMeetings, nextStep, percentOf, percentText, placeOf, reviewOf, statusOf, timeText, unwrap, useLoad, useStudent } from "./helpers";
import { Bar, Glide, Loading, PageHead, Panel, Problem, Ring, SpeechBubbles } from "./ui";

const DAY = 24 * 60 * 60 * 1000;

// The dashboard is needed; anything else that fails only leaves its part out.
const loadHome = async () => {
  const optional = (promise, fallback) => promise.catch(() => fallback);
  const [overview, academics, documents, meetings, projects, internships, notices] = await Promise.all([
    dashboardApi.getOverview(),
    optional(getAcademicOverview().then(unwrap), null),
    optional(getDocumentsDashboard().then((data) => data?.documents ?? []), []),
    optional(menteeMeetingsService.getMeetings().then((data) => listOf(data, "meetings")), []),
    optional(studentProjectsApi.getMyProjects(), []),
    optional(internshipService.getMine().then((data) => listOf(data, "internships")), []),
    optional(api.get("/announcements").then((response) => listOf(response.data, "items")), []),
  ]);
  // Classes from finished semesters cannot be missed any more, so the advice needs this semester alone.
  const now = academics?.currentSemester ? await optional(getSemesterAttendance(academics.currentSemester).then(unwrap), null) : null;
  return { overview, academics, documents, meetings, projects, internships, notices, attendance: now?.summary };
};

const toDo = ({ academics, documents, projects, internships }) => {
  const items = documents
    .filter((item) => reviewOf(item).key === "back")
    .map((item) => ({ what: item.documentName, why: "Sent back by your mentor", go: "Replace", to: `/student/portfolio?fix=${item.id}` }));

  for (const internship of internships) {
    if (["COMPLETED", "CANCELLED"].includes(statusOf(internship))) continue;
    const ending = internship.internshipType === "ALREADY_COMPLETED" || new Date(internship.endDate).getTime() < Date.now() + 14 * DAY;
    const missing = internshipDocuments(internship).filter((doc) => !doc.uploaded && (ending || doc.type === "OFFER_LETTER"));
    if (missing.length) items.push({ what: `${internship.companyName} internship`, why: `${missing.length} document${missing.length === 1 ? "" : "s"} to upload`, go: "Upload", to: `/student/portfolio?internship=${internship.id}` });
  }
  for (const project of projects) {
    if (statusOf(project) !== "COMPLETED" && !project.submittedAt) items.push({ what: project.title, why: project.deadline ? `Project, ${isLate(project) ? "was due" : "due"} ${dateText(project.deadline)}` : "Project from your mentor", go: "Open", to: `/student/projects?open=${project.id}` });
  }
  const current = Number(academics?.currentSemester) || 0;
  for (const semester of academics?.semesters ?? []) {
    if (semester.semesterNumber < current && !semester.hasRecord) items.push({ what: `Semester ${semester.semesterNumber} marks`, why: "No record yet", go: "Add", to: `/student/academics?semester=${semester.semesterNumber}` });
  }
  return items;
};

const MeetingPanel = ({ meeting }) => (
  <Panel tone="peach" size="wide" className="spread" style={{ position: "relative", overflow: "hidden", minHeight: 280 }}>
    <SpeechBubbles style={{ position: "absolute", right: 14, bottom: 4, width: "min(330px, 42%)" }} />
    <div style={{ position: "relative", maxWidth: "min(100%, 480px)" }}>
      {meeting ? (
        <>
          <h2 className="big">You meet your mentor on {dateText(meeting.startAt, { weekday: "long" })}</h2>
          <p style={{ marginTop: 12 }}>
            {dateText(meeting.startAt, { day: "numeric", month: "long" })}, {timeText(meeting.startAt)}
            <br />
            {[mentorOf(meeting), placeOf(meeting)].filter(Boolean).join(", ")}
          </p>
        </>
      ) : (
        <>
          <h2 className="big">No meeting planned yet</h2>
          <p style={{ marginTop: 12, maxWidth: 300 }}>You can still write to your mentor any time.</p>
        </>
      )}
    </div>
    <div className="s-actions" style={{ position: "relative" }}>
      <Link className="s-btn" to="/student/mentor-meetings">{meeting ? "View agenda" : "Write to your mentor"}</Link>
    </div>
  </Panel>
);

const MarksPanel = ({ academics, cgpa }) => {
  const semesters = academics?.semesters ?? [];
  const current = Number(academics?.currentSemester) || 1;
  const best = Math.max(0, ...semesters.map((item) => Number(item.sgpa) || 0));
  const [picked, setPicked] = useState(null);
  const latest = semesters.filter((item) => item.sgpa).at(-1)?.semesterNumber ?? current;
  const selected = picked ?? latest;
  const sgpa = Number(semesters.find((item) => item.semesterNumber === selected)?.sgpa) || 0;
  const note = sgpa ? `SGPA ${sgpa.toFixed(2)}${sgpa === best && semesters.filter((item) => item.sgpa).length > 1 ? ", your best yet" : ""}` : selected === current ? "In progress now" : "Marks not added yet";

  return (
    <Panel tone="butter" style={{ flexBasis: 380 }}>
      <div className="s-row" style={{ alignItems: "flex-start" }}>
        <div aria-live="polite"><h2>Semester {selected}</h2><p>{note}</p></div>
        <div style={{ textAlign: "right" }}><strong className="s-num">{cgpa ? Number(cgpa).toFixed(2) : "–"}</strong><p>CGPA of 4</p></div>
      </div>
      <Glide mark="i" className="s-sems" role="group" aria-label="SGPA by semester" style={{ marginTop: 18 }}>
        {Array.from({ length: 8 }, (_, index) => index + 1).map((number) => {
          const value = Number(semesters.find((item) => item.semesterNumber === number)?.sgpa) || 0;
          const later = number > current;
          return (
            <button key={number} type="button" disabled={later} aria-pressed={selected === number} aria-label={`Semester ${number}`} onClick={() => setPicked(number)} className={later ? "later" : value ? "" : "open"} style={{ height: 186 }}>
              <span>{value ? value.toFixed(1) : later ? "" : number === current ? "Now" : "Add"}</span>
              <i style={{ height: value ? Math.min(1, value / 4) * 140 : later ? 16 : 44 }} />
              <span>{number}</span>
            </button>
          );
        })}
      </Glide>
    </Panel>
  );
};

const Home = () => {
  const { student } = useStudent();
  const { data, error, loading, reload } = useLoad(loadHome);
  const [notice, setNotice] = useState(null);

  const hour = new Date().getHours();
  const greeting = `Good ${hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening"}`;
  const firstName = (student?.fullName ?? "").trim().split(/\s+/)[0];
  const name = firstName && firstName === firstName.toUpperCase() ? firstName[0] + firstName.slice(1).toLowerCase() : firstName;

  if (loading && !data) return <Loading what="your home page" />;

  const thisSemester = Number(data?.attendance?.classesHeld) > 0;
  const attendance = (thisSemester ? data.attendance : data?.overview?.attendance) ?? {};
  const attended = Number(attendance.classesAttended) || 0;
  const held = Number(attendance.classesHeld) || 0;
  const step = nextStep(attended, held);
  const tasks = data ? toDo(data) : [];
  const states = (data?.documents ?? []).map((item) => reviewOf(item).key).filter((key) => key !== "saved");
  const count = (key) => states.filter((state) => state === key).length;
  const semester = data?.academics?.currentSemester ?? student?.semester;

  return (
    <>
      <PageHead title={name ? `${greeting}, ${name}` : greeting}>{semester && <p>Semester {semester}</p>}</PageHead>
      <Problem text={error} onRetry={reload} />
      {data && (
        <div className="s-grid">
          <MeetingPanel meeting={nextMeetings(data.meetings)[0]} />
          <Panel tone="sage" className="spread">
            <h2>Attendance</h2>
            <div style={{ alignSelf: "center" }}><Ring value={percentOf(attended, held)} text={held ? percentText(percentOf(attended, held)) : "–"} /></div>
            <Link to="/student/attendance" style={{ textAlign: "center", fontWeight: 500 }}>
              {!held ? "Add your attendance to see where you stand" : !thisSemester ? `All semesters so far. Add Semester ${semester} to see how many classes you can miss` : step.attend ? `Attend the next ${step.attend} classes to reach 75%` : `You can miss ${step.miss} more ${step.miss === 1 ? "class" : "classes"} and stay above 75%`}
            </Link>
          </Panel>
          <div style={{ flex: "1 1 100%" }} className="empty:hidden"><GoogleCalendarReminder /></div>
          <MarksPanel academics={data.academics} cgpa={data.overview?.kpis?.cgpa} />
          <Panel style={{ flexBasis: 380 }}>
            <h2>To finish</h2>
            {tasks.length ? (
              <ul className="s-list" style={{ marginTop: 8 }}>
                {tasks.slice(0, 4).map((task, index) => (
                  <li key={task.to}>
                    <span aria-hidden="true" className={`stripe ${["peach", "butter", "lilac", "sage"][index]}`} />
                    <div className="what"><strong>{task.what}</strong><span>{task.why}</span></div>
                    <Link className="s-btn" to={task.to}>{task.go}</Link>
                  </li>
                ))}
              </ul>
            ) : <p className="s-empty">You are all caught up.</p>}
            {tasks.length > 4 && <p className="s-muted">and {tasks.length - 4} more</p>}
            {data.notices[0] && <button type="button" className="s-link" style={{ textAlign: "left" }} onClick={() => setNotice(data.notices[0])}>{data.notices[0].title}</button>}
          </Panel>
          <Panel tone="lilac" className="spread" style={{ flexBasis: 260 }}>
            <h2>Portfolio</h2>
            <div>
              <strong className="s-num" style={{ fontSize: "3.5rem" }}>{count("verified")}</strong>
              <p style={{ fontWeight: 500, margin: "4px 0 12px" }}>{[`verified`, count("review") && `${count("review")} in review`, count("back") && `${count("back")} sent back`].filter(Boolean).join(", ")}</p>
              <Bar value={states.length ? (count("verified") / states.length) * 100 : 0} label={`${count("verified")} of ${states.length} verified`} />
            </div>
            <Link className="s-btn" style={{ alignSelf: "flex-start" }} to="/student/portfolio?add=1">Add work</Link>
          </Panel>
          {data.notices.length > 1 && (
            <Panel size="full">
              <h2>From the department</h2>
              <ul className="s-list ruled" style={{ marginTop: 6 }}>
                {data.notices.slice(0, 5).map((item) => (
                  <li key={item.id}>
                    <div className="what"><strong>{item.title}</strong><span>{dateText(item.publishedAt ?? item.createdAt)}</span></div>
                    {["HIGH", "URGENT"].includes(item.priority) && <span className="s-tag peach" style={{ alignSelf: "center" }}>Important</span>}
                    <button type="button" className="s-ghost" onClick={() => setNotice(item)}>Read</button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      )}
      {notice && <AnnouncementDialog announcement={notice} onClose={() => setNotice(null)} />}
    </>
  );
};

export default Home;
