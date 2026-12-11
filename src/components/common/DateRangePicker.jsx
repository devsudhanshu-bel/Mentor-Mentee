import React, { useEffect, useRef, useState } from "react";
import { Calendar, X } from "lucide-react";

// Range value is a string "YYYY-MM-DD|YYYY-MM-DD" (either side may be empty),
// or "" for no date filter. A string keeps it easy to store in existing state.

const pad = (n) => String(n).padStart(2, "0");
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseRange = (value) => {
  const [from = "", to = ""] = String(value || "").split("|");
  return { from, to };
};

// dateKey is a local "YYYY-MM-DD" string.
export const isInDateRange = (dateKey, value) => {
  const { from, to } = parseRange(value);
  if (!from && !to) return true;
  if (!dateKey) return false;
  if (from && dateKey < from) return false;
  if (to && dateKey > to) return false;
  return true;
};

const fmt = (key) => {
  if (!key) return "";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const formatDateRange = (value) => {
  const { from, to } = parseRange(value);
  if (!from && !to) return "";
  if (from && to) return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`;
  return from ? `From ${fmt(from)}` : `Until ${fmt(to)}`;
};

// Builds a range of N days ending today (past) or starting today (future).
const daysRange = (days, direction) => {
  const today = new Date();
  const other = new Date(today);
  other.setDate(today.getDate() + (direction === "future" ? days - 1 : -(days - 1)));
  return direction === "future"
    ? `${toKey(today)}|${toKey(other)}`
    : `${toKey(other)}|${toKey(today)}`;
};

const DateRangePicker = ({
  value = "",
  onChange,
  direction = "past",
  maxDays = 180,
  ariaLabel = "Filter meetings by date range",
}) => {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(30);
  const ref = useRef(null);
  const { from, to } = parseRange(value);
  const word = direction === "future" ? "Next" : "Last";

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const setFromTo = (f, t) => onChange(f || t ? `${f}|${t}` : "");
  const applyDays = (n) => {
    setDays(n);
    onChange(daysRange(n, direction));
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white py-3 pl-3 pr-9 text-left text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
      >
        <Calendar size={17} className="shrink-0 text-slate-400" />
        <span className={value ? "truncate text-slate-800" : "truncate text-slate-400"}>
          {value ? formatDateRange(value) : "Select date range"}
        </span>
      </button>

      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear date range"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={15} />
        </button>
      )}

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(320px,90vw)] space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          {/* Quick presets */}
          <div className="flex flex-wrap gap-2">
            {[7, 30, 90].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => applyDays(n)}
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
              >
                {word} {n} days
              </button>
            ))}
          </div>

          {/* Slider: pick how many days */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600">
                {word} {days} day{days === 1 ? "" : "s"}
              </span>
              <span className="text-slate-400">1 – {maxDays}</span>
            </div>
            <input
              type="range"
              min={1}
              max={maxDays}
              value={days}
              onChange={(e) => applyDays(Number(e.target.value))}
              aria-label={`${word} how many days`}
              className="w-full accent-blue-600"
            />
          </div>

          {/* Custom from / to */}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs font-semibold text-slate-500">
              From
              <input
                type="date"
                value={from}
                max={to || undefined}
                onChange={(e) => setFromTo(e.target.value, to)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-400"
              />
            </label>
            <label className="text-xs font-semibold text-slate-500">
              To
              <input
                type="date"
                value={to}
                min={from || undefined}
                onChange={(e) => setFromTo(from, e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-400"
              />
            </label>
          </div>

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => onChange("")}
              className="text-xs font-semibold text-slate-500 hover:underline"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DateRangePicker;
