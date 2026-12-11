
import React from "react";
import { MessageCircle, X } from "lucide-react";

const FloatingDiscussionButton = ({
  isOpen,
  setIsDiscussionOpen,
  unreadCount = 0,
}) => {
  return (
    <button
      type="button"
      onClick={() => setIsDiscussionOpen((previous) => !previous)}
      aria-label={
        isOpen
          ? "Close discussions"
          : `Open discussions${unreadCount > 0 ? `, ${unreadCount} unread messages` : ""}`
      }
      title={
        isOpen
          ? "Close discussions"
          : unreadCount > 0
            ? `${unreadCount} unread messages`
            : "Open discussions"
      }
      className="fixed bottom-4 right-4 z-[9999] flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#2563EB] text-white shadow-xl transition-all duration-300 hover:scale-105 hover:bg-[#1D4ED8] active:scale-95 sm:bottom-6 sm:right-6 sm:h-16 sm:w-16"
    >
      {isOpen ? (
        <X size={28} strokeWidth={2.5} />
      ) : (
        <>
          <MessageCircle size={28} strokeWidth={2.2} />

          {/* Dynamic unread notification badge */}
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[11px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </>
      )}
    </button>
  );
};

export default FloatingDiscussionButton;
