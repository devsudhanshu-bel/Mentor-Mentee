
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import SearchableSelect from "../../common/SearchableSelect";
import { getMentors } from "../../../api/mentor.api";
import { CalendarDays, Clock3, RefreshCw } from "lucide-react";

import UpcomingMeetings from "./Meetings/UpcomingMeetings";
import RecentMeetings from "./Meetings/RecentMeetings";
import { MentorSwitchContext } from "./Meetings/MentorSwitch";

// ==========================================================
// LOADING SKELETON
// ==========================================================

const MeetingSectionSkeleton = ({ rows = 3 }) => (
  <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <div className="mb-5 h-5 w-40 rounded bg-slate-200" />

    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="flex gap-3 rounded-xl border border-slate-100 p-3"
        >
          <div className="h-12 w-12 shrink-0 rounded-xl bg-slate-100" />

          <div className="min-w-0 flex-1 space-y-3">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="h-4 w-3/4 rounded bg-slate-200" />
            <div className="h-3 w-1/2 rounded bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

// ==========================================================
// MEETINGS TAB
// ==========================================================

const MeetingsTab = ({
  mentorId,
  meetings = [],
  loading = false,
  error = "",
  onRefresh,

  onStartMeeting,
  onViewDetails,
  onEditMeeting,
  onRescheduleMeeting,
  onDuplicateMeeting,
  onCancelMeeting,

  onEditSeries,
  onSkipOccurrence,
  onPauseSeries,
  onDeleteSeries,
}) => {
  const safeMeetings = Array.isArray(meetings) ? meetings : [];

  // Teacher dropdown: mentors who have completed at least one meeting.
  const navigate = useNavigate();
  const [mentorOptions, setMentorOptions] = useState([]);
  useEffect(() => {
    let alive = true;
    getMentors()
      .then((result) => {
        if (!alive) return;
        const list = Array.isArray(result?.mentors) ? result.mentors : [];
        setMentorOptions(
          list
            .filter((m) => Number(m?.meetings ?? 0) > 0 || m?.id === mentorId)
            .map((m) => ({
              value: m.id,
              label: m.fullName || m.name || m.displayName || "Mentor",
              count: Number(m?.meetings ?? 0),
            }))
            .sort((a, b) => a.label.localeCompare(b.label))
        );
      })
      .catch(() => alive && setMentorOptions([]));
    return () => {
      alive = false;
    };
  }, [mentorId]);
  const mentorCtx = useMemo(() => ({ mentorId, mentorOptions }), [mentorId, mentorOptions]);

  // Summary counts for the strip at the top of the tab.
  const summary = useMemo(() => {
    const status = (m) => String(m?.status ?? "").trim().toUpperCase();
    const time = (m) => {
      const t = new Date(m?.startAt ?? m?.startTime ?? m?.scheduledAt ?? m?.date ?? "").getTime();
      return Number.isNaN(t) ? null : t;
    };
    const cancelled = (m) => ["CANCELLED", "CANCELED"].includes(status(m));
    const completed = (m) => ["COMPLETED", "CONDUCTED", "FINISHED"].includes(status(m));
    const missed = (m) => ["SKIPPED", "MISSED", "NO_SHOW", "REJECTED", "DECLINED"].includes(status(m));
    return {
      total: safeMeetings.length,
      // Upcoming = every meeting still scheduled, same as the Upcoming list.
      upcoming: safeMeetings.filter((m) => !cancelled(m) && !completed(m) && !missed(m) && status(m) !== "IN_PROGRESS" && time(m) !== null).length,
      completed: safeMeetings.filter(completed).length,
      cancelled: safeMeetings.filter(cancelled).length,
    };
  }, [safeMeetings]);

  return (
    <MentorSwitchContext.Provider value={mentorCtx}>
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <div className="rounded-xl bg-blue-50 p-2.5">
              <CalendarDays size={22} className="text-blue-700" />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Meetings
            </h1>
          </div>

          <p className="max-w-2xl text-sm leading-6 text-slate-500">
            Manage upcoming mentoring sessions, review previous
            meetings, and keep track of your student interactions.
          </p>
        </div>

        <div className="flex flex-col gap-3 self-start sm:flex-row sm:items-center sm:self-center">
          {mentorOptions.length > 0 && (
            <SearchableSelect
              value={mentorId ?? ""}
              onChange={(id) => id && id !== mentorId && navigate(`/admin/mentor/${id}?tab=meetings`)}
              options={mentorOptions}
              placeholder="Select teacher"
              ariaLabel="Switch to another teacher with completed meetings"
              className="w-full sm:w-72"
            />
          )}
        <div className="flex items-center gap-3 self-start rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm sm:self-center">
          <Clock3 size={16} className="text-blue-600" />

          <span>
            {loading
              ? "Loading meetings..."
              : `${safeMeetings.length} meeting${
                  safeMeetings.length === 1 ? "" : "s"
                } available`}
          </span>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh meetings"
              title="Refresh meetings"
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={loading ? "animate-spin" : ""}
              />
              <span className="text-xs">Refresh</span>
            </button>
          )}
        </div>
        </div>
      </section>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="rounded-lg border border-red-200 bg-white px-3 py-2 font-semibold transition hover:bg-red-100 disabled:opacity-50"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Summary strip */}
      {!loading && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Total meetings", value: summary.total, tone: "text-slate-900" },
            { label: "Upcoming", value: summary.upcoming, tone: "text-blue-700" },
            { label: "Completed", value: summary.completed, tone: "text-emerald-700" },
            { label: "Cancelled", value: summary.cancelled, tone: "text-red-700" },
          ].map((item) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <p className="text-xs font-medium text-slate-500">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold ${item.tone}`}>{item.value}</p>
            </div>
          ))}
        </section>
      )}

      {/* Two-column layout. The single Refresh above covers both columns,
          so the columns get no Refresh buttons of their own. */}
      <section className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {/* Upcoming */}
        <div className="min-w-0">
          {loading ? (
            <MeetingSectionSkeleton rows={3} />
          ) : (
            <UpcomingMeetings
              meetings={safeMeetings}
              onStartMeeting={onStartMeeting}
              onViewDetails={onViewDetails}
              onEditMeeting={onEditMeeting}
              onCancelMeeting={onCancelMeeting}
            />
          )}
        </div>

        {/* Recent */}
        <div className="min-w-0">
          {loading ? (
            <MeetingSectionSkeleton rows={3} />
          ) : (
            <RecentMeetings
              meetings={safeMeetings}
              onStartMeeting={onStartMeeting}
              onViewDetails={onViewDetails}
              onEditMeeting={onEditMeeting}
              onRescheduleMeeting={onRescheduleMeeting}
              onDuplicateMeeting={onDuplicateMeeting}
              onCancelMeeting={onCancelMeeting}
              onEditSeries={onEditSeries}
              onSkipOccurrence={onSkipOccurrence}
              onPauseSeries={onPauseSeries}
              onDeleteSeries={onDeleteSeries}
            />
          )}
        </div>
      </section>
    </div>
    </MentorSwitchContext.Provider>
  );
};

export default MeetingsTab;
