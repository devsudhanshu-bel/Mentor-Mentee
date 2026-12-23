import { useEffect, useState } from "react";
import { CalendarCheck, CalendarPlus, RefreshCw } from "lucide-react";

import {
  disconnectGoogleCalendar,
  getGoogleCalendarStatus,
  startGoogleCalendarConnect,
  syncGoogleCalendar,
} from "../../api/googleCalendar.api";
import { confirmDialog, notifyError, notifySuccess } from "../../utils/notify";

const PROBLEMS = {
  RECONNECT: "Google access has ended. Connect again to keep syncing.",
  CALENDAR_DELETED: "The Mentor-Mentee calendar was deleted in Google.",
};

/** "Sync with Google Calendar" control, shown above the meeting calendars. */
const GoogleCalendarSync = () => {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getGoogleCalendarStatus()
      .then(setStatus)
      .catch(() => {}); // the page works without it
  }, []);

  if (!status?.available) return null;

  const run = async (action) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notifyError(error.response?.data?.message || "Google Calendar could not be reached. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const connect = () =>
    run(async () => {
      const { url } = await startGoogleCalendarConnect();
      window.location.assign(url);
    });

  const sync = () =>
    run(async () => {
      const next = await syncGoogleCalendar();
      setStatus(next);
      if (next.status === "ACTIVE" && !next.syncPending) notifySuccess("Google Calendar is up to date.");
      else if (next.syncPending) notifyError("Google did not respond. We will keep trying in the background.");
    });

  const disconnect = async () => {
    const confirmed = await confirmDialog(
      "This removes the Mentor-Mentee calendar from your Google account. Your meetings stay in the portal.",
      { title: "Disconnect Google Calendar?", confirmLabel: "Disconnect" },
    );
    if (confirmed) run(async () => setStatus(await disconnectGoogleCalendar()));
  };

  const mainButton =
    "inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60";
  const problem = PROBLEMS[status.status];

  if (!status.connected || status.status === "RECONNECT") {
    return (
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        {problem && <span className="text-xs text-amber-700">{problem}</span>}
        <button type="button" onClick={connect} disabled={busy} className={mainButton}>
          <CalendarPlus size={16} />
          Sync with Google Calendar
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-600">
      {problem ? (
        <span className="text-amber-700">{problem}</span>
      ) : (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <CalendarCheck size={15} className="shrink-0 text-emerald-600" />
          <span className="min-w-0 break-all">
            {status.syncPending ? "Sync pending for" : "Syncing to"} {status.googleEmail}
          </span>
        </span>
      )}
      <button
        type="button"
        onClick={sync}
        disabled={busy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
      >
        <RefreshCw size={13} className={busy ? "animate-spin" : ""} />
        Sync now
      </button>
      <button type="button" onClick={connect} disabled={busy} className="font-medium text-blue-600 hover:underline disabled:opacity-60">
        Change account
      </button>
      <button type="button" onClick={disconnect} disabled={busy} className="font-medium text-slate-500 hover:underline disabled:opacity-60">
        Disconnect
      </button>
    </div>
  );
};

export default GoogleCalendarSync;
