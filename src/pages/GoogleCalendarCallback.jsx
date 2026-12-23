import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { finishGoogleCalendarConnect } from "../api/googleCalendar.api";
import authStorage from "../utils/storage";
import { notifyError, notifySuccess } from "../utils/notify";

/**
 * Google returns here after sign-in. The code is handed to the API from this
 * page because the login cookie is not sent on a redirect from another site.
 */
const GoogleCalendarCallback = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const started = useRef(false);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const [error, setError] = useState(
    code ? "" : "Google Calendar was not connected because access was not allowed.",
  );

  const calendarPage =
    authStorage.getItem("userRole") === "MENTOR" ? "/mentor/meetings" : "/student/mentor-meetings";

  useEffect(() => {
    if (!code || started.current) return;
    started.current = true; // a code works only once

    finishGoogleCalendarConnect({ code, state })
      .then((status) => {
        if (status.syncPending) notifyError("Connected. Your meetings will be added as soon as Google responds.");
        else notifySuccess("Your meetings are now in Google Calendar.");
        navigate(calendarPage, { replace: true });
      })
      .catch((err) =>
        setError(err.response?.data?.message || "Google Calendar could not be connected. Please try again."),
      );
  }, [code, state, navigate, calendarPage]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-lg font-bold text-[#142970]">Google Calendar</h1>
        {error ? (
          <>
            <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>
            <Link to={calendarPage} className="mt-5 inline-block text-sm font-semibold text-blue-600 hover:underline">
              Back to meetings
            </Link>
          </>
        ) : (
          <p role="status" className="mt-3 text-sm text-slate-600">Adding your upcoming meetings…</p>
        )}
      </div>
    </main>
  );
};

export default GoogleCalendarCallback;
