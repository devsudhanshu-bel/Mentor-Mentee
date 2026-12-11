import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Megaphone,
  CalendarDays,
  AlertTriangle,
  BookOpen,
  Users,
  RefreshCw,
  X,
} from "lucide-react";
import api from "../../../api/axios";
import AnnouncementDialog from "../../Announcements/AnnouncementDialog";

const categoryMeta = {
  GENERAL: { label: "General", classes: "bg-blue-50 text-blue-700", Icon: Megaphone },
  ACADEMIC: { label: "Academic", classes: "bg-emerald-50 text-emerald-700", Icon: BookOpen },
  MEETING_EVENT: { label: "Meeting / Event", classes: "bg-violet-50 text-violet-700", Icon: CalendarDays },
  URGENT_NOTICE: { label: "Urgent Notice", classes: "bg-rose-50 text-rose-700", Icon: AlertTriangle },
};

const dateLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

function AnnouncementItem({ item, onRead }) {
  const meta = categoryMeta[item.category] || categoryMeta.GENERAL;
  const Icon = meta.Icon;
  const isUrgent =
    item.priority === "URGENT" || item.category === "URGENT_NOTICE";
  const showPriority =
    item.priority === "URGENT" && item.category !== "URGENT_NOTICE";

  return (
    <article className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-300">
      <div
        aria-hidden="true"
        className={["absolute inset-y-0 left-0 w-1", isUrgent ? "bg-rose-500" : "bg-blue-400"].join(" ")}
      />
      <div className="flex min-w-0 items-start gap-3 pl-1">
        <div className={["mt-0.5 shrink-0 rounded-xl p-2.5", meta.classes].join(" ")}>
          <Icon size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
            <h3 className="min-w-0 flex-1 break-words text-sm font-bold leading-5 text-slate-800">
              {item.title}
            </h3>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <span className={["rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide", isUrgent ? "bg-rose-50 text-rose-700" : meta.classes].join(" ")}>
                {isUrgent ? "Urgent Notice" : meta.label}
              </span>
              {showPriority && (
                <span className="rounded-full bg-rose-100 px-2.5 py-1 text-[10px] font-semibold text-rose-700">
                  Urgent
                </span>
              )}
            </div>
          </div>
          <p className="mt-2 line-clamp-2 whitespace-pre-wrap text-xs leading-5 text-slate-600">
            {item.message}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
              {dateLabel(item.publishedAt || item.createdAt) && (
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={12} />
                  {dateLabel(item.publishedAt || item.createdAt)}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Users size={12} />
                {item.audience === "ALL" ? "Everyone" : "Mentors"}
              </span>
            </div>
            <button
              type="button"
              onClick={onRead}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
              aria-label={"Read full announcement: " + item.title}
            >
              Read full announcement
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

function AllAnnouncementsDialog({ items, onClose, onRead }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="m-auto max-h-[90vh] w-[min(92vw,42rem)] border-0 bg-transparent p-0 shadow-none backdrop:bg-slate-950/40"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[85vh] flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50 px-5 py-4">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-slate-900">
              All announcements
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {items.length} announcements for mentors
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close all announcements"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-slate-800"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 space-y-3 overflow-y-auto p-4 sm:p-5">
          {items.map((item) => (
            <AnnouncementItem
              key={item.id}
              item={item}
              onRead={() => onRead(item)}
            />
          ))}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export default function MentorAnnouncementsCard() {
  const [items, setItems] = useState([]);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [allAnnouncementsOpen, setAllAnnouncementsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnnouncements = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get("/mentor/announcements");
      const payload = response.data?.data;
      const list = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.items)
          ? payload.items
          : Array.isArray(payload?.announcements)
            ? payload.announcements
            : [];
      setItems(list);
    } catch (err) {
      console.error("Failed to load mentor announcements:", err);
      setError(err.response?.data?.message || "Announcements are temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const visibleAnnouncements = items.slice(0, 3);

  const openAnnouncement = (item) => {
    setAllAnnouncementsOpen(false);
    setSelectedAnnouncement(item);
  };

  return (
    <section className="flex h-full min-h-[280px] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex shrink-0 min-w-0 items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-3 sm:p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-white text-blue-700 shadow-sm">
            <Megaphone size={19} />
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900">Announcements</h2>
            <p className="truncate text-xs leading-5 text-slate-500">Recent updates for mentors</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadAnnouncements}
          disabled={loading}
          aria-label="Refresh announcements"
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 pr-1">
        {loading ? (
          <div className="py-7 text-center text-sm text-slate-500">
            Loading announcements…
          </div>
        ) : error ? (
          <p className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-3 text-sm text-amber-800">
            {error}
          </p>
        ) : (
          visibleAnnouncements.map((item) => (
            <AnnouncementItem
              key={item.id}
              item={item}
              onRead={() => setSelectedAnnouncement(item)}
            />
          ))
        )}
      </div>

      {!loading && !error && items.length > visibleAnnouncements.length && (
        <div className="mt-3 shrink-0 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setAllAnnouncementsOpen(true)}
            className="inline-flex w-full items-center justify-between rounded-xl bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
          >
            <span>View all announcements ({items.length})</span>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      )}

      {allAnnouncementsOpen && (
        <AllAnnouncementsDialog
          items={items}
          onClose={() => setAllAnnouncementsOpen(false)}
          onRead={openAnnouncement}
        />
      )}

      {selectedAnnouncement && (
        <AnnouncementDialog
          announcement={selectedAnnouncement}
          onClose={() => setSelectedAnnouncement(null)}
        />
      )}
    </section>
  );
}