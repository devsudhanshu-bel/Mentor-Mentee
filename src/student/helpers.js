// Small helpers shared by the student pages.
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";

import { getFriendlyErrorMessage } from "../utils/errorMessage";

export const MINIMUM = 75; // attendance needed, in percent

// The two-part switches at the top of Studies and You.
/** Marks and Attendance; the semester that is open stays open when switching. */
export const studiesFor = (semester) => {
  const at = semester ? `?semester=${semester}` : "";
  return [["Marks", `/student/academics${at}`], ["Attendance", `/student/attendance${at}`]];
};
export const YOU = [["Profile", "/student/profile"], ["Settings", "/student/settings"]];

/** Switches the student look on while a page is open. */
export const useStudentLook = () => {
  useLayoutEffect(() => {
    document.body.classList.add("sui");
    // FontSizeSettings writes a fixed size onto every element of the older pages.
    for (const element of document.querySelectorAll("[data-mm-font-base]")) {
      element.style.removeProperty("font-size");
      element.removeAttribute("data-mm-font-base");
    }
    return () => document.body.classList.remove("sui");
  }, []);
};

/** What the page frame already loaded: the student's own profile. */
export const useStudent = () => useOutletContext();

/** Loads data once and again on reload(); old data stays visible meanwhile. */
export const useLoad = (load) => {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const reload = useCallback(
    () =>
      load()
        .then((data) => setState({ data, error: "", loading: false }))
        .catch((error) => setState((old) => ({ ...old, error: messageOf(error), loading: false }))),
    [load],
  );
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload };
};

export const messageOf = (error, fallback) => {
  // "Validation failed." says nothing; the reason is in the list next to it.
  const reason = error?.response?.status < 500 && [error.response.data?.errors].flat()[0];
  const detail = reason?.message ?? reason;
  if (typeof detail === "string" && /^validation failed/i.test(error.response.data?.message ?? "")) return detail;
  return error?.response || error?.isAxiosError ? getFriendlyErrorMessage(error, fallback) : error?.message || fallback || "Something went wrong. Please try again.";
};

/** Removes the { success, data } wrapper the server puts around its answers. */
export const unwrap = (response) => {
  let value = response;
  while (value && typeof value === "object" && !Array.isArray(value) && value.data !== undefined) value = value.data;
  return value;
};

export const listOf = (response, key) => {
  const value = unwrap(response);
  return Array.isArray(value) ? value : Array.isArray(value?.[key]) ? value[key] : [];
};

const asDate = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
};
export const dateText = (value, options = { day: "numeric", month: "short", year: "numeric" }) =>
  asDate(value)?.toLocaleDateString("en-IN", options) ?? "";
export const timeText = (value) => asDate(value)?.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) ?? "";

export const initialsOf = (name = "") =>
  name.split(/\s+/).filter((part) => /^\p{L}/u.test(part) && !/^(dr|mr|ms|mrs|prof)\.?$/i.test(part)).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";

// ---------- Attendance ----------

/** Never rounds a value below the minimum up to it. */
export const percentText = (value) => {
  const rounded = Math.round(value);
  return `${value < MINIMUM && rounded >= MINIMUM ? Math.floor(value) : rounded}%`;
};
export const percentOf = (attended, held) => (held > 0 ? Math.min(100, (attended / held) * 100) : 0);

/** How many more classes can be missed, or must be attended, to stay at the minimum. */
export const nextStep = (attended, held) => {
  if (!held) return { miss: 0, attend: 0, tone: "sand", text: "No classes yet" };
  if (attended * 100 >= held * MINIMUM) {
    const miss = Math.floor((attended * 100) / MINIMUM - held);
    return { miss, attend: 0, tone: miss < 3 ? "butter" : "sage", text: `Can miss ${miss}` };
  }
  const attend = Math.ceil((held * MINIMUM - attended * 100) / (100 - MINIMUM));
  return { miss: 0, attend, tone: "peach", text: `Attend next ${attend}` };
};

/** A project whose last day has passed without any work sent. */
export const isLate = (project) =>
  Boolean(project.deadline) && !project.submittedAt && statusOf(project) !== "COMPLETED" && new Date(String(project.deadline).slice(0, 10) + "T23:59:59") < new Date();

// ---------- Meetings ----------

const CLOSED = ["COMPLETED", "CANCELLED", "CANCELED", "NO_SHOW"];
export const statusOf = (item) => String(item?.status ?? "").toUpperCase();

export const nextMeetings = (meetings) =>
  meetings
    .filter((meeting) => new Date(meeting.endAt ?? meeting.startAt).getTime() >= Date.now() && !CLOSED.includes(statusOf(meeting)))
    .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));

export const pastMeetings = (meetings) =>
  meetings
    .filter((meeting) => new Date(meeting.endAt ?? meeting.startAt).getTime() < Date.now() && !/^CANCELL?ED$/.test(statusOf(meeting)))
    .sort((a, b) => new Date(b.startAt) - new Date(a.startAt));

export const mentorOf = (meeting) => meeting?.teachers?.fullName ?? meeting?.mentor?.fullName ?? "";
export const placeOf = (meeting) => (meeting?.mode === "ONLINE" ? "Online" : meeting?.venue || meeting?.location || "");
export const meetingLinkOf = (meeting) => (/^https:\/\//i.test(meeting?.meetingLink ?? "") ? meeting.meetingLink : "");

// ---------- Portfolio ----------

export const KINDS = {
  CERTIFICATES: { label: "Certificate", group: "Certificates" },
  CO_CURRICULAR: { label: "Co-curricular", group: "Activities" },
  EXTRA_CURRICULAR: { label: "Extra-curricular", group: "Activities" },
  RESEARCH: { label: "Research", group: "Research" },
  AWARDS: { label: "Award", group: "Awards" },
};
export const kindOf = (item) => KINDS[item.category] ?? { label: "Document", group: "Documents" };

/** Review state of a piece of work, in the student's words. */
export const reviewOf = (item) => {
  if (!KINDS[item.category]) return { key: "saved", text: "Saved", tone: "sand" };
  const status = String(item.researchReviewStatus ?? "").toUpperCase();
  if (["VERIFIED", "APPROVED"].includes(status)) return { key: "verified", text: "Verified", tone: "sage" };
  if (["CORRECTIONS_REQUESTED", "REJECTED"].includes(status)) return { key: "back", text: "Sent back", tone: "peach" };
  return { key: "review", text: "In review", tone: "butter" };
};

const INTERNSHIP_DOCUMENTS = [
  ["OFFER_LETTER", "Offer letter"],
  ["COMPLETION_CERTIFICATE", "Certificate"],
  ["COMPLETION_LETTER", "Completion letter"],
  ["FINAL_REPORT", "Final report"],
];
export const internshipDocuments = (internship) => {
  const done = internship.internshipType === "ALREADY_COMPLETED";
  return INTERNSHIP_DOCUMENTS.map(([type, name]) => ({
    type,
    name,
    uploaded: (internship.internship_documents ?? []).some(
      (item) => item.documentType === type && item.submissionStage === (type === "OFFER_LETTER" || done ? "INITIAL" : "COMPLETION"),
    ),
  }));
};
