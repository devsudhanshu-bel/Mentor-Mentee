import { useCallback, useEffect, useState } from "react";
import { FileUp, LoaderCircle, PenLine, Plus, ScanLine, Search } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { errorText, getNfaMe, listNfas, uploadNfaScan } from "../../api/nfa.api";
import NfaLayout from "../../components/nfa/NfaLayout";
import SignatureForm from "../../components/nfa/SignatureForm";
import { card, input, label, primary, secondary, showDate, statusOf, today } from "../../components/nfa/ui";
import authStorage from "../../utils/storage";

const FILTERS = [
  ["ALL", "All", () => true],
  ["ACTION", "Needs my action", (nfa) => nfa.needsMyAction],
  ["DRAFT", "Drafts", (nfa) => nfa.status === "DRAFT"],
  ["PENDING", "In progress", (nfa) => nfa.status === "PENDING"],
  ["APPROVED", "Approved", (nfa) => nfa.status === "APPROVED"],
  ["REJECTED", "Rejected", (nfa) => nfa.status === "REJECTED"],
  ["WITHDRAWN", "Withdrawn", (nfa) => nfa.status === "WITHDRAWN"],
  ["ARCHIVED", "Scanned copies", (nfa) => nfa.status === "ARCHIVED"],
];

function ScanForm({ onDone, onCancel }) {
  const [form, setForm] = useState({ title: "", refNo: "", nfaDate: today() });
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    body.append("scan", file);
    try {
      await uploadNfaScan(body);
      onDone();
    } catch (failure) {
      setError(errorText(failure, "Unable to store the scanned copy."));
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={`${card} mb-6`}>
      <h2 className="text-base font-semibold text-slate-900">Store a scanned NFA</h2>
      <p className="mt-1 text-sm text-slate-500">For hard copies that are already signed. It is kept as a record and is not sent for approval.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="scan-title" className={label}>Title</label>
          <input id="scan-title" className={input} value={form.title} onChange={set("title")} maxLength={200} required />
        </div>
        <div>
          <label htmlFor="scan-ref" className={label}>Reference number (optional)</label>
          <input id="scan-ref" className={input} value={form.refNo} onChange={set("refNo")} maxLength={120} />
        </div>
        <div>
          <label htmlFor="scan-date" className={label}>Date on the NFA</label>
          <input id="scan-date" type="date" className={input} value={form.nfaDate} onChange={set("nfaDate")} required />
        </div>
        <div>
          <label htmlFor="scan-file" className={label}>Scan (PDF, JPG or PNG, up to 10 MB)</label>
          <input id="scan-file" type="file" accept=".pdf,.jpg,.jpeg,.png" className={input} onChange={(event) => setFile(event.target.files[0] || null)} required />
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="mt-5 flex justify-end gap-3">
        <button type="button" onClick={onCancel} className={secondary}>Cancel</button>
        <button type="submit" disabled={saving} className={primary}>
          {saving && <LoaderCircle size={16} className="animate-spin" />} Store copy
        </button>
      </div>
    </form>
  );
}

export default function NfaList() {
  const navigate = useNavigate();
  const { role } = JSON.parse(authStorage.getItem("user") || "{}");
  const isTeacher = role === "MENTOR";
  const canScan = isTeacher || role === "ADMIN" || role === "SYSTEM_ADMIN";

  const [nfas, setNfas] = useState(null);
  const [me, setMe] = useState(null);
  const [error, setError] = useState("");
  const [panel, setPanel] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      const [list, profile] = await Promise.all([listNfas(), getNfaMe()]);
      setNfas(list);
      setMe(profile);
      setError("");
    } catch (failure) {
      setError(errorText(failure, "Unable to load NFAs."));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const term = search.trim().toLowerCase();
  const matches = FILTERS.find(([key]) => key === filter)[2];
  const shown = (nfas || []).filter(
    (nfa) =>
      matches(nfa) &&
      [nfa.title, nfa.refNo, nfa.createdBy].some((value) => (value || "").toLowerCase().includes(term))
  );
  const filters = FILTERS.filter(([key, , test]) => key === "ALL" || (nfas || []).some(test) || key === filter);

  return (
    <NfaLayout>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Note for Approval</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isTeacher
              ? "Goes to HOD, Dean, Assistant Director, then Director."
              : "Review, sign and forward NFAs sent to you."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} disabled={!me} onClick={() => setPanel(panel === "sign" ? "" : "sign")}>
            <PenLine size={16} /> My signature
          </button>
          {canScan && (
            <button type="button" className={secondary} onClick={() => setPanel(panel === "scan" ? "" : "scan")}>
              <ScanLine size={16} /> Store scan
            </button>
          )}
          {isTeacher && (
            <>
              <button type="button" className={secondary} onClick={() => navigate("/nfa/new?upload=1")}>
                <FileUp size={16} /> Upload file
              </button>
              <button type="button" className={primary} onClick={() => navigate("/nfa/new")}>
                <Plus size={16} /> New NFA
              </button>
            </>
          )}
        </div>
      </div>

      {panel === "sign" && me && (
        <div className="mb-6">
          <SignatureForm me={me} onCancel={() => setPanel("")} onSaved={(profile) => { setMe(profile); setPanel(""); }} />
        </div>
      )}
      {panel === "scan" && <ScanForm onCancel={() => setPanel("")} onDone={() => { setPanel(""); load(); }} />}

      {me && !me.hasSignature && role !== "SYSTEM_ADMIN" && panel !== "sign" && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          Add your signature once so you can {isTeacher ? "send" : "approve"} NFAs.
          <button type="button" onClick={() => setPanel("sign")} className="font-semibold underline">Add signature</button>
        </div>
      )}

      <div className={card}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {filters.map(([key, text]) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => setFilter(key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${filter === key ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
              >
                {text}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Search NFAs" placeholder="Search title, ref or teacher" className={`${input} pl-9`} value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
        </div>

        {error ? (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : !nfas ? (
          <p className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading NFAs</p>
        ) : !shown.length ? (
          <p className="py-12 text-center text-sm text-slate-500">
            {nfas.length ? "No NFA matches this filter." : isTeacher ? "No NFAs yet. Start one with New NFA or Upload file." : "No NFAs have reached you yet."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {shown.map((nfa) => {
              const status = statusOf(nfa);
              return (
                <li key={nfa.id}>
                  <Link to={`/nfa/${nfa.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-4 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 font-semibold text-slate-900">
                        {nfa.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" aria-label="New" />}
                        <span className="truncate">{nfa.title}</span>
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-500">
                        {[nfa.refNo, showDate(nfa.nfaDate), !isTeacher && nfa.createdBy].filter(Boolean).join("  |  ")}
                      </p>
                    </div>
                    {nfa.needsMyAction && <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-semibold text-white">Your turn</span>}
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.tone}`}>{status.text}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </NfaLayout>
  );
}
