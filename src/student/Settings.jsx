import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { changePassword, logout } from "../api/auth.api";
import { getGoogleCalendarStatus } from "../api/googleCalendar.api";
import GoogleCalendarSync from "../components/common/GoogleCalendarSync";
import { notifySuccess } from "../utils/notify";
import { YOU, messageOf, useLoad, useStudent } from "./helpers";
import { Field, Glide, PageHead, Panel, Switch } from "./ui";

const SIZES = [["small", "Small", "0.85rem"], ["medium", "Medium", "1rem"], ["large", "Large", "1.2rem"]];
const SIZE_KEY = "mentorMenteeFontSize"; // shared with FontSizeSettings

const TextSize = () => {
  const [size, setSize] = useState(document.documentElement.dataset.fontSize || "medium");
  const pick = (next) => {
    document.documentElement.setAttribute("data-font-size", next);
    try {
      localStorage.setItem(SIZE_KEY, next);
    } catch {
      /* storage blocked: the size lasts until the page is reloaded */
    }
    setSize(next);
  };
  return (
    <Panel tone="butter">
      <h2>Text size</h2>
      <Glide className="s-sizes" role="group" aria-label="Text size" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6, margin: "16px 0" }}>
        {SIZES.map(([key, name, fontSize]) => (
          <button key={key} type="button" className="s-chip" aria-pressed={size === key} onClick={() => pick(key)} style={{ minHeight: 58, fontSize }}><span>{name}</span></button>
        ))}
      </Glide>
      <p>This changes the text on every page of the portal.</p>
    </Panel>
  );
};

const Password = () => {
  const empty = { current: "", next: "", again: "" };
  const [values, setValues] = useState(empty);
  const [note, setNote] = useState({ text: "Use at least 8 characters." });
  const [saving, setSaving] = useState(false);
  const change = (key) => (event) => setValues((old) => ({ ...old, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    const { current, next, again } = values;
    const problem = !current ? "Enter your current password." : next.length < 8 ? "Use at least 8 characters." : next !== again ? "The two new passwords do not match." : next === current ? "Choose a password you are not using now." : "";
    if (problem) return setNote({ text: problem, bad: true });
    setSaving(true);
    try {
      await changePassword({ currentPassword: current, newPassword: next });
      setValues(empty);
      setNote({ text: "Your password is changed." });
      notifySuccess("Your password is changed.");
    } catch (error) {
      setNote({ text: messageOf(error, "Your password was not changed. Please try again."), bad: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel size="wide">
      <h2>Change password</h2>
      <form onSubmit={save} noValidate>
        <div className="s-form" style={{ margin: "18px 0" }}>
          <Field label="Current password" type="password" autoComplete="current-password" value={values.current} onChange={change("current")} />
          <Field label="New password" type="password" autoComplete="new-password" maxLength={128} value={values.next} onChange={change("next")} />
          <Field label="New password again" type="password" autoComplete="new-password" maxLength={128} value={values.again} onChange={change("again")} />
        </div>
        <div className="s-actions" style={{ alignItems: "center", gap: "10px 18px" }}>
          <button type="submit" className="s-btn" disabled={saving}>{saving ? "Changing…" : "Change password"}</button>
          <span role="status" className={note.bad ? "s-error" : ""}>{note.text}</span>
        </div>
      </form>
    </Panel>
  );
};

const Settings = () => {
  const { student, showNews } = useStudent();
  const { data: calendar } = useLoad(getGoogleCalendarStatus);
  const navigate = useNavigate();
  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      <PageHead title="You"><Switch label="You" items={YOU} /></PageHead>
      <div className="s-grid">
        <TextSize />
        {calendar?.available && <Panel tone="sage" className="spread">
          <div><h2>Google Calendar</h2><p style={{ marginTop: 10 }}>See your mentor meetings in your own calendar.</p></div>
          <GoogleCalendarSync />
        </Panel>}
        <Password />
        <Panel tone="lilac" className="spread">
          <div><h2>Need help?</h2><p style={{ marginTop: 10 }}>Your mentor can help with marks, attendance and documents. For login problems, contact the department office.</p></div>
          <div className="s-actions">
            <Link className="s-ghost" to="/student/mentor-meetings">Message my mentor</Link>
            <button type="button" className="s-ghost" onClick={showNews}>What's new</button>
          </div>
        </Panel>
        <div className="s-row" style={{ flex: "1 1 100%", padding: "6px 4px 0" }}>
          <span className="s-muted" style={{ overflowWrap: "anywhere" }}>Signed in{student?.username || student?.email ? ` as ${student.username || student.email}` : ""}</span>
          <button type="button" className="s-ghost" onClick={signOut}>Sign out</button>
        </div>
      </div>
    </>
  );
};

export default Settings;
