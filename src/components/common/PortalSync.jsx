import { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshCw,
  X,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Bookmark,
  Copy,
} from "lucide-react";

import {
  cancelPortalSync,
  commitPortalSync,
  getPortalSyncStatus,
  ingestPortalSnapshot,
  openPortalBrowser,
  startPortalSync,
} from "../../api/portalSync.api";

/* ==========================================================
   PER-TYPE COPY
   Edit the steps here to match the exact ESPro / Knowledge Pro
   menu path students should follow.
========================================================== */

const COPY = {
  attendance: {
    title: "Sync attendance from ESPro",
    login: "Log in to your ESPro for attendance",
    portalUrl: "https://cue.christuniversity.in/main/home",
    portalName: "ESPro",
    steps: [
      "Click “Open ESPro” (or the login link). ESPro opens in a new tab of this browser.",
      "Log in there with your own account and complete the verification if asked.",
      "Come back here and click “Fetch all completed semesters”. It goes through each completed semester on ESPro by itself (switching to Course Overview where needed). Your current semester is never synced.",
      "When it says “Finished”, click Review, check the numbers for each semester, then Save.",
    ],
    columns: [
      ["courseCode", "Code"],
      ["subjectName", "Subject"],
      ["classesHeld", "Held"],
      ["classesAttended", "Attended"],
    ],
  },
  academics: {
    title: "Sync marks from Knowledge Pro",
    login: "Log in to your Knowledge Pro for marks",
    portalUrl: "https://kp.christuniversity.in/KnowledgePro/StudentLogin.do",
    portalName: "Knowledge Pro",
    steps: [
      "Click the login link. Knowledge Pro opens in a new tab of this browser.",
      "Log in there with your own account (complete the verification if asked).",
      "Open the CIA marks and the final (ESE) marks card for each completed semester. Each page is read automatically.",
      "Come back here and click Review.",
    ],
    columns: [
      ["courseCode", "Code"],
      ["courseName", "Course"],
      ["credits", "Cr"],
      ["cia1", "CIA 1"],
      ["mse", "CIA 2"],
      ["cia3", "CIA 3"],
      ["ese", "ESE"],
      ["totalMarksObtained", "Total"],
      ["grade", "Grade"],
    ],
  },
};

const CHANNEL = "mm-portal-sync";

const errorText = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

/* ==========================================================
   BOOKMARKLET
   Runs on the student's own portal tab: reads the visible text and every
   innermost table (including same-origin frames), copies it to the
   clipboard as a fallback, and hands it to this app's receiver window.
   It does not click, type or send anything anywhere else.
========================================================== */

const buildBookmarklet = (origin) => {
  const receiver = `${origin}/portal-sync/receive`;
  const code = `(()=>{const R=${JSON.stringify(receiver)},O=new URL(R).origin;const c=s=>String(s||'').replace(/\\s+/g,' ').trim();const snap=d=>({url:(d.location&&d.location.href)||location.href,title:d.title||'',text:c(d.body?d.body.innerText:'').slice(0,20000),tables:[].slice.call(d.querySelectorAll('table')).filter(t=>!t.querySelector('table')).map(t=>{let x='';try{const r=d.createRange();r.setStart(d.body,0);r.setEndBefore(t);x=c(r.toString()).slice(-400)}catch(e){}return{context:x,rows:[].slice.call(t.rows).map(tr=>[].slice.call(tr.cells).map(td=>c(td.innerText||td.textContent))).filter(r=>r.some(Boolean))}}).filter(t=>t.rows.length>1)});const docs=[];const walk=w=>{let d;try{d=w.document}catch(e){return}if(d)docs.push(d);for(let i=0;i<w.frames.length;i++)walk(w.frames[i])};walk(window);const data={url:location.href,snapshots:docs.map(snap)};try{navigator.clipboard.writeText(JSON.stringify(data)).catch(()=>{})}catch(e){}const w=window.open(R,'mm_portal_sync','width=480,height=320');if(!w){alert('Pop-up blocked. Allow pop-ups for this site, or use Paste page data in Mentor-Mentee (the page data was copied).');return}const on=e=>{if(e.source===w&&e.origin===O&&e.data&&e.data.type==='mm-portal-sync-ready'){w.postMessage({type:'mm-portal-sync-data',payload:data},O);removeEventListener('message',on)}};addEventListener('message',on)})()`;
  return `javascript:${encodeURIComponent(code)}`;
};

/* ==========================================================
   BUTTON
========================================================== */

export const PortalSyncButton = ({ type, onSynced }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0B63F6] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
      >
        <RefreshCw size={16} />
        Sync
      </button>

      {open && (
        <PortalSyncModal type={type} onClose={() => setOpen(false)} onSynced={onSynced} />
      )}
    </>
  );
};

/* ==========================================================
   MODAL: waiting (bookmark) -> review -> done
========================================================== */

const PortalSyncModal = ({ type, onClose, onSynced }) => {
  const copy = COPY[type];
  const [step, setStep] = useState("starting");
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [choices, setChoices] = useState({});
  const [saved, setSaved] = useState([]);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [extensionReady, setExtensionReady] = useState(false);
  const [fetchProgress, setFetchProgress] = useState(null);
  const [extensionInfo, setExtensionInfo] = useState(null);
  const [extensionVersion, setExtensionVersion] = useState("");

  // Ask the extension to step through every completed semester on ESPro.
  const startFetchAll = () => {
    setError("");
    setFetchProgress({ message: "Starting…", done: false, ok: true });
    window.postMessage({ source: "mm-app", type: "fetch-all" }, window.location.origin);
  };
  const bookmarkRef = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const data = await getPortalSyncStatus(type);
      setStatus(data);
      return data;
    } catch (err) {
      setError(errorText(err, "Could not read sync status."));
      return null;
    }
  }, [type]);

  // The server keeps a sync for 15 minutes and forgets it if it restarts.
  // If that happens while this popup is open, start a fresh one quietly.
  const restartSync = useCallback(async () => {
    const data = await startPortalSync(type);
    setStatus(data);
    setNotice("The sync was restarted. If your portal page is already open, reload it once.");
    return data;
  }, [type]);

  const ingest = useCallback(
    async (payload, { quiet = false } = {}) => {
      let result;
      try {
        result = await ingestPortalSnapshot(payload);
      } catch (err) {
        if (err?.response?.status !== 409) throw err;
        await restartSync(); // sync had ended: restart and send the page again
        result = await ingestPortalSnapshot(payload);
      }
      await refresh();
      const text = result.tablesFound
        ? `Received ${result.tablesFound} table(s) from ${result.portal}.`
        : `The page was received, but no ${type === "academics" ? "marks" : "attendance"} table was found on it.`;
      if (result.tablesFound || !quiet) setNotice(text);
      return { result, text };
    },
    [refresh, type, restartSync],
  );

  // Start a sync session as soon as the popup opens.
  useEffect(() => {
    let cancelled = false;
    startPortalSync(type)
      .then((data) => {
        if (cancelled) return;
        setStatus(data);
        setStep("waiting");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(errorText(err, "Could not start the sync."));
        setStep("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [type]);

  // React blocks javascript: URLs in JSX, so set the bookmark link directly.
  useEffect(() => {
    if (bookmarkRef.current) {
      bookmarkRef.current.setAttribute("href", buildBookmarklet(window.location.origin));
    }
  }, [step]);

  // While waiting, keep the found tables up to date (the sync window is read on the server).
  useEffect(() => {
    if (step !== "waiting") return undefined;
    const timer = setInterval(async () => {
      const data = await refresh();
      if (data?.status === "idle") restartSync().catch(() => {});
    }, 2500);
    return () => clearInterval(timer);
  }, [step, refresh, restartSync]);

  const handleOpenBrowser = async (event) => {
    event?.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = await openPortalBrowser(type);
      setStatus(data);
      setNotice(`A separate ${copy.portalName} sync window has opened on this computer. Log in there, then open the page.`);
    } catch (err) {
      setError(errorText(err, "Could not open the login window."));
    } finally {
      setBusy(false);
    }
  };

  // Detect the "Mentor-Mentee Portal Sync" browser extension.
  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      if (event.data?.source === "mm-ext" && event.data.type === "hello") {
        setExtensionReady(true);
        setExtensionVersion(String(event.data.version || ""));
      }
      if (event.data?.source === "mm-ext" && event.data.type === "diag") {
        const info = event.data.info || null;
        if (info?.lastCheckIn) {
          info.checkInAgeSeconds = Math.max(0, Math.round((Date.now() - info.lastCheckIn.at) / 1000));
        }
        setExtensionInfo(info);
      }
    };
    window.addEventListener("message", onMessage);
    window.postMessage({ source: "mm-app", type: "ping" }, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // While waiting, ask the extension what it is doing (shown as a status line).
  useEffect(() => {
    if (step !== "waiting" || !extensionReady) return undefined;
    const ask = () => window.postMessage({ source: "mm-app", type: "diag" }, window.location.origin);
    ask();
    const timer = setInterval(ask, 3000);
    return () => clearInterval(timer);
  }, [step, extensionReady]);

  // While waiting: tell the extension a sync is open, and take the tables it
  // reads from the student's portal tab automatically.
  useEffect(() => {
    if (step !== "waiting" || !extensionReady) return undefined;
    const origin = window.location.origin;
    window.postMessage({ source: "mm-app", type: "sync-state", active: true, syncType: type }, origin);

    const onMessage = async (event) => {
      if (event.source !== window || event.origin !== origin) return;
      if (event.data?.source !== "mm-ext") return;
      if (event.data.type === "fetch-progress") {
        setFetchProgress({ message: event.data.message, done: Boolean(event.data.done), ok: Boolean(event.data.ok) });
        return;
      }
      if (event.data.type !== "snapshot") return;
      try {
        await ingest(event.data.payload, { quiet: true });
        setError("");
      } catch (err) {
        setError(errorText(err, "Could not read that page."));
      }
    };
    window.addEventListener("message", onMessage);

    return () => {
      window.removeEventListener("message", onMessage);
      window.postMessage({ source: "mm-app", type: "sync-state", active: false, syncType: type }, origin);
    };
  }, [step, extensionReady, type, ingest]);

  // Receive page data relayed by the receiver window (same origin).
  useEffect(() => {
    if (step !== "waiting") return undefined;
    const channel = new BroadcastChannel(CHANNEL);
    channel.onmessage = async (event) => {
      if (event.data?.type !== "snapshot") return;
      try {
        const { text } = await ingest(event.data.payload);
        channel.postMessage({ type: "ack", ok: true, message: text });
      } catch (err) {
        const message = errorText(err, "Could not read that page.");
        setError(message);
        channel.postMessage({ type: "ack", ok: false, message });
      }
    };
    return () => channel.close();
  }, [step, ingest]);

  const handlePaste = async () => {
    setError("");
    let payload;
    try {
      payload = JSON.parse(pasteText);
    } catch {
      setError("That is not page data from the bookmark. Click the bookmark on your portal page, then paste here.");
      return;
    }
    setBusy(true);
    try {
      await ingest(payload);
      setPasteText("");
      setShowPaste(false);
    } catch (err) {
      setError(errorText(err, "Could not read the pasted data."));
    } finally {
      setBusy(false);
    }
  };

  const copyBookmark = async () => {
    try {
      await navigator.clipboard.writeText(buildBookmarklet(window.location.origin));
      setNotice("Bookmark code copied. Create a new bookmark and paste it as the URL.");
    } catch {
      setError("Could not copy. Drag the button to your bookmarks bar instead.");
    }
  };

  const handleReview = async () => {
    const data = (await refresh()) || status;
    const initial = {};
    (data?.groups || []).forEach((group) => {
      initial[group.key] = {
        include: group.suggestedSemester !== null,
        semester: group.suggestedSemester ?? "",
      };
    });
    setChoices(initial);
    setError("");
    setStep("review");
  };

  const handleSave = async () => {
    const selections = Object.entries(choices)
      .filter(([, choice]) => choice.include)
      .map(([key, choice]) => ({ key, semester: Number(choice.semester) }));

    if (!selections.length) return setError("Tick at least one table to save.");
    if (selections.some((s) => !s.semester)) return setError("Choose a semester for every ticked table.");
    const semesters = selections.map((s) => s.semester);
    if (new Set(semesters).size !== semesters.length) return setError("Each semester can be chosen only once.");

    setBusy(true);
    setError("");
    try {
      const data = await commitPortalSync(type, selections);
      setSaved(data?.saved || []);
      setStep("done");
      onSynced?.(data);
    } catch (err) {
      setError(errorText(err, "Could not save the synced data."));
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    if (step === "waiting" || step === "review") cancelPortalSync(type).catch(() => {});
    onClose();
  };

  const groups = status?.groups || [];

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 px-3 py-6 backdrop-blur-sm">
      <div className="flex h-[min(750px,90vh)] w-full max-w-3xl min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#142970]">{copy.title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              You log in to the portal yourself. Your portal password is never sent to this app.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 [scrollbar-gutter:stable]">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-600">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          {step === "starting" && <p className="text-sm text-slate-500">Starting sync…</p>}

          {step === "failed" && (
            <div className="flex justify-end">
              <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                Close
              </button>
            </div>
          )}

          {/* WAITING FOR THE BOOKMARK */}
          {step === "waiting" && (
            <>
              <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-[#0B63F6]">{copy.login}</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Login link:{" "}
                      <a
                        href={copy.portalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all font-medium text-[#0B63F6] underline underline-offset-2"
                      >
                        {copy.portalUrl}
                      </a>
                    </p>
                  </div>
                  <a
                    href={copy.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B63F6] px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
                  >
                    <ExternalLink size={14} />
                    Open {copy.portalName}
                  </a>
                </div>
                <p className={`mt-2 text-xs ${extensionReady ? "text-emerald-700" : "text-amber-700"}`}>
                  {extensionReady
                    ? `Portal Sync extension connected. ${copy.portalName} opens in a new tab of this browser; after you log in, its pages are read automatically.`
                    : `The Portal Sync extension was not found in this browser. Install it to read the ${copy.portalName} tab automatically, or use the bookmark under “Other ways to sync”.`}
                </p>
                {status?.browserOpen && (
                  <p className="mt-1 text-xs text-slate-500">A separate {copy.portalName} sync window is also open on this computer.</p>
                )}
                {extensionReady && type === "attendance" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-blue-100 pt-3">
                    <button
                      type="button"
                      onClick={startFetchAll}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#142970] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0f1f57] disabled:opacity-60"
                    >
                      <RefreshCw size={14} className={fetchProgress && !fetchProgress.done ? "animate-spin" : ""} />
                      Fetch all completed semesters
                    </button>
                    <span className="text-xs text-slate-500">
                      After logging in, this reads every completed semester on ESPro for you.
                    </span>
                  </div>
                )}
                {extensionReady && (
                  <p className="mt-2 rounded-lg bg-white/70 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-slate-500">
                    Extension v{extensionInfo?.version || extensionVersion || "?"} in use
                    {" · "}
                    {extensionInfo
                      ? `${copy.portalName} tabs: ${extensionInfo.portalTabs.length}${
                          extensionInfo.portalTabs.length ? ` (${extensionInfo.portalTabs.join(", ")})` : ""
                        }`
                      : "checking…"}
                    {extensionInfo?.lastCommand
                      ? ` · last Fetch sent to: ${String(extensionInfo.lastCommand.target).replace(/^https?:\/\//, "").split(/[?#]/)[0]}`
                      : ""}
                    {extensionInfo?.fetchState
                      ? ` · fetch: ${extensionInfo.fetchState.message}`
                      : extensionInfo?.fetchPending
                        ? " · fetch: waiting for you to log in"
                        : ""}
                  </p>
                )}
                {fetchProgress && (
                  <p
                    className={`mt-2 text-xs ${
                      fetchProgress.done ? (fetchProgress.ok ? "text-emerald-700" : "text-red-600") : "text-slate-600"
                    }`}
                  >
                    {fetchProgress.message}
                  </p>
                )}
              </div>

              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600">
                {copy.steps.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ol>

              <details className="rounded-xl border border-dashed border-slate-300 px-4 py-3">
                <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Other ways to sync
                </summary>
                <p className="mt-2 text-xs text-slate-500">
                  No extension? Drag this bookmark to your bookmarks bar and click it on the {copy.portalName} page:
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <a
                    ref={bookmarkRef}
                    onClick={(e) => {
                      e.preventDefault();
                      setNotice("Drag the button to your bookmarks bar instead of clicking it here.");
                    }}
                    className="inline-flex cursor-grab items-center gap-1.5 rounded-lg bg-[#142970] px-3 py-1.5 text-sm font-semibold text-white"
                  >
                    <Bookmark size={14} />
                    Send to Mentor-Mentee
                  </a>
                  <button
                    type="button"
                    onClick={copyBookmark}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                  >
                    <Copy size={13} />
                    Copy bookmark code
                  </button>
                </div>
                {status?.syncBrowserAvailable && (
                  <>
                    <p className="mt-3 text-xs text-slate-500">
                      Or open a separate sync window on this computer (local use only; the portal's verification may not accept it):
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenBrowser}
                      disabled={busy}
                      className="mt-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-60"
                    >
                      {busy ? "Opening…" : "Open separate sync window"}
                    </button>
                  </>
                )}
              </details>

              {notice && (
                <div className="rounded-xl border border-blue-100 bg-white px-3 py-2 text-xs text-slate-600">{notice}</div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                <StatusPill
                  ok={groups.length > 0}
                  text={
                    groups.length
                      ? `${groups.length} ${type === "academics" ? "marks card(s)" : "attendance table(s)"} received`
                      : `Waiting for ${type === "academics" ? "a final marks card" : "the attendance table"}…`
                  }
                />
                {type === "academics" && (
                  <StatusPill
                    ok={status?.ciaTablesSeen > 0}
                    text={status?.ciaTablesSeen ? `${status.ciaTablesSeen} CIA table(s) received` : "Waiting for CIA marks…"}
                  />
                )}
                {status?.identityRequired && (
                  <StatusPill
                    ok={status?.identityVerified}
                    icon={status?.identityVerified ? ShieldCheck : undefined}
                    text={status?.identityVerified ? "Your register number was found" : "Waiting to see your register number…"}
                  />
                )}
              </div>

              <p className="text-xs text-slate-400">
                Pages received: {status?.pagesReceived ?? 0}
                {status?.lastPage ? ` · last: ${status.lastPage.url} (${status.lastPage.tablesFound} table(s))` : ""}
              </p>

              <div>
                <button
                  type="button"
                  onClick={() => setShowPaste((value) => !value)}
                  className="text-xs font-semibold text-slate-500 underline-offset-2 hover:underline"
                >
                  {showPaste ? "Hide paste box" : "Bookmark didn’t open a window? Paste page data"}
                </button>
                {showPaste && (
                  <div className="mt-2 space-y-2">
                    <textarea
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                      rows={4}
                      placeholder="The bookmark copies the page data. Paste it here (Ctrl+V)."
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handlePaste}
                      disabled={busy || !pasteText.trim()}
                      className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Use pasted data
                    </button>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={handleClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleReview}
                  disabled={!groups.length}
                  className="rounded-xl bg-[#0B63F6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  Review
                </button>
              </div>
            </>
          )}

          {/* REVIEW */}
          {step === "review" && (
            <>
              <p className="text-sm text-slate-600">
                Check the data and the semester it belongs to.{" "}
                {`Only completed semesters are synced (1–${(status?.currentSemester || 1) - 1}); the current semester (${status?.currentSemester}) is not.`}
                {type === "attendance" &&
                  " Each subject's main total is saved; its Theory / Practical breakdown is already included in that total and is not added separately."}
                {type === "academics" && " Only subjects on the final marks card are saved."}
              </p>

              {!status?.identityVerified && status?.identityRequired && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-700">
                  Your register number has not been seen on a page you sent yet. Click the bookmark on a portal page that shows it (e.g. your profile), then save.
                </div>
              )}

              {groups.map((group) => {
                const choice = choices[group.key] || { include: false, semester: "" };
                if (group.isCurrentSemester) {
                  return (
                    <div key={group.key} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500">
                      {group.subjects.length} subject(s) found for Semester {group.detectedSemester}, your current
                      semester. The current semester is not synced.
                    </div>
                  );
                }
                return (
                  <div key={group.key} className="rounded-xl border border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3 py-2">
                      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={choice.include}
                          onChange={(e) =>
                            setChoices((prev) => ({ ...prev, [group.key]: { ...choice, include: e.target.checked } }))
                          }
                        />
                        {group.subjects.length} subject(s)
                        {group.detectedSemester ? ` · found as Semester ${group.detectedSemester}` : " · semester not detected"}
                        {type === "academics" && ` · CIA matched ${group.ciaMatchedCount}/${group.subjects.length}`}
                      </label>
                      <select
                        value={choice.semester}
                        onChange={(e) =>
                          setChoices((prev) => ({ ...prev, [group.key]: { ...choice, semester: e.target.value, include: true } }))
                        }
                        className="rounded-lg border border-slate-200 px-2 py-1 text-sm"
                      >
                        <option value="">Save to semester…</option>
                        {(status?.allowedSemesters || []).map((n) => (
                          <option key={n} value={n}>
                            Semester {n}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="max-h-64 overflow-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="sticky top-0 bg-slate-50 text-slate-500">
                          <tr>
                            {copy.columns.map(([, label]) => (
                              <th key={label} className="px-3 py-2 font-semibold">
                                {label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {group.subjects.map((subject, index) => (
                            <tr key={`${subject.courseCode}-${index}`} className="border-t border-slate-100">
                              {copy.columns.map(([field, label]) => (
                                <td key={label} className="px-3 py-1.5 text-slate-700">
                                  {subject[field] ?? "—"}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setStep("waiting")} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100">
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={busy}
                  className="rounded-xl bg-[#0B63F6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {busy ? "Saving…" : "Save"}
                </button>
              </div>
            </>
          )}

          {/* DONE */}
          {step === "done" && (
            <>
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={20} />
                <div className="text-sm text-emerald-800">
                  <p className="font-semibold">Synced successfully</p>
                  <ul className="mt-1 space-y-0.5">
                    {saved.map((item) => (
                      <li key={item.semester}>
                        Semester {item.semester}: {item.subjects} subject(s)
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={onClose} className="rounded-xl bg-[#0B63F6] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                  Done
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const StatusPill = ({ ok, text, icon: Icon = ok ? CheckCircle2 : RefreshCw }) => (
  <div
    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
      ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-500"
    }`}
  >
    <Icon size={14} className={ok ? "" : "animate-spin"} />
    {text}
  </div>
);

export default PortalSyncButton;
