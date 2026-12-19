import { useEffect, useState } from "react";

/* ==========================================================
   PORTAL SYNC RECEIVER  (/portal-sync/receive)

   Opened by the "Send to Mentor-Mentee" bookmark from the student's own
   ESPro / Knowledge Pro tab. It accepts the page data ONLY from a
   christuniversity.in page, then hands it to the Mentor-Mentee tab that has
   the Sync popup open (same origin, via BroadcastChannel). That tab sends it
   to the backend with the student's session. This page needs no login and
   never calls the API itself.
========================================================== */

export const PORTAL_SYNC_CHANNEL = "mm-portal-sync";

const isPortalOrigin = (origin) => {
  try {
    const { protocol, hostname } = new URL(origin);
    return (
      (protocol === "https:" || protocol === "http:") &&
      (hostname === "christuniversity.in" || hostname.endsWith(".christuniversity.in"))
    );
  } catch {
    return false;
  }
};

const PortalSyncReceiver = () => {
  const [state, setState] = useState("waiting"); // waiting | relaying | done | error | nodata
  const [message, setMessage] = useState("");

  useEffect(() => {
    let finished = false;
    const channel = new BroadcastChannel(PORTAL_SYNC_CHANNEL);
    let ackTimer;

    channel.onmessage = (event) => {
      const data = event.data || {};
      if (data.type !== "ack" || finished) return;
      finished = true;
      clearTimeout(ackTimer);
      if (data.ok) {
        setState("done");
        setMessage(data.message || "Sent.");
        setTimeout(() => window.close(), 2500);
      } else {
        setState("error");
        setMessage(data.message || "Mentor-Mentee could not read this page.");
      }
    };

    const onMessage = (event) => {
      if (finished || event.data?.type !== "mm-portal-sync-data") return;
      if (!isPortalOrigin(event.origin)) return; // only university portal pages
      setState("relaying");
      channel.postMessage({ type: "snapshot", payload: event.data.payload });
      ackTimer = setTimeout(() => {
        if (finished) return;
        finished = true;
        setState("error");
        setMessage(
          "No Mentor-Mentee tab with the Sync popup open was found. Open Attendance or Academics, click Sync, then click the bookmark again.",
        );
      }, 5000);
    };

    window.addEventListener("message", onMessage);
    if (window.opener) {
      // Tell the portal tab we are ready (no data is sent in this direction).
      window.opener.postMessage({ type: "mm-portal-sync-ready" }, "*");
    }
    const noDataTimer = setTimeout(() => {
      setState((current) => (current === "waiting" ? "nodata" : current));
    }, 6000);

    return () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(noDataTimer);
      clearTimeout(ackTimer);
      channel.close();
    };
  }, []);

  const tone =
    state === "done"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : state === "error" || state === "nodata"
        ? "border-red-200 bg-red-50 text-red-700"
        : "border-blue-100 bg-blue-50 text-[#0B63F6]";

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className={`w-full max-w-sm rounded-2xl border px-5 py-5 text-sm shadow-sm ${tone}`}>
        <p className="font-semibold">Mentor-Mentee sync</p>
        <p className="mt-1">
          {state === "waiting" && "Reading your portal page…"}
          {state === "relaying" && "Sending to Mentor-Mentee…"}
          {state === "done" && `${message} You can close this window.`}
          {state === "error" && message}
          {state === "nodata" &&
            "Nothing was received. Click the bookmark while you are on your ESPro or Knowledge Pro page. If it still fails, use “Paste page data” in the Sync popup (the bookmark also copies the page data)."}
        </p>
      </div>
    </div>
  );
};

export default PortalSyncReceiver;
