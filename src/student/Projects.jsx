import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import studentProjectsApi from "../api/studentProjects.api";
import { notifyError, notifySuccess } from "../utils/notify";
import { openPrivateFile } from "../utils/privateFileAccess";
import { dateText, isLate, messageOf, statusOf, useLoad } from "./helpers";
import { FileDrop, Loading, PageHead, Panel, Problem } from "./ui";

const MAX_BYTES = 30 * 1024 * 1024;
const STEPS = ["Assigned", "Working", "Submitted", "Completed"];
const TONES = ["butter", "lilac", "sage", "peach"];

const loadProjects = async () => {
  const projects = await studentProjectsApi.getMyProjects();
  const unread = projects.map((project) => project.id);
  if (unread.length) {
    studentProjectsApi.markProjectsViewed(unread).then(() => window.dispatchEvent(new Event("student-projects-read"))).catch(() => {});
  }
  return projects;
};

const stepOf = (project) => (statusOf(project) === "COMPLETED" ? 3 : project.submittedAt ? 2 : statusOf(project) === "ONGOING" ? 1 : 0);

const Messages = ({ project }) => {
  const [messages, setMessages] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(() => studentProjectsApi.getProjectMessages(project.id).then(setMessages).catch(() => setMessages((old) => old ?? [])), [project.id]);
  useEffect(() => {
    load();
  }, [load]);

  const send = async (event) => {
    event.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      await studentProjectsApi.sendProjectMessage(project.id, draft.trim());
      setDraft("");
      await load();
    } catch (error) {
      notifyError(messageOf(error, "Your message was not sent. Please try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ flex: "1 1 260px", minWidth: 0 }}>
      <h2>Messages</h2>
      <div aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: 10, maxHeight: 340, overflowY: "auto", margin: "12px 0" }}>
        {messages?.length === 0 && <p className="s-muted">No messages about this project yet.</p>}
        {messages?.map((message) => {
          const mine = message.senderRole === "STUDENT";
          return (
            <div key={message.id} style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "88%", padding: "11px 17px", borderRadius: mine ? "20px 20px 6px 20px" : "20px 20px 20px 6px", background: mine ? "var(--ink)" : "var(--sand)", color: mine ? "var(--cream)" : "inherit" }}>
              <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{message.message}</p>
              <p style={{ fontSize: "0.88rem", opacity: 0.85 }}>{mine ? "You" : "Your mentor"}, {dateText(message.createdAt, { day: "numeric", month: "short" })}</p>
            </div>
          );
        })}
      </div>
      <form onSubmit={send} style={{ display: "flex", gap: 8 }}>
        <input className="s-input" aria-label="Reply to your mentor" placeholder="Write a reply" maxLength={5000} value={draft} onChange={(event) => setDraft(event.target.value)} />
        <button type="submit" className="s-btn" disabled={sending || !draft.trim()}>Send</button>
      </form>
    </div>
  );
};

const Work = ({ project, onSent }) => {
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const closed = statusOf(project) === "COMPLETED";

  const choose = (next) => (next.size > MAX_BYTES ? notifyError("Choose a file smaller than 30 MB.") : setFile(next));
  const open = () => openPrivateFile(project.submissionUrl).catch((error) => notifyError(messageOf(error, "The file could not be opened.")));
  const send = async () => {
    setSending(true);
    try {
      await studentProjectsApi.submitProject(project.id, file, note);
      setFile(null);
      setNote("");
      notifySuccess("Your work is sent to your mentor.");
      await onSent();
    } catch (error) {
      notifyError(messageOf(error, "Your work was not sent. Please try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ flex: "1 1 260px", minWidth: 0 }}>
      <h2>Your work</h2>
      <p style={{ margin: "8px 0 14px", overflowWrap: "anywhere" }}>
        {project.submittedAt ? `${project.submissionFilename || "Your file"} was sent on ${dateText(project.submittedAt)}.` : "Nothing sent yet."}{" "}
        {project.submissionUrl && <button type="button" className="s-link" style={{ padding: 0 }} onClick={open}>Open it</button>}
      </p>
      {closed ? <p className="s-note sage">This project is completed, so it is closed for new files.</p> : (
        <div style={{ display: "grid", gap: 12, justifyItems: "start" }}>
          <div style={{ width: "100%" }}><FileDrop file={file} hint="Any file up to 30 MB" onFile={choose} /></div>
          {file && <input className="s-input" aria-label="Note to your mentor" placeholder="Add a note, if you like" maxLength={5000} value={note} onChange={(event) => setNote(event.target.value)} />}
          <button type="button" className="s-btn" disabled={!file || sending} onClick={send}>{sending ? "Sending…" : project.submittedAt ? "Send new version" : "Send work"}</button>
        </div>
      )}
    </div>
  );
};

const Projects = () => {
  const [params, setParams] = useSearchParams();
  const { data: projects, error, loading, reload } = useLoad(loadProjects);
  const chosen = params.get("open");
  const ready = Boolean(projects);
  useEffect(() => {
    // On a phone the details are below the list, so a tap would seem to do nothing.
    if (chosen && ready && window.matchMedia("(max-width: 980px)").matches) document.getElementById("project")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [chosen, ready]);
  if (loading && !projects) return <Loading what="your projects" />;

  const open = projects?.find((project) => project.id === chosen) ?? projects?.[0];

  return (
    <>
      <PageHead title="Projects" />
      <Problem text={error} onRetry={reload} />
      {projects?.length === 0 && <Panel size="full"><p className="s-empty">No projects yet. When your mentor gives you one, it appears here.</p></Panel>}
      {open && (
        <div className="s-grid" style={{ alignItems: "flex-start" }}>
          <section aria-label="Your projects" style={{ flex: "1 1 300px", minWidth: 0, display: "flex", flexDirection: "column", gap: 12 }}>
            {projects.map((project, index) => {
              const on = project === open;
              return (
                <button key={project.id} type="button" aria-pressed={on} onClick={() => setParams({ open: project.id }, { replace: true })} className={on ? "" : TONES[index % TONES.length]} style={{ borderRadius: 26, padding: "20px 22px", textAlign: "left", transition: "background .25s", ...(on && { background: "var(--ink)", color: "var(--cream)" }) }}>
                  <strong style={{ display: "block", fontSize: "1.24rem", fontWeight: 600, lineHeight: 1.15, overflowWrap: "anywhere" }}>{project.title}</strong>
                  <span style={{ display: "block", marginTop: 4 }}>{project.projectType}</span>
                  <span className="s-row" style={{ marginTop: 18, fontWeight: 500 }}><span>{STEPS[stepOf(project)]}</span><span>{project.deadline ? dateText(project.deadline, { day: "numeric", month: "short" }) : ""}</span></span>
                </button>
              );
            })}
          </section>
          <Panel size="wide" key={open.id} id="project" style={{ scrollMarginTop: 90 }}>
            <h2 className="big" style={{ overflowWrap: "anywhere" }}>{open.title}</h2>
            <p className="s-muted" style={{ marginTop: 6 }}>Given by {open.teachers?.fullName || "your mentor"}{open.deadline ? `, ${isLate(open) ? "was due" : "due"} ${dateText(open.deadline, { day: "numeric", month: "long", year: "numeric" })}` : ""}</p>
            <ol style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, marginTop: 22, fontWeight: 500, fontSize: "0.94rem" }}>
              {STEPS.map((step, index) => <li key={step} aria-current={index === stepOf(open) ? "step" : undefined}><span aria-hidden="true" style={{ display: "block", height: 14, marginBottom: 7, borderRadius: 99, background: index <= stepOf(open) ? "var(--ink)" : "var(--line)" }} />{step}</li>)}
            </ol>
            {open.description && <div className="s-note butter" style={{ marginTop: 22 }}><strong style={{ fontWeight: 600 }}>What to do</strong><p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{open.description}</p></div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "24px 36px", marginTop: 24 }}>
              <Work project={open} onSent={reload} />
              <Messages project={open} />
            </div>
          </Panel>
        </div>
      )}
    </>
  );
};

export default Projects;
