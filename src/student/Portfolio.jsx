import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { deleteDocument, getDocumentsDashboard } from "../api/document.api";
import InternshipDetailsModal from "../components/Internships/InternshipDetailsModal";
import NewInternshipModal from "../components/Internships/NewInternshipModal";
import internshipService from "../services/internshipService";
import { confirmDialog, notifyError, notifySuccess } from "../utils/notify";
import { downloadPrivateFile, openPrivateFile } from "../utils/privateFileAccess";
import { dateText, internshipDocuments, kindOf, listOf, messageOf, reviewOf, statusOf, useLoad } from "./helpers";
import { Dialog, Glide, Loading, PageHead, Panel, Problem } from "./ui";
import WorkDialog from "./WorkDialog";

const GROUPS = ["Certificates", "Activities", "Research", "Awards", "Documents"];

const loadPortfolio = async () => {
  const [work, internships] = await Promise.all([
    getDocumentsDashboard().then((data) => data?.documents ?? []),
    internshipService.getMine().then((response) => listOf(response, "internships")).catch(() => []),
  ]);
  return { work, internships };
};

const INTERNSHIP_STATE = {
  ONGOING: "Ongoing",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  PENDING_INITIAL_VERIFICATION: "With your mentor for review",
  PENDING_COMPLETION_VERIFICATION: "Completion with your mentor",
};

const Internship = ({ internship, onOpen }) => {
  const documents = internshipDocuments(internship);
  const back = [internship.verificationStatus, internship.completionVerificationStatus].includes("REJECTED");
  const remark = internship.completionVerificationStatus === "REJECTED" ? internship.completionMentorRemark : internship.mentorRemark;
  return (
    <div>
      <div className="s-row" style={{ alignItems: "flex-start" }}>
        <div>
          <h2 className="big">Internship at {internship.companyName}</h2>
          <p style={{ marginTop: 6 }}>{internship.internshipTitle}, {dateText(internship.startDate, { month: "short", year: "numeric" })} to {dateText(internship.endDate, { month: "short", year: "numeric" }) || "now"}</p>
        </div>
        <span className={`s-tag ${back ? "peach" : ""}`} style={back ? undefined : { background: "var(--cream)" }}>{back ? "Sent back" : INTERNSHIP_STATE[statusOf(internship)] ?? "In review"}</span>
      </div>
      {back && remark && <p style={{ marginTop: 10 }}>Your mentor wrote: “{remark}”</p>}
      <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginTop: 18 }}>
        {documents.map((doc) => (
          <li key={doc.type}>
            <button type="button" onClick={onOpen} style={{ width: "100%", height: "100%", minHeight: 88, padding: "14px 16px", borderRadius: 18, textAlign: "left", background: doc.uploaded ? "var(--ink)" : "var(--cream)", color: doc.uploaded ? "var(--cream)" : "inherit" }}>
              <strong style={{ display: "block", fontWeight: 600 }}>{doc.name}</strong>
              <span style={{ display: "block", marginTop: 8, textDecoration: doc.uploaded ? "none" : "underline", textUnderlineOffset: 4 }}>{doc.uploaded ? "Uploaded" : "Upload"}</span>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="s-link" onClick={onOpen}>Open this internship</button>
    </div>
  );
};

const WorkDetails = ({ item, onClose, onEdit, onDeleted }) => {
  const review = reviewOf(item);
  const [busy, setBusy] = useState(false);
  const attempt = async (action, fallback) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notifyError(messageOf(error, fallback));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    const sure = await confirmDialog(`"${item.documentName}" and its file will be deleted. This cannot be undone.`, { title: "Delete this?", confirmLabel: "Delete" });
    if (sure) {
      await attempt(async () => {
        await deleteDocument(item.id);
        notifySuccess("Deleted.");
        onClose();
        await onDeleted();
      }, "This could not be deleted. Please try again.");
    }
  };
  const facts = [
    ["Type", kindOf(item).label],
    ["Issued by", item.issuedBy],
    ["Given by", item.organization],
    ["Level", item.achievementLevel?.replace(" Level", "")],
    ["Date", dateText(item.issueDate ?? item.achievementDate)],
    ["Added", dateText(item.uploadedAt)],
  ].filter(([, value]) => value);

  return (
    <Dialog
      title={item.documentName}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          {review.key !== "verified" && <button type="button" className="s-ghost" disabled={busy} onClick={remove} style={{ marginRight: "auto" }}>Delete</button>}
          <button type="button" className="s-ghost" disabled={busy || !item.fileUrl} onClick={() => attempt(() => downloadPrivateFile(item.fileUrl, item.documentName), "The file could not be downloaded.")}>Download</button>
          <button type="button" className={review.key === "verified" ? "s-btn" : "s-ghost"} disabled={busy || !item.fileUrl} onClick={() => attempt(() => openPrivateFile(item.fileUrl), "The file could not be opened.")}>Open file</button>
          {review.key !== "verified" && <button type="button" className="s-btn" disabled={busy} onClick={onEdit}>{review.key === "back" ? "Replace" : "Edit"}</button>}
        </>
      }
    >
      <span className={`s-tag ${review.tone}`}>{review.text}</span>
      {item.mentorRemark && <p className="s-note peach" style={{ marginTop: 14 }}>Your mentor wrote: “{item.mentorRemark}”</p>}
      {item.description && <p style={{ marginTop: 14, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.description}</p>}
      <dl className="s-form" style={{ marginTop: 16, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" }}>
        {facts.map(([name, value]) => <div key={name}><dt className="s-muted">{name}</dt><dd style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{value}</dd></div>)}
      </dl>
      {review.key === "verified" && <p className="s-muted" style={{ marginTop: 14 }}>Your mentor has verified this, so it can no longer be changed.</p>}
    </Dialog>
  );
};

const Portfolio = () => {
  // The address says what is open, so Home and Search can link straight to it.
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useLoad(loadPortfolio);
  if (loading && !data) return <Loading what="your portfolio" />;

  const { work = [], internships = [] } = data ?? {};
  const group = GROUPS.includes(params.get("type")) ? params.get("type") : "All";
  const go = (next) => setParams({ ...(group !== "All" && { type: group }), ...next }, { replace: true });
  const close = () => go({});
  const find = (key) => work.find((item) => item.id === params.get(key));
  const opened = find("open");
  const fixing = find("fix");
  const internship = internships.find((item) => item.id === params.get("internship"));
  const sentBack = work.filter((item) => reviewOf(item).key === "back");
  const active = internships.find((item) => !["COMPLETED", "CANCELLED"].includes(statusOf(item))) ?? internships[0];
  const others = internships.filter((item) => item !== active);
  const shown = group === "All" ? work : work.filter((item) => kindOf(item).group === group);

  return (
    <>
      <PageHead title="Portfolio"><button type="button" className="s-btn" style={{ minHeight: 50 }} onClick={() => go({ add: 1 })}>Add work</button></PageHead>
      <Problem text={error} onRetry={reload} />
      {data && (
        <div className="s-grid">
          <Panel tone="lilac" size="wide" className="spread">
            {active ? <Internship internship={active} onOpen={() => go({ internship: active.id })} /> : <div><h2 className="big">Doing an internship?</h2><p style={{ marginTop: 8 }}>Add it here so your mentor can verify it and collect the documents.</p></div>}
            <div className="s-actions" style={{ alignItems: "center" }}>
              <button type="button" className={active ? "s-ghost" : "s-btn"} onClick={() => go({ intern: 1 })}>{active ? "Add another internship" : "Add internship"}</button>
              {others.map((item) => <button key={item.id} type="button" className="s-link" onClick={() => go({ internship: item.id })}>{item.companyName}</button>)}
            </div>
          </Panel>
          {sentBack.length > 0 && (
            <Panel tone="peach" className="spread">
              <h2>Sent back to you</h2>
              <div>
                <p style={{ fontSize: "1.3rem", fontWeight: 600, lineHeight: 1.15, overflowWrap: "anywhere" }}>{sentBack[0].documentName}</p>
                {sentBack[0].mentorRemark && <p style={{ marginTop: 4, overflowWrap: "anywhere" }}>Your mentor wrote: “{sentBack[0].mentorRemark}”</p>}
                {sentBack.length > 1 && <p style={{ marginTop: 4 }}>and {sentBack.length - 1} more below</p>}
              </div>
              <button type="button" className="s-btn" style={{ alignSelf: "flex-start" }} onClick={() => go({ fix: sentBack[0].id })}>Replace file</button>
            </Panel>
          )}
          <Panel size="full">
            <div className="s-row">
              <h2>Your work</h2>
              <Glide className="s-chips" role="group" aria-label="Filter by type">
                {["All", ...GROUPS].map((name) => {
                  const count = name === "All" ? work.length : work.filter((item) => kindOf(item).group === name).length;
                  if (!count && name !== "All" && name !== group) return null;
                  return <button key={name} type="button" className="s-chip" aria-pressed={group === name} onClick={() => setParams(name === "All" ? {} : { type: name }, { replace: true })}><span>{name} {count}</span></button>;
                })}
              </Glide>
            </div>
            {shown.length ? (
              <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 260px), 1fr))", gap: 12, marginTop: 18 }}>
                {shown.map((item) => {
                  const review = reviewOf(item);
                  return (
                    <li key={item.id}>
                      <button type="button" className="s-pop" onClick={() => go({ open: item.id })} style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14, width: "100%", height: "100%", padding: "16px 18px", borderRadius: 20, background: "var(--cream)", textAlign: "left" }}>
                        <span><strong style={{ display: "block", fontSize: "1.08rem", fontWeight: 600, lineHeight: 1.2, overflowWrap: "anywhere" }}>{item.documentName}</strong><span className="s-muted">{kindOf(item).label}, {dateText(item.uploadedAt, { day: "numeric", month: "short" })}</span></span>
                        <span className={`s-tag ${review.tone}`}>{review.text}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="s-empty">{group === "All" ? "Nothing here yet. Add your first certificate, activity, paper or award." : `No ${group.toLowerCase()} yet.`}</p>}
          </Panel>
        </div>
      )}
      {opened && <WorkDetails key={opened.id} item={opened} onClose={close} onEdit={() => go({ fix: opened.id })} onDeleted={reload} />}
      {fixing && reviewOf(fixing).key !== "verified" && <WorkDialog key={fixing.id} item={fixing} onClose={close} onSaved={reload} />}
      {params.has("add") && data && <WorkDialog onClose={close} onSaved={reload} />}
      {params.has("intern") && data && <NewInternshipModal onClose={close} onCreated={async () => { close(); await reload(); }} />}
      {internship && <InternshipDetailsModal internship={internship} onClose={close} onRefresh={reload} />}
    </>
  );
};

export default Portfolio;
