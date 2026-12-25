import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileUp, LoaderCircle } from "lucide-react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";

import { errorText, getNfa, saveNfa } from "../../api/nfa.api";
import NfaLayout from "../../components/nfa/NfaLayout";
import RichTextEditor from "../../components/nfa/RichTextEditor";
import { card, input, label, primary, secondary, today } from "../../components/nfa/ui";
import { readNfaFile } from "../../utils/nfaContent";

const academicYear = () => {
  const now = new Date();
  const start = now.getFullYear() - (now.getMonth() < 5 ? 1 : 0);
  return `${start % 100}-${(start + 1) % 100}`;
};

const newNfa = () => ({
  title: "",
  refNo: `NFA/${academicYear()}/CU/SOET/ADSE/`,
  nfaDate: today(),
  body: [
    { type: "p", runs: [{ text: "Write the purpose and details of the request here." }] },
    { type: "p", runs: [{ text: "Total Budget: ", b: true }] },
    { type: "p", runs: [{ text: "This may kindly be permitted and approved.", b: true, i: true }] },
  ],
  annexure: [],
});

export default function NfaEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const body = useRef(null);
  const annexure = useRef(null);

  const [form, setForm] = useState(() => (id ? null : newNfa()));
  const [source, setSource] = useState(0); // Remounts the editors after an import.
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!id) return undefined;
    let active = true;
    getNfa(id)
      .then((nfa) => {
        if (!active) return;
        if (nfa.canEdit) setForm(nfa);
        else navigate(`/nfa/${id}`, { replace: true });
      })
      .catch((failure) => active && setError(errorText(failure, "Unable to open this NFA.")));
    return () => { active = false; };
  }, [id, navigate]);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (key) => (event) => {
    setForm({ ...form, [key]: event.target.value });
    setDirty(true);
  };

  const importFile = async (event) => {
    const [file] = event.target.files;
    event.target.value = "";
    if (!file) return;
    if (!/\.(docx|pdf|jpe?g|png|webp)$/i.test(file.name)) {
      setError("Choose a Word (.docx), PDF, JPG or PNG file. Save an older .doc as .docx first.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("This file is too large. The limit is 20 MB.");
      return;
    }
    if (dirty && !window.confirm("Replace what you have typed with this file?")) return;
    setBusy("file");
    setError("");
    setNotice("Reading the file.");
    try {
      const { warnings, scanned, plainTables, ...parsed } = await readNfaFile(file, setNotice);
      setForm({
        title: parsed.title || form.title,
        refNo: parsed.refNo || form.refNo,
        nfaDate: parsed.nfaDate || form.nfaDate,
        body: parsed.body,
        annexure: parsed.annexure,
      });
      setSource((value) => value + 1);
      setDirty(true);
      setNotice(
        [
          "File read. Please check every field before you continue.",
          scanned && "It was read from a picture, so check names, numbers and amounts closely.",
          plainTables && "Tables come in as plain lines; use the Table button to redo them.",
          warnings.length && `Not found: ${warnings.join(", ")}.`,
        ].filter(Boolean).join(" ")
      );
    } catch (failure) {
      setNotice("");
      setError(failure.userMessage || "This file could not be read. Check that it opens on your computer and is not password protected.");
    } finally {
      setBusy("");
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setBusy("save");
    setError("");
    try {
      const saved = await saveNfa(id, {
        title: form.title,
        refNo: form.refNo,
        nfaDate: form.nfaDate,
        body: body.current.getBlocks(),
        annexure: annexure.current.getBlocks(),
      });
      setDirty(false);
      navigate(`/nfa/${saved.id}`, { replace: Boolean(id) });
    } catch (failure) {
      setError(errorText(failure, "Unable to save this NFA."));
      setBusy("");
    }
  };

  const back = () => {
    if (!dirty || window.confirm("Leave without saving your changes?")) navigate(id ? `/nfa/${id}` : "/nfa");
  };

  const uploadButton = (
    <label className={`${params.get("upload") && !source ? primary : secondary} cursor-pointer focus-within:ring-2 focus-within:ring-blue-300`}>
      {busy === "file" ? <LoaderCircle size={16} className="animate-spin" /> : <FileUp size={16} />} Upload Word, PDF or image
      <input type="file" accept=".docx,.pdf,.jpg,.jpeg,.png,.webp" onChange={importFile} disabled={Boolean(busy)} className="sr-only" />
    </label>
  );

  return (
    <NfaLayout>
      <button type="button" onClick={back} className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-600">
        <ArrowLeft size={16} /> Back
      </button>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{id ? "Edit NFA" : "New NFA"}</h1>
          <p className="mt-1 text-sm text-slate-500">The college heading, closing line and signature spots are added for you.</p>
        </div>
        {form && uploadButton}
      </div>

      {notice && <p role="status" className="mb-4 rounded-xl bg-blue-50 px-4 py-3 text-sm text-blue-800">{notice}</p>}
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {form && (
        <form onSubmit={save} className={`${card} space-y-5`}>
          <div>
            <label htmlFor="nfa-title" className={label}>Title (shown in the box)</label>
            <input id="nfa-title" className={input} value={form.title} onChange={set("title")} placeholder="CAADS - NEXUS" maxLength={200} required />
          </div>
          <div className="grid gap-5 md:grid-cols-[1fr_220px]">
            <div>
              <label htmlFor="nfa-ref" className={label}>Reference number</label>
              <input id="nfa-ref" className={input} value={form.refNo} onChange={set("refNo")} maxLength={120} />
            </div>
            <div>
              <label htmlFor="nfa-date" className={label}>Date</label>
              <input id="nfa-date" type="date" className={input} value={form.nfaDate} onChange={set("nfaDate")} required />
            </div>
          </div>
          <div>
            <span className={label}>Note</span>
            <RichTextEditor key={`body-${source}`} ref={body} initial={form.body} label="Note" minHeight={300} onChange={() => setDirty(true)} />
          </div>
          <div>
            <span className={label}>Annexure (optional, printed on a new page)</span>
            <RichTextEditor key={`annexure-${source}`} ref={annexure} initial={form.annexure} label="Annexure" minHeight={120} onChange={() => setDirty(true)} />
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <button type="button" onClick={back} className={secondary}>Cancel</button>
            <button type="submit" disabled={Boolean(busy)} className={primary}>
              {busy === "save" && <LoaderCircle size={16} className="animate-spin" />} Save and preview
            </button>
          </div>
        </form>
      )}
    </NfaLayout>
  );
}
