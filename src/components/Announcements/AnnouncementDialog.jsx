import React, { useEffect, useRef, useId } from "react";
import { createPortal } from "react-dom";
import { Megaphone, X, CalendarDays, Users } from "lucide-react";

const categories = {
  GENERAL: "General",
  ACADEMIC: "Academic",
  MEETING_EVENT: "Meeting / Event",
  URGENT_NOTICE: "Urgent Notice",
};

export default function AnnouncementDialog({
  announcement,
  onClose,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    dialog.showModal();
    document.body.style.overflow = "hidden";

    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, []);

  if (!announcement) return null;

  const date = new Date(
    announcement.publishedAt ||
    announcement.createdAt
  );

  const published = Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });

  const audience =
    announcement.audience === "ALL"
      ? "Everyone"
      : announcement.audience === "MENTORS"
        ? "Mentors"
        : announcement.audience === "STUDENTS"
          ? "Students"
          : announcement.audience || "";

  const urgent =
    announcement.category === "URGENT_NOTICE" ||
    announcement.priority === "URGENT";

  return createPortal(
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          const rect =
            event.currentTarget.getBoundingClientRect();

          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          ) {
            onClose();
          }
        }
      }}
      style={{
        position: "fixed",
        inset: 0,
        margin: "auto",
        padding: 0,
        border: "none",
        borderRadius: "20px",
        width: "calc(100% - 32px)",
        maxWidth: "720px",
        maxHeight: "85dvh",
        overflow: "hidden",
        background: "var(--app-surface)",
        color: "var(--app-fg)",
        boxShadow: "0 24px 80px rgba(15,23,42,0.25)",
      }}
      className="announcement-detail-dialog"
    >
      <style>{`
        .announcement-detail-dialog::backdrop {
          background: rgba(15, 23, 42, 0.55);
          backdrop-filter: blur(3px);
        }
      `}</style>

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          maxHeight: "85dvh",
        }}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-2.5 text-blue-700">
              <Megaphone size={20} />
            </div>

            <div>
              <h2
                id={titleId}
                className="text-base font-semibold text-slate-900"
              >
                Announcement Details
              </h2>
              <p className="text-xs text-slate-500">
                Mentor–Mentee Portal
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close announcement"
            className="shrink-0 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </header>

        <div
          className="p-4 sm:p-6"
          style={{
            overflowY: "auto",
            minHeight: 0,
            overscrollBehavior: "contain",
          }}
        >
          <h3 className="break-words text-lg font-bold text-slate-900">
            {announcement.title}
          </h3>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={
                urgent
                  ? "rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700"
                  : "rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700"
              }
            >
              {categories[announcement.category] ||
                "General"}
            </span>

            {announcement.priority === "HIGH" && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                High priority
              </span>
            )}

            {announcement.priority === "URGENT" && (
              <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
                Urgent priority
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            {published && (
              <span className="inline-flex items-center gap-1">
                <CalendarDays size={14} />
                {published}
              </span>
            )}

            <span className="inline-flex items-center gap-1">
              <Users size={14} />
              {audience}
            </span>
          </div>

          <div className="my-4 border-t border-slate-200" />

          <div
            className="text-sm text-slate-700"
            style={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: 1.85,
              fontSize: "15px",
            }}
          >
            {announcement.message}
          </div>
        </div>

        <footer className="flex justify-end border-t border-slate-200 p-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Close
          </button>
        </footer>
      </div>
    </dialog>,
    document.body
  );
}
