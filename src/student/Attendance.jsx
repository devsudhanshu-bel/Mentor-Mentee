import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { clearSemesterSubjects, getSemesterAttendance, saveSemesterAttendance } from "../api/attendance.api";
import AttendanceEntryModal from "../components/Attendance/AttendanceEntryModal";
import generateAttendanceReport from "../utils/generateAttendanceReport";
import { realCode } from "../utils/marksCard";
import { confirmDialog, notifyError, notifySuccess } from "../utils/notify";
import { MINIMUM, messageOf, nextStep, percentOf, percentText, studiesFor, useLoad, useStudent } from "./helpers";
import { Bar, Glide, Loading, PageHead, Panel, Problem, Ring, Switch } from "./ui";

const rowOf = (subject, past) => {
  const held = Number(subject.classesHeld) || 0;
  const attended = Number(subject.classesAttended) || 0;
  // Older records can hold a percentage without the class counts.
  const percent = held ? percentOf(attended, held) : Number(subject.storedAttendance ?? subject.percentage) || 0;
  return { id: subject.id ?? subject.courseCode, name: subject.subjectName, code: realCode(subject.courseCode), held, attended, percent, step: held && !past ? nextStep(attended, held) : null };
};

const WhatIf = ({ attended, held }) => {
  const [miss, setMiss] = useState(0);
  const { miss: spare, attend } = nextStep(attended, held);
  const percent = percentOf(attended, held + miss);
  const left = spare - miss;
  const say = attend
    ? `Attend the next ${attend} classes to reach ${MINIMUM}%`
    : left > 0 ? `You can miss ${left} more ${left === 1 ? "class" : "classes"}`
      : left === 0 ? "That is the limit. Attend every class after this" : `You would fall below ${MINIMUM}%`;

  return (
    <Panel tone="sage" size="wide">
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "22px 36px" }}>
        <Ring value={percent} text={percentText(percent)} size={190} />
        <div style={{ flex: "1 1 280px", minWidth: 0 }}>
          <h2 className="big" aria-live="polite">{say}</h2>
          <p style={{ margin: "8px 0 16px" }}>{attended} of {held} classes attended so far</p>
          <label style={{ fontWeight: 500 }}>
            If I miss {miss} more {miss === 1 ? "class" : "classes"}
            <input type="range" min="0" max="40" value={miss} onChange={(event) => setMiss(Number(event.target.value))} className="s-range" style={{ "--part": `${(miss / 40) * 100}%` }} />
          </label>
        </div>
      </div>
    </Panel>
  );
};

/** A finished semester: the result only, because nothing can change it now. */
const Result = ({ attended, held }) => (
  <Panel tone="sage" size="wide">
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "22px 36px" }}>
      <Ring value={percentOf(attended, held)} text={percentText(percentOf(attended, held))} size={190} />
      <div style={{ flex: "1 1 280px", minWidth: 0 }}>
        <h2 className="big">{attended} of {held} classes attended</h2>
        <p style={{ marginTop: 8 }}>This semester is finished.</p>
      </div>
    </div>
  </Panel>
);

const Attendance = () => {
  const { student } = useStudent();
  const [params, setParams] = useSearchParams();
  const asked = Number(params.get("semester"));
  const [editing, setEditing] = useState(false);
  const start = Number(String(student?.semester ?? "").match(/\d/)?.[0]) || 1;

  const load = useCallback(async () => {
    const read = async (semester) => (await getSemesterAttendance(semester))?.data;
    let now = await read(start);
    // The stored semester can be out of date; the server knows the real one.
    const current = Number(now?.currentSemester) || start;
    if (current !== start) now = await read(current);
    // Attendance is added after a semester ends, so the current one shows only if it already has some.
    const running = Number(now?.summary?.classesHeld) > 0;
    const last = running ? current : Math.max(1, current - 1);
    const semester = asked >= 1 && asked <= last ? asked : last;
    return { ...(semester === current ? now : await read(semester)), semester, running };
  }, [asked, start]);
  const { data, error, loading, reload } = useLoad(load);

  const head = <PageHead title="Studies"><Switch label="Studies" items={studiesFor(params.get("semester"))} /></PageHead>;
  if (loading && !data) return <>{head}<Loading what="your attendance" /></>;
  if (!data) return <>{head}<Problem text={error} onRetry={reload} /></>;

  const current = Number(data.currentSemester) || start;
  const semester = data.semester;
  const past = semester < current;
  const rows = (data.subjects ?? []).map((subject) => rowOf(subject, past));
  const held = Number(data.summary?.classesHeld) || 0;
  const attended = Number(data.summary?.classesAttended) || 0;
  const rated = rows.filter((row) => row.held || row.percent); // some subjects have no classes yet
  const low = rated.filter((row) => row.percent < MINIMUM).sort((a, b) => a.percent - b.percent);

  const save = async (subjects) => {
    await saveSemesterAttendance(semester, subjects);
    setEditing(false);
    notifySuccess("Attendance is saved.");
    await reload();
  };
  const clear = async () => {
    const sure = await confirmDialog(`This permanently deletes every Semester ${semester} subject, including its marks. Other semesters stay as they are.`, { title: `Delete all Semester ${semester} subjects?`, confirmLabel: "Delete" });
    if (!sure) return;
    try {
      await clearSemesterSubjects(semester);
      await reload();
    } catch (err) {
      notifyError(messageOf(err, "The subjects could not be deleted. Please try again."));
    }
  };
  const tag = (row) => row.step && <span className={`s-tag ${row.step.tone}`}>{row.step.text}</span>;

  return (
    <>
      {head}
      <Problem text={error} onRetry={reload} />
      <Glide className="s-chips" role="group" aria-label="Semester" style={{ marginBottom: 18 }}>
        {Array.from({ length: data.running ? current : current - 1 }, (_, index) => index + 1).map((number) => (
          <button key={number} type="button" className="s-chip" aria-pressed={number === semester} onClick={() => setParams({ semester: number }, { replace: true })}>
            <span>Semester {number}{number === current ? ", now" : ""}</span>
          </button>
        ))}
      </Glide>

      {!past && !data.running ? (
        <Panel size="full"><p className="s-empty">You are in your first semester. Your attendance goes here once it ends.</p></Panel>
      ) : rows.length === 0 ? (
        <Panel size="full" style={{ textAlign: "center" }}>
          <h2>No attendance for Semester {semester} yet</h2>
          <p style={{ margin: "8px 0 18px" }}>Copy your attendance page and paste it here, or add screenshots of it.</p>
          <button type="button" className="s-btn" onClick={() => setEditing(true)}>Add attendance</button>
        </Panel>
      ) : (
        <div className="s-grid" key={semester}>
          {held > 0 && (past ? <Result attended={attended} held={held} /> : <WhatIf attended={attended} held={held} />)}
          {low.length > 0 ? (
            <Panel tone="peach" className="spread">
              <h2>{past ? `Below ${MINIMUM}%` : "Needs attention"}</h2>
              <div>
                <p style={{ fontSize: "1.4rem", fontWeight: 600, lineHeight: 1.15 }}>{low[0].name} is at {percentText(low[0].percent)}</p>
                <p style={{ marginTop: 8 }}>
                  {low[0].step ? `Attend the next ${low[0].step.attend} classes in a row to get back to ${MINIMUM}%.` : `The minimum is ${MINIMUM}%.`}
                  {low.length > 1 && ` ${low.length - 1} more ${low.length === 2 ? "subject is" : "subjects are"} below ${MINIMUM}%.`}
                </p>
              </div>
              <Link className="s-ghost" style={{ alignSelf: "flex-start" }} to="/student/mentor-meetings">Tell my mentor</Link>
            </Panel>
          ) : (
            <Panel tone="butter" className="spread"><h2>{past ? "Every subject met the minimum" : "Every subject is on track"}</h2><p>{rated.length === 1 ? "Your subject is" : `All ${rated.length} subjects with classes are`} at {MINIMUM}% or more.</p></Panel>
          )}
          <Panel size="full">
            <div className="s-row">
              <div><h2>Semester {semester}, by subject</h2><p className="s-muted">The minimum is {MINIMUM}% in every subject.</p></div>
              <div className="s-actions">
                <button type="button" className="s-btn" onClick={() => setEditing(true)}>Update attendance</button>
                <button type="button" className="s-ghost" onClick={() => generateAttendanceReport(data)}>Download report</button>
              </div>
            </div>
            <table className="s-table s-desk" style={{ marginTop: 14 }}>
              <thead><tr><th scope="col" style={{ width: "32%" }}>Subject</th><th scope="col">Attended</th><th scope="col" style={{ width: "36%" }}>Percentage</th>{!past && <th scope="col">Next step</th>}</tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.name}<span>{row.code}</span></th>
                    <td>{row.held ? `${row.attended} of ${row.held}` : "–"}</td>
                    <td>{rated.includes(row) ? <div style={{ display: "flex", alignItems: "center", gap: 14 }}><div style={{ flex: 1 }}><Bar value={row.percent} low={row.percent < MINIMUM} marked /></div><strong style={{ width: "4em", fontWeight: 600 }}>{row.percent.toFixed(1)}%</strong></div> : <span className="s-muted">No classes</span>}</td>
                    {!past && <td>{tag(row)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="s-phone" style={{ marginTop: 10 }}>
              {rows.map((row) => (
                <li key={row.id} style={{ padding: "13px 0", borderBottom: "1px solid var(--line)" }}>
                  <div className="s-row" style={{ flexWrap: "nowrap", fontWeight: 600 }}><span>{row.name}</span><span>{rated.includes(row) ? `${row.percent.toFixed(1)}%` : "No classes"}</span></div>
                  {rated.includes(row) && <div style={{ margin: "8px 0 9px" }}><Bar value={row.percent} low={row.percent < MINIMUM} marked /></div>}
                  <div className="s-row"><span>{row.held ? `${row.attended} of ${row.held}` : ""}</span>{tag(row)}</div>
                </li>
              ))}
            </ul>
            <button type="button" className="s-link s-error" onClick={clear}>Delete all Semester {semester} subjects</button>
          </Panel>
        </div>
      )}
      {editing && <AttendanceEntryModal semester={semester} onClose={() => setEditing(false)} onSave={save} />}
    </>
  );
};

export default Attendance;
