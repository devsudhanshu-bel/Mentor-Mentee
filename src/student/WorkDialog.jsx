import { useState } from "react";

import { updateDocument, uploadDocument } from "../api/document.api";
import { MAX_DOCUMENT_UPLOAD_BYTES } from "../utils/uploadLimits";
import { notifySuccess } from "../utils/notify";
import { messageOf } from "./helpers";
import { Dialog, Field, FileDrop, Glide } from "./ui";

const SCANS = [".pdf", ".jpg", ".jpeg", ".png"];
const PAPERS = [".pdf", ".doc", ".docx", ".ppt", ".pptx"];
const ANY = [...PAPERS, ".jpg", ".jpeg", ".png", ".xls", ".xlsx", ".zip"];
const LEVELS = ["Department Level", "University Level", "District Level", "State Level", "National Level", "International Level"];
const TOPICS = ["Data Science", "Machine Learning", "Cloud Computing", "Programming", "Web Development", "Cyber Security", "Business", "Other"];

const issued = [
  { key: "issuedBy", label: "Issued by", required: true, maxLength: 150 },
  { key: "issueDate", label: "Date", type: "date", required: true },
  { key: "certificateType", label: "Topic", options: TOPICS.map((topic) => [topic, topic]) },
];
const about = (label, longest) => ({ key: "description", label, rows: 3, required: true, min: 20, maxLength: longest, all: true });

// What each kind of work asks for. The rules match the server's.
const FORMS = {
  CERTIFICATES: { label: "Certificate", title: "Title", types: SCANS, fields: issued },
  CO_CURRICULAR: { label: "Co-curricular", title: "Activity", types: ANY, fields: [about("What you did, and your role", 400)] },
  EXTRA_CURRICULAR: { label: "Extra-curricular", title: "Activity", types: ANY, fields: [about("What you did, and your role", 400)] },
  RESEARCH: { label: "Research", title: "Title", types: PAPERS, shortest: 5, fields: [about("Short summary", 500)] },
  AWARDS: {
    label: "Award", title: "Title", types: SCANS,
    fields: [
      { key: "organization", label: "Given by", required: true, maxLength: 150 },
      { key: "achievementDate", label: "Date", type: "date", required: true },
      { key: "achievementLevel", label: "Level", options: LEVELS.map((level) => [level, level.replace(" Level", "")]) },
    ],
  },
  OTHER: { label: "Document", title: "Name", types: ANY, fields: [{ key: "description", label: "Note, if you like", maxLength: 500, all: true }] },
};
const START = { achievementLevel: "University Level", certificateType: "Other" };
const METADATA = ["issuedBy", "issueDate", "certificateType", "organization", "achievementDate", "achievementLevel"];

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

const fromItem = (item) => ({
  ...START,
  title: item.documentName ?? "",
  description: item.description ?? "",
  ...Object.fromEntries(METADATA.filter((key) => item[key]).map((key) => [key, /Date$/.test(key) ? String(item[key]).slice(0, 10) : item[key]])),
});

const problemWith = (form, values, file, isNew) => {
  if (isNew && !file) return "Choose a file first.";
  const title = (values.title ?? "").trim();
  if (!title) return `Fill in "${form.title}".`;
  if (title.length < (form.shortest ?? 1)) return `"${form.title}" needs at least ${form.shortest} characters.`;
  for (const field of form.fields) {
    const value = (values[field.key] ?? "").trim();
    if (field.required && !value) return `Fill in "${field.label}".`;
    if (field.min && value.length < field.min) return `"${field.label}" needs at least ${field.min} characters. You have ${value.length}.`;
    if (field.type === "date" && value > today()) return "The date cannot be in the future.";
  }
  return "";
};

/** Adds a piece of work, or corrects one the student already sent. */
const WorkDialog = ({ item, onClose, onSaved }) => {
  const isNew = !item;
  const [kind, setKind] = useState(FORMS[item?.category] ? item.category : isNew ? "CERTIFICATES" : "OTHER");
  const [values, setValues] = useState(isNew ? START : fromItem(item));
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const form = FORMS[kind];

  const fits = (next, types) => {
    if (!types.some((type) => next.name.toLowerCase().endsWith(type))) return `Choose one of these file types: ${types.map((type) => type.slice(1).toUpperCase()).join(", ")}.`;
    return next.size > MAX_DOCUMENT_UPLOAD_BYTES ? "Choose a file of 10 MB or less." : "";
  };
  const choose = (next) => {
    const problem = fits(next, form.types);
    setError(problem);
    if (problem) return;
    setFile(next);
    setValues((old) => ({ ...old, title: old.title || next.name.replace(/\.[^.]+$/, "").slice(0, 100) }));
  };
  const change = (key) => (event) => {
    setError("");
    setValues((old) => ({ ...old, [key]: event.target.value }));
  };
  const pick = (next) => {
    setKind(next);
    setError("");
    if (file && fits(file, FORMS[next].types)) setFile(null);
  };

  const save = async (event) => {
    event.preventDefault();
    const problem = problemWith(form, values, file, isNew);
    if (problem) return setError(problem);
    const allowed = form.fields.map((field) => field.key);
    const body = {
      documentName: values.title.trim(),
      description: allowed.includes("description") ? (values.description ?? "").trim() : isNew ? "" : undefined,
      metadata: Object.fromEntries(METADATA.filter((key) => allowed.includes(key)).map((key) => [key, values[key]])),
      file,
    };
    setSaving(true);
    try {
      if (isNew) await uploadDocument({ ...body, category: kind });
      else await updateDocument({ ...body, documentId: item.id, category: item.category });
      notifySuccess(kind === "OTHER" ? "Your document is saved." : "Sent to your mentor for review.");
      await onSaved();
      onClose();
    } catch (err) {
      setError(messageOf(err, "This was not saved. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title={isNew ? "Add work" : "Update your work"} onClose={onClose} busy={saving}>
      <form onSubmit={save} noValidate>
        {item?.mentorRemark && <p className="s-note peach" style={{ marginBottom: 16 }}>Your mentor wrote: “{item.mentorRemark}”</p>}
        {isNew && (
          <fieldset style={{ marginBottom: 18 }}>
            <legend style={{ marginBottom: 7, fontWeight: 500 }}>What are you adding?</legend>
            <Glide className="s-chips">{Object.entries(FORMS).map(([key, { label }]) => <button key={key} type="button" className="s-chip" aria-pressed={kind === key} onClick={() => pick(key)}><span>{label}</span></button>)}</Glide>
          </fieldset>
        )}
        <div style={{ marginBottom: 16 }}>
          <FileDrop file={file} accept={form.types.join(",")} onFile={choose} label={isNew ? undefined : "Choose a new file, or keep the one you sent"} hint={`${form.types.length > 6 ? "PDF, Word, PowerPoint, Excel, image or ZIP" : form.types.map((type) => type.slice(1).toUpperCase()).filter((type) => type !== "JPEG").join(", ")}, up to 10 MB`} />
        </div>
        <div className="s-form">
          <Field label={form.title} maxLength={100} value={values.title ?? ""} onChange={change("title")} />
          {form.fields.map(({ key, all, required, label, type, options, rows, maxLength }) => (
            <Field key={key} label={label} type={type} options={options} rows={rows} maxLength={maxLength} className={all ? "all" : ""} aria-required={required} max={type === "date" ? today() : undefined} value={values[key] ?? ""} onChange={change(key)} />
          ))}
        </div>
        <p role="alert" className="s-error" style={{ minHeight: "1.6em", marginTop: 12 }}>{error}</p>
        <div className="s-actions" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="s-ghost" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="s-btn" disabled={saving}>{saving ? "Sending…" : kind === "OTHER" ? "Save document" : "Send to mentor"}</button>
        </div>
      </form>
    </Dialog>
  );
};

export default WorkDialog;
