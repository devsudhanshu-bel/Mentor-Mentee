import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Filter } from "lucide-react";

const OPTIONS = [
  { value: "ALL", label: "All certificates" },
  { value: "PENDING", label: "Pending review" },
  { value: "VERIFIED", label: "Verified" },
  { value: "ACTION_REQUIRED", label: "Needs attention" },
  { value: "DRAFT", label: "Draft" },
];

const CertificateFilter = ({ value = "ALL", onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = OPTIONS.find((option) => option.value === value) || OPTIONS[0];

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  return (
    <div ref={rootRef} className="relative w-full min-w-0 sm:w-auto">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-100 sm:w-[190px] sm:px-4 sm:text-sm"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Filter size={15} className="shrink-0 text-slate-500" />
          <span className="truncate">{selected.label}</span>
        </span>
        <ChevronDown size={15} className={`shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div role="listbox" aria-label="Filter certificates by review status" className="absolute right-0 top-[calc(100%+6px)] z-30 w-full min-w-[190px] overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
          {OPTIONS.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange?.(option.value);
                  setIsOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-xs transition sm:text-sm ${active ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50"}`}
              >
                {option.label}
                {active && <Check size={14} className="text-blue-600" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CertificateFilter;
