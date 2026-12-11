import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import WorkspaceHeader from "./WorkspaceHeader";
import WorkspaceSidebar from "./WorkspaceSidebar";
import WorkspaceRightPanel from "./WorkspaceRightPanel";

import NotesTab from "./NotesTab";
import DiscussionTab from "./DiscussionTab";
import FeedbackTab from "./FeedbackTab";
import FollowUpTab from "./FollowUpTab";
import EndMeetingModal from "./EndMeetingModal";

import meetingsService from "../../../services/meetingsService";
import { confirmDialog, notifyError, notifySuccess } from "../../../utils/notify";

// =========================================================
// HELPERS
// =========================================================

const getMeetingId = (meeting) =>
  meeting?.id ??
  meeting?.meetingId ??
  meeting?.meeting_id ??
  null;

const unwrapResponse = (response) => {
  let result = response;

  for (let i = 0; i < 5; i += 1) {
    if (
      result &&
      typeof result === "object" &&
      !Array.isArray(result) &&
      result.data !== undefined &&
      (
        result.success !== undefined ||
        result.message !== undefined ||
        Object.keys(result).length === 1
      )
    ) {
      result = result.data;
    } else {
      break;
    }
  }

  return result;
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message ??
  error?.response?.data?.error ??
  error?.message ??
  fallback;

const normalizeStatus = (status) =>
  String(status ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, "_");

const getInitialNotes = (meeting) => {
  const value =
    meeting?.notes ??
    meeting?.meetingNotes ??
    meeting?.meeting_notes ??
    meeting?.mentorMeetingNotes ??
    meeting?.mentor_meeting_notes ??
    "";

  if (Array.isArray(value)) {
    return value[0]?.content ?? "";
  }

  return typeof value === "string"
    ? value
    : value?.content ?? "";
};

const getDiscussionRecords = (meeting) => {
  const points =
    meeting?.discussionPoints ??
    meeting?.discussion_points ??
    meeting?.mentorMeetingDiscussionPoints ??
    meeting?.mentor_meeting_discussion_points ??
    [];

  if (!Array.isArray(points)) return [];

  return points.map((point, index) =>
    typeof point === "string"
      ? {
          id: null,
          content: point,
          localKey: `discussion-${index}-${point}`,
        }
      : point
  );
};

const getPointContent = (point) =>
  typeof point === "string"
    ? point
    : point?.content ?? point?.text ?? "";

const getRecordId = (record) =>
  record?.id ??
  record?.discussionPointId ??
  record?.discussion_point_id ??
  null;

const getFeedbackData = (meeting) => {
  const value =
    meeting?.feedback ??
    meeting?.mentorFeedback ??
    meeting?.mentor_feedback ??
    meeting?.mentorMeetingFeedback ??
    meeting?.mentor_meeting_feedback ??
    null;

  return Array.isArray(value)
    ? value[0] ?? null
    : value;
};

const getFollowUpData = (meeting) =>
  meeting?.followUp ??
  meeting?.follow_up ??
  meeting?.mentor_meeting_follow_ups ??
  null;

const parseFollowUp = (record) => {
  if (!record) {
    return {
      date: "",
      time: "",
      agenda: "",
    };
  }

  const scheduledAt =
    record.scheduledAt ??
    record.scheduled_at ??
    record.scheduledFor ??
    record.scheduled_for ??
    null;

  const parsedDate = scheduledAt
    ? new Date(scheduledAt)
    : null;

  const validDate =
    parsedDate &&
    !Number.isNaN(parsedDate.getTime());

  return {
    date:
      record.date ??
      (validDate
        ? [
            parsedDate.getFullYear(),
            String(parsedDate.getMonth() + 1).padStart(2, "0"),
            String(parsedDate.getDate()).padStart(2, "0"),
          ].join("-")
        : ""),

    time:
      record.time ??
      (validDate
        ? [
            String(parsedDate.getHours()).padStart(2, "0"),
            String(parsedDate.getMinutes()).padStart(2, "0"),
          ].join(":")
        : ""),

    agenda:
      record.agenda ??
      record.title ??
      record.content ??
      "",
  };
};

// =========================================================
// MEETING WORKSPACE
// =========================================================

const MeetingWorkspaceModal = ({
  groupMembers = [],
  onSwitchStudent,
  open,
  onClose,
  meeting,
  onMeetingUpdated,
  onEndMeeting,
}) => {
  const meetingId = getMeetingId(meeting);
  const currentMeetingIdRef = useRef(meetingId);

  useEffect(() => {
    currentMeetingIdRef.current = meetingId;

    return () => {
      currentMeetingIdRef.current = null;
    };
  }, [meetingId, open]);


  const [activeTab, setActiveTab] = useState("notes");
  const [seconds, setSeconds] = useState(0);
  const [switching, setSwitching] = useState(false);
  const transitionRef = useRef(false);

  const groupId =
    meeting?.groupId ?? meeting?.rawMeeting?.groupId;

  const timerRecord = meeting?.timerStartedAt !== undefined
    ? meeting
    : meeting?.rawMeeting ?? meeting;

  const timerStartedAt = timerRecord?.timerStartedAt ?? null;

  const [heartbeatRecord, setHeartbeatRecord] = useState(null);

  const effectiveTimer = heartbeatRecord ?? timerRecord;

  const effectiveStartedAt =
    effectiveTimer?.timerStartedAt ?? null;

  const effectiveAccumulatedMs = Number(
    effectiveTimer?.accumulatedDurationMs ?? 0
  );

  const effectiveLastSeenAt =
    effectiveTimer?.timerLastSeenAt ??
    effectiveStartedAt;

  const [timerWarning, setTimerWarning] = useState("");

  useEffect(() => {
    if (!open || !groupId || !meetingId || !timerStartedAt) {
      return undefined;
    }

    let disposed = false;
    let pending = false;
    let stopped = false;

    const heartbeat = async () => {
      if (
        disposed || pending || stopped ||
        transitionRef.current
      ) return;

      pending = true;

      try {
        const response =
          await meetingsService.heartbeatGroupMeeting(
            meetingId,
            timerStartedAt
          );

        if (disposed || transitionRef.current) return;

        const payload = response?.data ?? response;
        const record = payload?.meeting ?? payload;

        if (record?.id !== meetingId) {
          throw new Error("Invalid heartbeat response");
        }

        setHeartbeatRecord(record);

        if (!record.timerStartedAt) {
          stopped = true;
          setTimerWarning(
            "Timer paused after a connection interruption. " +
            "Close and resume this meeting to continue."
          );
        } else {
          setTimerWarning("");
        }
      } catch {
        if (!disposed && !transitionRef.current) {
          setTimerWarning(
            "Timer connection interrupted. Reconnecting..."
          );
        }
      } finally {
        pending = false;
      }
    };

    const interval = setInterval(heartbeat, 5000);

    const pauseOnPageHide = () => {
      stopped = true;

      meetingsService.pauseGroupMeeting(
        meetingId,
        timerStartedAt,
        true
      ).catch(() => {});
    };

    window.addEventListener("pagehide", pauseOnPageHide);

    return () => {
      disposed = true;
      clearInterval(interval);

      window.removeEventListener(
        "pagehide",
        pauseOnPageHide
      );
    };
  }, [open, groupId, meetingId, timerStartedAt]);

  const [notes, setNotes] = useState("");
  const [discussionRecords, setDiscussionRecords] = useState([]);

  const [rating, setRating] = useState(4);
  const [feedback, setFeedback] = useState("");

  const [followUp, setFollowUp] = useState({
    date: "",
    time: "",
    agenda: "",
  });

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ending, setEnding] = useState(false);

  const [showEndMeetingModal, setShowEndMeetingModal] =
    useState(false);

  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [lastSaved, setLastSaved] = useState("Not saved");

  const [dirtyNotes, setDirtyNotes] = useState(false);
  const [loadedMeetingId, setLoadedMeetingId] = useState(null);

  const workspaceReady =
    open && Boolean(meetingId) &&
    loadedMeetingId === meetingId &&
    !loading && !switching;

  const meetingStatus = normalizeStatus(meeting?.status);

  const canRecordFeedback = [
    "IN_PROGRESS",
    "COMPLETED",
  ].includes(meetingStatus);

  const isMeetingTerminal = [
    "COMPLETED",
    "CANCELLED",
    "CANCELED",
    "NO_SHOW",
  ].includes(meetingStatus);

  const discussionPoints = useMemo(
    () => discussionRecords.map(getPointContent).filter(Boolean),
    [discussionRecords]
  );

  const duration = useMemo(() => {
    const hours = String(
      Math.floor(seconds / 3600)
    ).padStart(2, "0");

    const minutes = String(
      Math.floor((seconds % 3600) / 60)
    ).padStart(2, "0");

    const remainingSeconds = String(
      seconds % 60
    ).padStart(2, "0");

    return `${hours}:${minutes}:${remainingSeconds}`;
  }, [seconds]);

  // =======================================================
  // TIMER
  // =======================================================

  const timerAnchorRef = useRef(null);

  useEffect(() => {
    if (!open || !groupId) {
      timerAnchorRef.current = null;
      return;
    }

    const started = effectiveStartedAt
      ? new Date(effectiveStartedAt).getTime()
      : null;

    const lastSeen = effectiveLastSeenAt
      ? new Date(effectiveLastSeenAt).getTime()
      : started;

    const now = performance.now();

    if (!effectiveStartedAt) {
      timerAnchorRef.current = {
        meetingId,
        startedAt: null,
        baseMs: effectiveAccumulatedMs,
        anchor: now,
        deadline: now,
      };

      setSeconds(Math.floor(effectiveAccumulatedMs / 1000));
      return;
    }

    const serverElapsed =
      Number.isFinite(started) && Number.isFinite(lastSeen)
        ? Math.max(0, lastSeen - started)
        : 0;

    const serverDuration =
      effectiveAccumulatedMs + serverElapsed;

    const previous = timerAnchorRef.current;

    const sameSession =
      previous?.meetingId === meetingId &&
      previous?.startedAt === effectiveStartedAt;

    const currentDuration = sameSession
      ? previous.baseMs + Math.max(
          0,
          Math.min(now, previous.deadline) -
            previous.anchor
        )
      : serverDuration;

    const baseMs = Math.max(
      serverDuration,
      currentDuration
    );

    timerAnchorRef.current = {
      meetingId,
      startedAt: effectiveStartedAt,
      baseMs,
      anchor: now,
      deadline: now + 15000,
    };

    setSeconds(Math.floor(baseMs / 1000));

  }, [
    open,
    meetingId,
    groupId,
    effectiveAccumulatedMs,
    effectiveStartedAt,
    effectiveLastSeenAt
  ]);

  useEffect(() => {
    if (!open) return undefined;

    if (groupId) {
      const updateTimer = () => {
        const timer = timerAnchorRef.current;

        if (!timer || timer.meetingId !== meetingId) {
          return;
        }

        const elapsed = timer.startedAt
          ? Math.max(
              0,
              Math.min(
                performance.now(),
                timer.deadline
              ) - timer.anchor
            )
          : 0;

        setSeconds(
          Math.floor((timer.baseMs + elapsed) / 1000)
        );
      };

      updateTimer();

      const interval = setInterval(updateTimer, 200);

      return () => clearInterval(interval);
    }

    setSeconds(0);

    const interval = setInterval(() => {
      setSeconds(previous => previous + 1);
    }, 1000);

    return () => clearInterval(interval);

  }, [open, meetingId, groupId]);

  // =======================================================
  // RESET WORKSPACE WHEN MEETING CHANGES
  // =======================================================

  useEffect(() => {
    setLoadedMeetingId(null);
    setActiveTab("notes");
    setNotes("");
    setDiscussionRecords([]);
    setRating(4);
    setFeedback("");
    setFollowUp({
      date: "",
      time: "",
      agenda: "",
    });
    setLoading(Boolean(open && meetingId));
    setError("");
    setSuccessMessage("");
    setDirtyNotes(false);
    setLastSaved("Not saved");
    setShowEndMeetingModal(false);
  }, [open, meetingId]);

  // =======================================================
  // LOAD MEETING DATA
  // =======================================================

  const loadWorkspace = useCallback(async () => {
    if (!open || !meetingId) return;

    setLoading(true);
    setError("");

    try {
      const response =
        await meetingsService.getMeeting(meetingId);

      const result = unwrapResponse(response);
      const loadedMeeting = result?.meeting ?? result;

      if (currentMeetingIdRef.current !== meetingId) return;

      if (
        !loadedMeeting ||
        typeof loadedMeeting !== "object"
      ) {
        throw new Error(
          "The server returned invalid meeting details."
        );
      }

      setNotes(getInitialNotes(loadedMeeting));

      setDiscussionRecords(
        getDiscussionRecords(loadedMeeting)
      );

      const existingFeedback =
        getFeedbackData(loadedMeeting);

      setRating(
        Math.min(
          5,
          Math.max(
            1,
            Number(existingFeedback?.rating ?? 4)
          )
        )
      );

      setFeedback(
        existingFeedback?.comments ??
        existingFeedback?.feedback ??
        existingFeedback?.remarks ??
        ""
      );

      setFollowUp(
        parseFollowUp(getFollowUpData(loadedMeeting))
      );

      setDirtyNotes(false);
      setLastSaved("Saved");
      setLoadedMeetingId(meetingId);
    } catch (requestError) {
      if (currentMeetingIdRef.current !== meetingId) return;
      setError(
        getErrorMessage(
          requestError,
          "Unable to load the meeting workspace."
        )
      );
    } finally {
      if (currentMeetingIdRef.current === meetingId) {
        setLoading(false);
      }
    }
  }, [open, meetingId]);

  useEffect(() => {
    if (
      !open ||
      !meetingId ||
      loadedMeetingId === meetingId
    ) {
      return;
    }

    loadWorkspace();
  }, [
    open,
    meetingId,
    loadedMeetingId,
    loadWorkspace,
  ]);

  // =======================================================
  // SAVE NOTES
  // =======================================================

  const saveNotes = useCallback(async () => {
    if (!meetingId || !workspaceReady) {
      throw new Error(
        "Wait until the correct mentee's meeting has loaded."
      );
    }

    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      await meetingsService.saveNotes(meetingId, notes);

      setDirtyNotes(false);

      setLastSaved(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })
      );

      setSuccessMessage("Meeting notes saved.");
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to save meeting notes."
        )
      );

      throw requestError;
    } finally {
      setSaving(false);
    }
  }, [meetingId, notes, workspaceReady]);

  // =======================================================
  // ADD DISCUSSION POINT
  // =======================================================

  const addDiscussionPoint = useCallback(
    async (content) => {
      const trimmedContent = String(content ?? "").trim();

      if (!meetingId || !trimmedContent) {
        throw new Error("Enter a discussion point first.");
      }

      setSaving(true);
      setError("");
      setSuccessMessage("");

      try {
        const response =
          await meetingsService.addDiscussionPoint(
            meetingId,
            trimmedContent
          );

        const result = unwrapResponse(response);

        const createdPoint =
          result?.discussionPoint ??
          result?.point ??
          result?.data?.discussionPoint ??
          result?.data?.point ??
          result;

        if (getRecordId(createdPoint)) {
          setDiscussionRecords((previous) => [
            ...previous,
            createdPoint,
          ]);
        } else {
          await loadWorkspace();
        }

        setSuccessMessage("Discussion point added.");
      } catch (requestError) {
        setError(
          getErrorMessage(
            requestError,
            "Unable to add the discussion point."
          )
        );

        throw requestError;
      } finally {
        setSaving(false);
      }
    },
    [meetingId, loadWorkspace]
  );

  // =======================================================
  // UPDATE DISCUSSION POINT
  // =======================================================

  const updateDiscussionPoint = useCallback(
    async (index, nextContent) => {
      const content = String(nextContent ?? "").trim();

      const record = discussionRecords[index];
      const recordId = getRecordId(record);

      if (!meetingId || !recordId || !content) {
        throw new Error(
          "This discussion point has no valid database ID or content."
        );
      }

      setSaving(true);
      setError("");
      setSuccessMessage("");

      try {
        await meetingsService.updateDiscussionPoint(
          meetingId,
          recordId,
          content
        );

        setDiscussionRecords((previous) =>
          previous.map((point, pointIndex) =>
            pointIndex === index
              ? {
                  ...point,
                  content,
                  text: undefined,
                }
              : point
          )
        );

        setSuccessMessage("Discussion point updated.");
      } catch (requestError) {
        setError(
          getErrorMessage(
            requestError,
            "Unable to update the discussion point."
          )
        );

        throw requestError;
      } finally {
        setSaving(false);
      }
    },
    [meetingId, discussionRecords]
  );

  // =======================================================
  // DELETE DISCUSSION POINT
  // =======================================================

  const deleteDiscussionPoint = useCallback(
    async (index) => {
      const record = discussionRecords[index];
      const recordId = getRecordId(record);

      if (!meetingId || !recordId) {
        throw new Error(
          "This discussion point has no valid database ID."
        );
      }

      setSaving(true);
      setError("");
      setSuccessMessage("");

      try {
        await meetingsService.deleteDiscussionPoint(
          meetingId,
          recordId
        );

        setDiscussionRecords((previous) =>
          previous.filter(
            (_, pointIndex) => pointIndex !== index
          )
        );

        setSuccessMessage("Discussion point deleted.");
      } catch (requestError) {
        setError(
          getErrorMessage(
            requestError,
            "Unable to delete the discussion point."
          )
        );

        throw requestError;
      } finally {
        setSaving(false);
      }
    },
    [meetingId, discussionRecords]
  );

  // =======================================================
  // SAVE FEEDBACK / REMARKS
  // =======================================================

  const saveFeedback = useCallback(async () => {
    if (!meetingId) {
      setError("This meeting does not have a valid ID.");
      return;
    }

    if (!canRecordFeedback) {
      setError(
        "Feedback can be recorded once the meeting is in progress."
      );
      return;
    }

    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      await meetingsService.saveFeedback(meetingId, {
        rating: Number(rating),
        comments: feedback.trim(),
      });

      setSuccessMessage("Mentor feedback saved.");

      await loadWorkspace();
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to save feedback."
        )
      );
    } finally {
      setSaving(false);
    }
  }, [
    meetingId,
    canRecordFeedback,
    rating,
    feedback,
    loadWorkspace,
  ]);

  // =======================================================
  // SCHEDULE FOLLOW-UP
  // =======================================================

  const scheduleFollowUp = useCallback(async () => {
    if (!meetingId) {
      setError("This meeting does not have a valid ID.");
      return;
    }

    if (
      !followUp.date ||
      !followUp.time ||
      !followUp.agenda.trim()
    ) {
      setError(
        "Enter a follow-up date, time, and agenda."
      );
      return;
    }

    const scheduledAt = new Date(
      `${followUp.date}T${followUp.time}`
    );

    if (
      Number.isNaN(scheduledAt.getTime()) ||
      scheduledAt.getTime() <= Date.now()
    ) {
      setError(
        "Choose a future date and time for the follow-up."
      );
      return;
    }

    setSaving(true);
    setError("");
    setSuccessMessage("");

    try {
      await meetingsService.scheduleFollowUp(
        meetingId,
        {
          date: followUp.date,
          time: followUp.time,
          agenda: followUp.agenda.trim(),
        }
      );

      setSuccessMessage("Follow-up meeting scheduled.");

      await loadWorkspace();
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to schedule the follow-up."
        )
      );
    } finally {
      setSaving(false);
    }
  }, [meetingId, followUp, loadWorkspace]);

  // =======================================================
  // OPEN END-MEETING CONFIRMATION
  // =======================================================

  const requestEndMeeting = useCallback(() => {
    if (!meetingId) {
      setError("This meeting does not have a valid ID.");
      return;
    }

    if (
      transitionRef.current ||
      ending || saving || loading || !workspaceReady
    ) return;

    if (isMeetingTerminal) {
      setError("This meeting has already ended or is no longer active.");
      return;
    }

    setError("");
    setSuccessMessage("");
    setShowEndMeetingModal(true);
  }, [
    meetingId,
    ending,
    saving,
    loading,
    isMeetingTerminal,
    workspaceReady,
  ]);

  // =======================================================
  // CONFIRM AND COMPLETE MEETING
  // Returns true only when the operation succeeds.
  // =======================================================

  const handleEndMeeting = useCallback(async () => {
    if (!meetingId) {
      setError("This meeting does not have a valid ID.");
      return false;
    }

    if (
      transitionRef.current ||
      ending || saving || loading || !workspaceReady
    ) return false;

    setEnding(true);
    setError("");
    setSuccessMessage("");

    try {
      // Persist unsaved notes before completing the meeting.
      if (dirtyNotes) {
        await meetingsService.saveNotes(
          meetingId,
          notes
        );

        setDirtyNotes(false);

        setLastSaved(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
      }

      let updatedMeeting = meeting;

      if (!isMeetingTerminal) {
        const response =
          await meetingsService.completeMeeting(meetingId);

        const result = unwrapResponse(response);

        updatedMeeting =
          result?.meeting ?? result ?? meeting;

        onMeetingUpdated?.(updatedMeeting);
      }

      setShowEndMeetingModal(false);

      if (onEndMeeting) {
        await onEndMeeting(updatedMeeting);
      } else {
        onClose?.();
      }

      return true;
    } catch (requestError) {
      setError(
        getErrorMessage(
          requestError,
          "Unable to finish the meeting."
        )
      );

      return false;
    } finally {
      setEnding(false);
    }
  }, [
    meetingId,
    ending,
    saving,
    loading,
    dirtyNotes,
    notes,
    isMeetingTerminal,
    onMeetingUpdated,
    onEndMeeting,
    onClose,
    workspaceReady,
    meeting,
  ]);

  // =======================================================
  // RENDER
  // =======================================================

  const confirmGroupNavigation = () =>
    confirmDialog(
      "Switch or close this workspace? Saved information " +
      "will be preserved. Any unsaved notes, feedback, " +
      "discussion drafts or follow-up details will be discarded."
    );

  const handleSwitchStudent = async (item) => {
    const targetId = getMeetingId(item);

    if (
      !groupId || !targetId ||
      targetId === meetingId ||
      !onSwitchStudent ||
      transitionRef.current ||
      saving || ending || loading ||
      !workspaceReady || showEndMeetingModal
    ) return;

    if (!["SCHEDULED", "IN_PROGRESS"].includes(
      normalizeStatus(item.status)
    )) return;

    if (!(await confirmGroupNavigation())) return;

    transitionRef.current = true;
    setSwitching(true);
    setError("");

    try {
      await onSwitchStudent(item);
    } catch (requestError) {
      setError(getErrorMessage(
        requestError,
        "Unable to switch student. Please try again."
      ));
    } finally {
      transitionRef.current = false;
      setSwitching(false);
    }
  };

  const handleSafeClose = async () => {
    if (ending || saving || transitionRef.current) return;

    if (!groupId) {
      if (dirtyNotes && !(await confirmDialog(
        "You have unsaved notes. Close this meeting workspace?",
        { title: "Unsaved notes", confirmLabel: "Close without saving" }
      ))) return;

      onClose?.();
      return;
    }

    if (!(await confirmGroupNavigation())) return;

    transitionRef.current = true;
    setSwitching(true);
    setError("");

    try {
      if (!isMeetingTerminal) {
        await meetingsService.pauseGroupMeeting(
          meetingId,
          timerStartedAt
        );
      }

      await onClose?.();
    } catch (requestError) {
      setError(getErrorMessage(
        requestError,
        "Unable to pause the meeting. Please try again."
      ));
    } finally {
      transitionRef.current = false;
      setSwitching(false);
    }
  };

  useEffect(() => {
    if (timerWarning) setError(timerWarning);
  }, [timerWarning]);

    // Focus-mode keyboard shortcuts (visual layer only; uses the existing
  // save handler, timer logic untouched): Ctrl+S save notes,
  // Alt+N / Alt+D / Alt+F / Alt+U switch tabs.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (!workspaceReady) return;
        saveNotes()
          .then(() => notifySuccess("Notes saved"))
          .catch((error) => notifyError(error?.message || "Unable to save notes."));
        return;
      }
      if (event.altKey) {
        const tab = { n: "notes", d: "discussion", f: "feedback", u: "followup" }[event.key.toLowerCase()];
        if (tab) {
          event.preventDefault();
          setActiveTab(tab);
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, workspaceReady, saveNotes]);

  if (!open) return null;

  return (
    <>
      <div
        onClick={handleSafeClose}
        className="fixed inset-0 z-[9998] bg-ink/40 backdrop-blur-[2px]"
      />

      <div className="fixed inset-0 z-[9999] flex min-h-0 flex-col overflow-hidden bg-surface">
        <WorkspaceHeader
          meeting={meeting}
          duration={duration}
          onClose={handleSafeClose}
          onSaveMeeting={workspaceReady ? saveNotes : undefined}
          onEndMeeting={workspaceReady ? requestEndMeeting : undefined}
          saving={saving || !workspaceReady}
          ending={ending || !workspaceReady}
        />

        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:grid-rows-1 md:grid-cols-[190px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_280px]">
          {groupMembers.length > 0 ? (
          <div className="min-h-0 min-w-0 max-h-[40vh] overflow-y-auto border-r border-slate-100 md:max-h-none">
            {groupMembers.length > 0 && (
              <section className="border-b border-slate-200 p-3">
                <h3 className="text-sm font-semibold text-slate-800">
                  Group Meeting
                </h3>

                <p className="mt-2 text-xs text-slate-600">
                  {groupMembers.filter(
                    (item) => normalizeStatus(item.status) === "COMPLETED"
                  ).length} / {groupMembers.length} completed
                </p>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{
                      width: `${
                        groupMembers.filter(
                          (item) => normalizeStatus(item.status) === "COMPLETED"
                        ).length / groupMembers.length * 100
                      }%`,
                    }}
                  />
                </div>

                <div className="mt-3 max-h-64 space-y-1 overflow-y-auto">
                  {groupMembers.map((item) => {
                    const current = getMeetingId(item) === meetingId;
                    const status = current
                      ? meetingStatus
                      : normalizeStatus(item.status);

                    const student =
                      item.student ??
                      item.students ??
                      item.rawMeeting?.student ??
                      item.rawMeeting?.students ??
                      {};

                    const name = [
                      item.studentName,
                      student.fullName,
                      student.name,
                      student.full_name,
                      student.displayName,
                      student.user?.fullName,
                      student.user?.name,
                      item.studentName,
                      item.rawMeeting?.studentName,
                      [student.firstName, student.lastName]
                        .filter(Boolean).join(" "),
                    ].find(
                      (value) =>
                        typeof value === "string" &&
                        value.trim().length > 0
                    )?.trim() ||
                      student.registerNumber ||
                      student.registrationNumber ||
                      "Student name unavailable";

                    return (
                      <button
                        type="button"
                        key={getMeetingId(item)}
                        onClick={() => handleSwitchStudent(item)}
                        disabled={
                          current || switching || saving ||
                          ending || loading || !workspaceReady ||
                          showEndMeetingModal ||
                          !["SCHEDULED", "IN_PROGRESS"].includes(status)
                        }
                        className={`w-full rounded-lg px-2 py-2 text-left ${
                          current
                            ? "border border-blue-200 bg-blue-50"
                            : "bg-slate-50 hover:bg-blue-50"
                        }`}
                      >
                        <p className="break-words text-xs font-medium text-slate-800">
                          {name}
                        </p>

                        <p className={`mt-1 text-[10px] ${
                          status === "COMPLETED"
                            ? "text-emerald-700"
                            : current
                              ? "text-accent"
                              : "text-slate-500"
                        }`}>
                          {status === "COMPLETED"
                            ? "Completed"
                            : status === "IN_PROGRESS"
                              ? current ? "In Progress" : "Paused"
                              : status === "SCHEDULED"
                                ? "Pending"
                                : status.replaceAll("_", " ")}
                          {current ? " - Current" : ""}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {current
                            ? duration
                            : (() => {
                                const total = Math.floor(
                                  Number(
                                    item.accumulatedDurationMs ??
                                    item.rawMeeting?.accumulatedDurationMs ??
                                    0
                                  ) / 1000
                                );
                                return [
                                  Math.floor(total / 3600),
                                  Math.floor((total % 3600) / 60),
                                  total % 60
                                ].map(value =>
                                  String(value).padStart(2, "0")
                                ).join(":");
                              })()}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            <WorkspaceSidebar
              activeTab={activeTab}
              setActiveTab={setActiveTab}
            />
          </div>
          ) : (
          <WorkspaceSidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
          )}

          <main className="min-h-0 min-w-0 overflow-x-hidden overflow-y-auto bg-surface p-3 sm:p-4 md:p-6">
            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}

                <button
                  type="button"
                  onClick={() => setError("")}
                  className="ml-3 font-semibold underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {successMessage && (
              <div
                role="status"
                className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
              >
                {successMessage}
              </div>
            )}

            {loading && (
              <p className="mb-4 text-sm text-gray-500">
                Loading meeting workspace...
              </p>
            )}

            {workspaceReady && activeTab === "notes" && (
              <NotesTab
                notes={notes}
                setNotes={(value) => {
                  setNotes(value);
                  setDirtyNotes(true);
                  setLastSaved("Unsaved changes");
                }}
                saveNotes={saveNotes}
                lastSaved={lastSaved}
                saving={saving}
              />
            )}

            {workspaceReady && activeTab === "discussion" && (
              <DiscussionTab
                discussionPoints={discussionRecords}
                onAddDiscussion={addDiscussionPoint}
                onUpdateDiscussion={updateDiscussionPoint}
                onDeleteDiscussion={deleteDiscussionPoint}
                saving={saving}
              />
            )}

            {workspaceReady && activeTab === "feedback" && (
              <FeedbackTab
                rating={rating}
                setRating={setRating}
                feedback={feedback}
                setFeedback={setFeedback}
                onSaveFeedback={saveFeedback}
                saving={saving}
                meetingStatus={meetingStatus}
              />
            )}

            {workspaceReady && activeTab === "followup" && (
              <FollowUpTab
                followUp={followUp}
                setFollowUp={setFollowUp}
                onSaveFollowUp={scheduleFollowUp}
                saving={saving}
              />
            )}
          </main>

          <div className="hidden min-h-0 min-w-0 overflow-y-auto border-l border-gray-100 xl:block">
            <WorkspaceRightPanel
              meeting={meeting}
              duration={duration}
              notes={notes}
              discussionPoints={discussionPoints}
              rating={rating}
              feedback={feedback}
              saveNotes={workspaceReady ? saveNotes : undefined}
              onEndMeeting={workspaceReady ? requestEndMeeting : undefined}
              onClose={handleSafeClose}
              saving={saving || !workspaceReady}
              ending={ending || !workspaceReady}
              dirtyNotes={dirtyNotes}
            />
          </div>
        </div>
      </div>

      <EndMeetingModal
        open={showEndMeetingModal}
        meeting={meeting}
        duration={duration}
        loading={ending}
        onCancel={() => {
          if (!ending) {
            setShowEndMeetingModal(false);
          }
        }}
        onConfirm={handleEndMeeting}
      />
    </>
  );
};

export default MeetingWorkspaceModal;