import { useRef, useState } from "react";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";

import api from "../api/axios";
import { notifyError, notifySuccess } from "../utils/notify";
import { computeProfileProgress } from "../utils/studentProgress";
import { YOU, dateText, messageOf, unwrap, useLoad, useStudent } from "./helpers";
import { Bar, Face, Field, Glide, Loading, PageHead, Panel, Problem, Switch } from "./ui";

const PATH = "/mentee/profile";

const choice = (first, ...items) => [["", first], ...items];
const BLOOD = ["O", "A", "B", "AB"].flatMap((type) => [[`${type}_POSITIVE`, `${type}+`], [`${type}_NEGATIVE`, `${type}-`]]);
const text = (key, label, extra) => ({ key, label, ...extra });
const phone = (key, label) => text(key, label, { type: "tel" });
const email = (key, label) => text(key, label, { type: "email" });
const address = (key, label) => text(key, label, { rows: 2, maxLength: 300 });

// main: what the college needs. more: optional, folded away.
const TABS = {
  personal: {
    name: "Personal",
    main: [
      text("fullName", "Full name", { locked: true }),
      text("registerNumber", "Register number", { locked: true }),
      text("dateOfBirth", "Date of birth", { type: "date", required: true }),
      text("gender", "Gender", { required: true, options: choice("Choose", ["MALE", "Male"], ["FEMALE", "Female"], ["OTHER", "Other"]) }),
      text("bloodGroup", "Blood group", { options: choice("Choose", ...BLOOD) }),
      text("nationality", "Nationality"),
      text("admissionNumber", "Admission number"),
      text("programme", "Programme", { options: choice("Choose", ["CSE AIML", "CSE AIML"], ["AIML", "AIML"], ["DS", "DS"]) }),
      text("semester", "Semester", { locked: true }),
      text("section", "Section", { options: choice("Choose", ["A", "A"], ["B", "B"], ["C", "C"]) }),
      text("studentType", "Student type", { options: choice("Choose", ["DAY_SCHOLAR", "Day scholar"], ["HOSTELLER", "Hosteller"]) }),
      text("departmentId", "Department", { department: true }),
    ],
    more: [text("religion", "Religion", { maxLength: 30 })],
  },
  parent: {
    name: "Family",
    main: [
      text("fatherName", "Father, name"), phone("fatherPhone", "Father, phone"),
      text("motherName", "Mother, name"), phone("motherPhone", "Mother, phone"),
      text("guardianName", "Local guardian, name"), phone("guardianPhone", "Local guardian, phone"),
    ],
    more: [
      ...["father", "mother"].flatMap((who) => {
        const name = who === "father" ? "Father" : "Mother";
        return [
          text(`${who}Occupation`, `${name}, occupation`), text(`${who}Company`, `${name}, company`),
          text(`${who}Qualification`, `${name}, qualification`), text(`${who}AnnualIncome`, `${name}, yearly income`),
          email(`${who}Email`, `${name}, email`), address(`${who}Address`, `${name}, home address`), address(`${who}WorkAddress`, `${name}, work address`),
        ];
      }),
      text("guardianRelationship", "Guardian, relationship"), phone("guardianAlternatePhone", "Guardian, other phone"),
    ],
  },
  contact: {
    name: "Contact",
    main: [
      phone("personalMobile", "Phone"), phone("alternateMobile", "Emergency contact"),
      email("personalEmail", "Personal email (Gmail)"), address("currentAddress", "Current address"), address("permanentAddress", "Permanent address"),
    ],
    more: [
      phone("whatsappNumber", "WhatsApp"), email("alternateEmail", "Other email"),
      text("linkedInProfile", "LinkedIn"), text("githubProfile", "GitHub"), text("telegramUsername", "Telegram"),
      text("addressType", "Address type", { options: choice("Choose", ["HOME", "Home"], ["HOSTEL", "Hostel"], ["RENTED", "Rented"], ["OTHER", "Other"]) }),
      text("durationAtCurrentAddress", "Living there since"),
      text("preferredContactMethod", "Best way to reach you", { options: choice("Choose", ["MOBILE", "Phone"], ["EMAIL", "Email"], ["WHATSAPP", "WhatsApp"]) }),
      text("preferredContactTime", "Best time to reach you"),
      text("communicationEmailPreference", "Email to use", { options: choice("Choose", ["PERSONAL_EMAIL", "Personal"], ["UNIVERSITY_EMAIL", "University"]) }),
      text("allowWhatsappCommunication", "WhatsApp messages", { options: [["", "Not allowed"], ["true", "Allowed"]] }),
    ],
  },
};

const loadPart = (name) =>
  api.get(`${PATH}/${name}`).then((response) => unwrap(response.data)).catch((error) => {
    if (error.response?.status === 404) return null;
    throw error;
  });
const loadProfile = async () => {
  const [personal, parent, contact] = await Promise.all(["personal", "parent", "contact"].map(loadPart));
  // An empty answer comes back still in its wrapper: only a record with an id is real.
  const real = (record) => (record?.id ? record : null);
  return { personal: real(personal), parent: real(parent), contact: real(contact) };
};

const valueOf = (record, field) => {
  const value = record?.[field.key];
  if (value === null || value === undefined || value === false) return "";
  return field.type === "date" ? String(value).slice(0, 10) : String(value);
};

/** Turns what was typed into what the server expects, or names the problem. */
const readForm = (fields, values) => {
  const errors = {};
  const body = {};
  for (const field of fields) {
    const value = (values[field.key] ?? "").trim();
    body[field.key] = value;
    if (field.required && !value) errors[field.key] = "This is needed.";
    if (value && field.type === "tel") {
      const number = parsePhoneNumberFromString(value, "IN");
      if (number?.isValid()) body[field.key] = number.number;
      else errors[field.key] = "Check this phone number.";
    }
    if (value && field.type === "email" && !/^\S+@\S+\.\S+$/.test(value)) errors[field.key] = "Check this email.";
    if (field.key === "personalEmail" && value && !/@gmail\.com$/i.test(value)) errors[field.key] = "Use a Gmail address.";
    if (field.type === "date" && new Date(value) > new Date()) errors[field.key] = "This date is in the future.";
    if (field.key === "allowWhatsappCommunication") body[field.key] = value === "true";
    else if (!body[field.key]) body[field.key] = null;
  }
  return { errors, body };
};

const Details = ({ tab, record, departments, onSaved }) => {
  const spec = TABS[tab];
  const withOptions = (field) => {
    const options = field.department ? choice("Choose", ...departments.map((item) => [item.id, item.name])) : field.options;
    const saved = valueOf(record, field);
    // Records can hold a value the list does not offer, such as the programme "B.Tech".
    return options && saved && !options.some(([key]) => key === saved) ? { ...field, options: [...options, [saved, saved]] } : { ...field, options };
  };
  const main = spec.main.map(withOptions);
  const fields = [...main, ...spec.more];
  const [values, setValues] = useState(null); // null while reading
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const editing = values !== null;

  const edit = () => setValues(Object.fromEntries(fields.map((field) => [field.key, valueOf(record, field)])));
  const save = async (event) => {
    event.preventDefault();
    const { errors: found, body } = readForm(fields.filter((field) => !field.locked), values);
    setErrors(found);
    if (Object.keys(found).length) return notifyError("Check the marked fields.");
    setSaving(true);
    try {
      // The server checks that locked fields come back unchanged.
      await api[record ? "put" : "post"](`${PATH}/${tab}`, { ...record, ...body });
      notifySuccess("Your details are saved.");
      setValues(null);
      await onSaved();
    } catch (error) {
      notifyError(messageOf(error, "Your details were not saved. Please try again."));
    } finally {
      setSaving(false);
    }
  };
  const shown = (field) => {
    const value = valueOf(record, field);
    if (field.department) return record?.department;
    return field.type === "date" ? dateText(value, { day: "numeric", month: "long", year: "numeric" }) : field.options?.find(([key]) => key === value && key)?.[1] ?? value;
  };
  const show = (list) => (
    <dl style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(46%, 210px), 1fr))", gap: "20px 24px", marginTop: 22 }}>
      {list.map((field) => {
        const value = shown(field);
        return <div key={field.key}><dt className="s-muted">{field.label}</dt><dd style={{ marginTop: 2, fontSize: "1.06rem", fontWeight: value ? 600 : 400, overflowWrap: "anywhere" }}>{value || "Not added"}</dd></div>;
      })}
    </dl>
  );
  const inputs = (list) => (
    <div className="s-form" style={{ marginTop: 20 }}>
      {list.map(({ key, label, locked, required, type, options, rows, maxLength }) => (
        <div key={key}>
          <Field type={type} options={options} rows={rows} maxLength={maxLength} label={required ? `${label} (needed)` : label} disabled={locked} max={type === "date" ? new Date().toISOString().slice(0, 10) : undefined} value={values[key] ?? ""} aria-invalid={Boolean(errors[key])} onChange={(event) => { setErrors((old) => ({ ...old, [key]: undefined })); setValues((old) => ({ ...old, [key]: event.target.value })); }} />
          {errors[key] && <p role="alert" className="s-error">{errors[key]}</p>}
        </div>
      ))}
    </div>
  );
  const part = editing ? inputs : show;

  return (
    <form onSubmit={save} noValidate>
      {part(main)}
      <details style={{ marginTop: 24, borderTop: "1px solid var(--line)", paddingTop: 14 }}>
        <summary style={{ cursor: "pointer", fontWeight: 500 }}>More details, optional</summary>
        {part(spec.more)}
      </details>
      <div className="s-actions" style={{ marginTop: 22 }}>
        {editing ? (
          <>
            {/* The keys keep Edit from turning into Save during the click, which would submit at once. */}
            <button key="save" type="submit" className="s-btn" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
            <button type="button" className="s-ghost" disabled={saving} onClick={() => { setValues(null); setErrors({}); }}>Cancel</button>
          </>
        ) : <button key="edit" type="button" className="s-btn" onClick={edit}>{record ? "Edit" : "Add details"}</button>}
      </div>
    </form>
  );
};

const Photo = ({ student, onChanged }) => {
  const picker = useRef(null);
  const [busy, setBusy] = useState(false);
  const run = async (action, done) => {
    setBusy(true);
    try {
      await action();
      notifySuccess(done);
      await onChanged();
    } catch (error) {
      notifyError(messageOf(error, "Your photo was not changed. Please try again."));
    } finally {
      setBusy(false);
    }
  };
  const upload = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return notifyError("Choose a JPG, PNG or WebP photo.");
    if (file.size > 5 * 1024 * 1024) return notifyError("Choose a photo of 5 MB or less.");
    const body = new FormData();
    body.append("profileImage", file);
    run(() => api.post(`${PATH}/personal/picture`, body), "Your photo is changed.");
  };
  return (
    <div className="s-actions">
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={upload} />
      <button type="button" className="s-ghost" disabled={busy} onClick={() => picker.current.click()}>{student?.profileImage ? "Change photo" : "Add photo"}</button>
      {student?.profileImage && <button type="button" className="s-link" disabled={busy} onClick={() => run(() => api.delete(`${PATH}/personal/picture`), "Your photo is removed.")}>Remove</button>}
    </div>
  );
};

const Profile = () => {
  const { student, reloadStudent } = useStudent();
  const { data, error, loading, reload } = useLoad(loadProfile);
  const [tab, setTab] = useState("personal");
  const head = <PageHead title="You"><Switch label="You" items={YOU} /></PageHead>;
  if (loading && !data) return <>{head}<Loading what="your profile" /></>;

  // The permanent address is asked under Contact, and religion is optional here.
  const personal = data && { ...data.personal, permanentAddress: data.personal?.permanentAddress || data.contact?.permanentAddress, religion: "Optional" };
  const progress = data && computeProfileProgress(personal, data.parent, data.contact);
  const missing = progress?.missing.map((item) => item.replace(/^[^:]+: /, "")) ?? [];
  const refresh = () => Promise.all([reload(), reloadStudent()]);

  return (
    <>
      {head}
      <Problem text={error} onRetry={reload} />
      {data && (
        <div className="s-grid">
          <Panel tone="peach" size="wide">
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "20px 26px" }}>
              <span className="s-avatar" style={{ width: 118, height: 118, background: "var(--ink)", color: "var(--cream)", fontSize: "2.5rem" }}>
                <Face src={student?.profileImage} name={student?.fullName} />
              </span>
              <div style={{ flex: "1 1 260px", minWidth: 0 }}>
                <h2 className="big" style={{ overflowWrap: "anywhere" }}>{student?.fullName}</h2>
                <p style={{ margin: "6px 0 14px" }}>
                  {[student?.registerNumber, student?.programme].filter(Boolean).join(", ")}<br />
                  {[student?.semester && `Semester ${student.semester}`, student?.section && `Section ${student.section}`].filter(Boolean).join(", ")}
                </p>
                <Photo student={student} onChanged={refresh} />
              </div>
            </div>
          </Panel>
          <Panel tone="sage">
            <div className="s-row"><h2>Profile complete</h2><strong className="s-num" style={{ fontSize: "1.9rem" }}>{progress.percent}%</strong></div>
            <div style={{ margin: "14px 0" }}><Bar value={progress.percent} label={`${progress.percent} percent complete`} /></div>
            {missing.length ? <><p style={{ fontWeight: 500 }}>Still needed</p><p>{missing.slice(0, 4).join(", ")}{missing.length > 4 && ` and ${missing.length - 4} more`}</p></> : <p>Everything is filled in.</p>}
          </Panel>
          <Panel size="full">
            <Glide className="s-chips" role="group" aria-label="Profile sections">
              {Object.entries(TABS).map(([key, { name }]) => <button key={key} type="button" className="s-chip" aria-pressed={tab === key} onClick={() => setTab(key)}><span>{name}</span></button>)}
            </Glide>
            <Details key={tab} tab={tab} record={data[tab]} departments={data.personal?.departmentOptions ?? []} onSaved={refresh} />
          </Panel>
        </div>
      )}
    </>
  );
};

export default Profile;
