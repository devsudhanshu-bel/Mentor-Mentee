import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Check, Download, LoaderCircle, Pencil, Send, Trash2, Undo2, X } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { decideNfa, deleteNfa, errorText, getNfa, getNfaMe, getNfaPdf, getNfaScan, submitNfa, withdrawNfa } from "../../api/nfa.api";
import NfaLayout from "../../components/nfa/NfaLayout";
import SignatureForm from "../../components/nfa/SignatureForm";
import { card, danger, input, label, primary, secondary, STAGES, statusOf } from "../../components/nfa/ui";

const ACTIONS = { SUBMITTED: "Sent", APPROVED: "Approved", REJECTED: "Rejected", WITHDRAWN: "Withdrawn" };
const STOPPED = ["REJECTED", "WITHDRAWN"];

function Progress({ nfa }) {
  const current = nfa.actions.filter((action) => action.version === nfa.version);
  return (
    <ol className="space-y-3">
      {Object.entries(STAGES).map(([stage, name]) => {
        const action = current.filter((item) => item.stage === stage).at(-1);
        const waiting = nfa.status === "PENDING" && nfa.stage === stage;
        const rejected = STOPPED.includes(action?.action);
        return (
          <li key={stage} className="flex gap-3">
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                rejected ? "bg-red-500 text-white" : action ? "bg-emerald-500 text-white" : waiting ? "bg-amber-400" : "bg-slate-200"
              }`}
            >
              {rejected ? <X size={14} /> : action && <Check size={14} />}
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-semibold text-slate-800">{name}</p>
              <p className="text-xs text-slate-500">
                {action
                  ? `${ACTIONS[action.action]} by ${action.by}, ${new Date(action.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
                  : waiting ? "Waiting" : "Not yet"}
              </p>
              {action?.comment && !rejected && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-slate-600">{action.comment}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function NfaDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [nfa, setNfa] = useState(null);
  const [me, setMe] = useState(null);
  const [file, setFile] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [record, profile] = await Promise.all([getNfa(id), getNfaMe()]);
      const document = await (record.status === "ARCHIVED" ? getNfaScan(id) : getNfaPdf(id));
      setNfa(record);
      setMe(profile);
      setFile(URL.createObjectURL(document));
    } catch (failure) {
      setError(errorText(failure, "Unable to open this NFA."));
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => () => { if (file) URL.revokeObjectURL(file); }, [file]);

  const act = async (name, action, after = load) => {
    setBusy(name);
    setError("");
    try {
      await action();
      await after();
    } catch (failure) {
      setError(errorText(failure, "Something went wrong. Please try again."));
    } finally {
      setBusy("");
    }
  };

  const send = () => {
    if (window.confirm("Sign this NFA and send it to the HOD?")) act("send", () => submitNfa(id));
  };
  const remove = () => {
    if (window.confirm("Delete this draft?")) act("delete", () => deleteNfa(id), () => navigate("/nfa", { replace: true }));
  };
  const decide = (decision) => {
    if (decision === "REJECT" && !comment.trim()) return setError("Please give a reason for rejecting.");
    if (decision === "APPROVE" && !window.confirm("Approve this NFA and add your signature?")) return undefined;
    return act(decision, () => decideNfa(id, { version: nfa.version, decision, comment }), async () => {
      setComment("");
      await load();
    });
  };

  const withdraw = () => {
    if (!nfa.isMine && !comment.trim()) return setError("Please give a reason for withdrawing your approval.");
    const question = nfa.isMine
      ? "Withdraw this NFA? All signatures on it will be cleared."
      : "Withdraw your approval and reject this NFA?";
    if (!window.confirm(question)) return undefined;
    return act("withdraw", () => withdrawNfa(id, { version: nfa.version, comment }), async () => {
      setComment("");
      await load();
    });
  };

  const back = (
    <button type="button" onClick={() => navigate("/nfa")} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-600">
      <ArrowLeft size={16} /> All NFAs
    </button>
  );
  const problem = error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>;

  if (!nfa) {
    return (
      <NfaLayout>
        {back}
        {problem || <p className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Opening NFA</p>}
      </NfaLayout>
    );
  }

  const status = statusOf(nfa);
  const archived = nfa.status === "ARCHIVED";
  const isTeacherDraft = nfa.canEdit;
  const rejection = nfa.actions.filter((action) => STOPPED.includes(action.action)).at(-1);
  const older = nfa.actions.filter((action) => action.version < nfa.version && action.comment && STOPPED.includes(action.action));
  const needsSignature = (isTeacherDraft || nfa.canDecide) && !me.hasSignature;
  const fileName = archived ? nfa.scanName : `NFA - ${nfa.title.replace(/[\\/:*?"<>|]+/g, "-")}.pdf`;

  return (
    <NfaLayout>
      {back}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-slate-900">{nfa.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.tone}`}>{status.text}</span>
            {nfa.refNo}
          </p>
        </div>
        <a href={file} download={fileName} className={secondary}><Download size={16} /> Download</a>
      </div>

      {problem}

      {STOPPED.includes(nfa.status) && rejection && (
        <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
          <p className="font-semibold">{rejection.action === "REJECTED" ? "Rejected" : rejection.stage === "TEACHER" ? "Withdrawn" : "Approval withdrawn and rejected"} by {STAGES[rejection.stage]} ({rejection.by})</p>
          <p className="mt-1 whitespace-pre-wrap break-words">{rejection.comment}</p>
          {isTeacherDraft && <p className="mt-2 text-red-700">Edit the NFA and send it again. It will restart from the HOD.</p>}
        </div>
      )}

      {needsSignature && (
        <div className="mb-5"><SignatureForm me={me} onSaved={(profile) => { setMe(profile); load(); }} /></div>
      )}

      <div className={`grid items-start gap-5 ${archived ? "" : "lg:grid-cols-[minmax(0,1fr)_300px]"}`}>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {archived && nfa.scanMime.startsWith("image/") ? (
            <img src={file} alt={`Scanned copy of ${nfa.title}`} className="mx-auto max-w-full" />
          ) : (
            <iframe src={file} title={`NFA: ${nfa.title}`} className="h-[80vh] w-full" />
          )}
        </div>

        {!archived && (
          <div className="space-y-5">
            {isTeacherDraft && (
              <div className={`${card} flex flex-col gap-3`}>
                <button type="button" onClick={send} disabled={Boolean(busy) || needsSignature} className={primary}>
                  {busy === "send" ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}
                  {nfa.status !== "DRAFT" ? "Sign and send again" : "Sign and send to HOD"}
                </button>
                <button type="button" onClick={() => navigate(`/nfa/${id}/edit`)} disabled={Boolean(busy)} className={secondary}><Pencil size={16} /> Edit</button>
                {nfa.status === "DRAFT" && (
                  <button type="button" onClick={remove} disabled={Boolean(busy)} className={danger}><Trash2 size={16} /> Delete draft</button>
                )}
              </div>
            )}

            {nfa.canDecide && (
              <div className={card}>
                <label htmlFor="nfa-comment" className={label}>Feedback (required to reject)</label>
                <textarea id="nfa-comment" rows={4} maxLength={2000} className={input} value={comment} onChange={(event) => setComment(event.target.value)} />
                <div className="mt-3 flex flex-col gap-3">
                  <button type="button" onClick={() => decide("APPROVE")} disabled={Boolean(busy) || needsSignature} className={primary}>
                    {busy === "APPROVE" ? <LoaderCircle size={16} className="animate-spin" /> : <Check size={16} />} Approve and sign
                  </button>
                  <button type="button" onClick={() => decide("REJECT")} disabled={Boolean(busy)} className={danger}>
                    {busy === "REJECT" ? <LoaderCircle size={16} className="animate-spin" /> : <X size={16} />} Reject
                  </button>
                </div>
              </div>
            )}

            {nfa.canWithdraw && (
              <div className={card}>
                <label htmlFor="nfa-withdraw" className={label}>
                  {nfa.isMine ? "Reason for withdrawing (optional)" : "Changed your mind? Give a reason"}
                </label>
                <textarea id="nfa-withdraw" rows={3} maxLength={2000} className={input} value={comment} onChange={(event) => setComment(event.target.value)} />
                <button type="button" onClick={withdraw} disabled={Boolean(busy)} className={`${danger} mt-3 w-full`}>
                  {busy === "withdraw" ? <LoaderCircle size={16} className="animate-spin" /> : <Undo2 size={16} />}
                  {nfa.isMine ? "Withdraw NFA" : "Withdraw approval and reject"}
                </button>
              </div>
            )}

            <div className={card}>
              <h2 className="mb-4 text-sm font-semibold text-slate-900">Approval progress</h2>
              <Progress nfa={nfa} />
            </div>

            {older.length > 0 && (
              <div className={card}>
                <h2 className="mb-3 text-sm font-semibold text-slate-900">Earlier feedback</h2>
                <ul className="space-y-3 text-sm">
                  {older.map((action) => (
                    <li key={action.id}>
                      <p className="text-xs font-semibold text-slate-500">{STAGES[action.stage]} ({action.by})</p>
                      <p className="whitespace-pre-wrap break-words text-slate-700">{action.comment}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </NfaLayout>
  );
}
