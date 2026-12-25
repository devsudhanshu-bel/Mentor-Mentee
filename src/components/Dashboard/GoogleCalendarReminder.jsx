import { useEffect, useState } from "react";
import { CalendarPlus } from "lucide-react";

import {
  getGoogleCalendarStatus,
  startGoogleCalendarConnect,
  syncGoogleCalendar,
} from "../../api/googleCalendar.api";
import { notifyError, notifySuccess } from "../../utils/notify";
import authStorage from "../../utils/storage";

const HIDE_DAYS = 14;

const TEXT = {
  NOT_CONNECTED: {
    title: "Get your mentor meetings in Google Calendar",
    body: "Connect once and new meetings are added for you, with reminders before they start. You can use any Google account.",
    action: "Connect Google Calendar",
  },
  RECONNECT: {
    title: "Your Google Calendar has stopped syncing",
    body: "Google ended the portal's access, so new meetings are not being added. Connect again to fix it.",
    action: "Connect again",
  },
  CALENDAR_DELETED: {
    title: "Your meeting calendar was deleted in Google",
    body: "New meetings are not being added to Google Calendar. You can put the calendar back with your upcoming meetings.",
    action: "Put it back",
  },
};

// Kept per account and per problem: hiding the invitation must not hide a
// later message that syncing has stopped.
const hideKey = (reason) => {
  let userId = "";
  try {
    userId = JSON.parse(authStorage.getItem("user") || "{}").id;
  } catch {
    /* unreadable: one shared key is fine */
  }
  return `googleCalendarReminder:${userId}:${reason}`;
};

const isHidden = (reason) => {
  try {
    return Number(localStorage.getItem(hideKey(reason))) > Date.now();
  } catch {
    return false;
  }
};

/** Asks a student to connect Google Calendar, or to repair a stopped sync. */
const GoogleCalendarReminder = () => {
  const [reason, setReason] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getGoogleCalendarStatus()
      .then((status) => {
        if (!status.available) return;
        const next = status.connected ? status.status : "NOT_CONNECTED";
        if (TEXT[next] && !isHidden(next)) setReason(next);
      })
      .catch(() => {}); // the dashboard works without it
  }, []);

  if (!reason) return null;

  const { title, body, action } = TEXT[reason];

  const hide = () => {
    try {
      localStorage.setItem(hideKey(reason), String(Date.now() + HIDE_DAYS * 24 * 60 * 60 * 1000));
    } catch {
      /* storage blocked: hidden until the page is reloaded */
    }
    setReason(null);
  };

  const handleAction = async () => {
    setBusy(true);
    try {
      if (reason === "CALENDAR_DELETED") {
        await syncGoogleCalendar();
        notifySuccess("Your meetings are being added to Google Calendar.");
        setReason(null);
      } else {
        const { url } = await startGoogleCalendarConnect();
        window.location.assign(url);
      }
    } catch (error) {
      notifyError(error.response?.data?.message || "Google Calendar could not be reached. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Google Calendar reminder"
      className="flex w-full min-w-0 flex-col gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <CalendarPlus size={20} className="mt-0.5 shrink-0 text-blue-600" />
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          <p className="mt-0.5 text-sm text-slate-600">{body}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleAction}
          disabled={busy}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
        >
          {action}
        </button>
        <button
          type="button"
          onClick={hide}
          className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-blue-100"
        >
          Not now
        </button>
      </div>
    </section>
  );
};

export default GoogleCalendarReminder;
