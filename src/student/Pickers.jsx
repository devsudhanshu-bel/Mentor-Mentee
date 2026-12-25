// Replaces the browser's own drop-down lists and date calendars with ones in our look.
// It listens for every <select> and date or month <input> on the student side, so the
// fields themselves (and the older windows that use them) need no changes.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const GAP = 8;

const fieldOf = (event) => {
  const field = event.target.closest?.('select, input[type="date"], input[type="month"]');
  return field && !field.disabled && !field.readOnly && !field.multiple ? field : null;
};
const nameOf = (field) =>
  field.getAttribute("aria-label") || field.labels?.[0]?.querySelector("span")?.textContent || field.labels?.[0]?.firstChild?.textContent || field.parentElement?.querySelector("label")?.textContent || "Choose";

/** Changes the field the way typing would, so React and the form notice. */
const fill = (field, value) => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value").set.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
};

/** Focus goes back to the field, except to a date opened by mouse: the browser paints a focused date blue. */
const giveBack = (field, byMouse) => {
  if (!byMouse || field.matches("select")) field.focus({ preventScroll: true });
};

const pad = (number) => String(number).padStart(2, "0");
const keyOf = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const dateOf = (key) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};

/** Puts the list next to its field: below, or above when there is more room there. */
const beside = (list, field) => {
  const { left, top, bottom, width } = field.getBoundingClientRect();
  const isList = field.matches("select");
  Object.assign(list.style, { top: "", bottom: "", maxHeight: "", minWidth: isList ? `${width}px` : "" });
  const below = window.innerHeight - bottom - GAP * 2;
  const above = top - GAP * 2;
  // A list may scroll; a calendar is always whole, over the field if there is no room beside it.
  const need = isList ? Math.min(list.scrollHeight, 340) : list.offsetHeight;
  const up = below < need && (isList ? above > below : above >= need);
  if (isList) list.style.maxHeight = `${Math.max(160, Math.min(340, up ? above : below))}px`;
  list.style.left = `${Math.max(GAP, Math.min(left, window.innerWidth - list.offsetWidth - GAP))}px`;
  // Held at the edge next to the field, so a change of height grows away from it.
  if (up) list.style.bottom = `${window.innerHeight - top + GAP}px`;
  else list.style.top = `${isList ? bottom + GAP : Math.max(GAP, Math.min(bottom + GAP, window.innerHeight - need - GAP))}px`;
  list.style.transformOrigin = up ? "bottom" : "top";
};

const Options = ({ field, onPick }) => (
  <div role="listbox" aria-label={nameOf(field)} className="s-options">
    {[...field.options].filter((option) => !option.hidden).map((option) => (
      <button key={`${option.index}-${option.value}`} type="button" role="option" aria-selected={option.selected} disabled={option.disabled} tabIndex={-1} onClick={() => onPick(option.value)}>
        <span>{option.text}</span>
        {option.selected && <Check size={18} strokeWidth={3} aria-hidden="true" />}
      </button>
    ))}
  </div>
);

const Calendar = ({ field, onPick: onChoose }) => {
  const today = keyOf(new Date());
  // A month field ("2025-01") works like a date whose day is never asked.
  const monthly = field.type === "month";
  const whole = (text, day) => (monthly && text ? `${text}-${day}` : text);
  const [value, min, max] = [whole(field.value, "01"), whole(field.min, "01"), whole(field.max, "31")];
  const onPick = (key) => onChoose(monthly ? key.slice(0, 7) : key);
  const base = monthly ? "months" : "days";
  const allowed = (key) => (!min || key >= min) && (!max || key <= max);
  const [day, setDay] = useState(value || (allowed(today) ? today : max || min));
  // A birthday is years away, so start with the year.
  const [view, setView] = useState(!value && /birth/i.test(nameOf(field)) ? "years" : base);
  const grid = useRef(null);
  const shown = dateOf(day);
  const [year, month] = [shown.getFullYear(), shown.getMonth()];
  const firstYear = year - (year % 12);

  useEffect(() => {
    grid.current?.querySelector('[data-on="true"]')?.focus({ preventScroll: true });
  }, [day, view]);

  // Keeps the day when it exists in the new month: 31 March goes to 30 April.
  const show = (nextYear, nextMonth) => {
    const last = new Date(nextYear, nextMonth + 1, 0).getDate();
    setDay(keyOf(new Date(nextYear, nextMonth, Math.min(shown.getDate(), last))));
  };
  const step = (by) => (view === "days" ? show(year, month + by) : show(year + by * (view === "years" ? 12 : 1), month));
  const onKeyDown = (event) => {
    const across = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const down = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    const page = { PageUp: -1, PageDown: 1 }[event.key];
    if (!across && !down && !page) return;
    event.preventDefault();
    if (page) step(page);
    else if (view === "days") setDay(keyOf(new Date(year, month, shown.getDate() + (across ?? down * 7))));
    else if (view === "months") show(year, month + (across ?? down * 3));
    else show(year + (across ?? down * 3), month);
  };

  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const title = view === "days" ? `${MONTHS[month]} ${year}` : view === "months" ? year : `${firstYear} to ${firstYear + 11}`;
  const unit = view === "days" ? "month" : view === "months" ? "year" : "years";

  return (
    <div role="dialog" aria-label={nameOf(field)} onKeyDown={onKeyDown}>
      <div className="s-cal-top">
        <button type="button" aria-label={`Previous ${unit}`} onClick={() => step(-1)}><ChevronLeft size={20} strokeWidth={2.6} /></button>
        <button type="button" className="title" aria-live="polite" onClick={() => setView(view === base ? "years" : base)}>{title}</button>
        <button type="button" aria-label={`Next ${unit}`} onClick={() => step(1)}><ChevronRight size={20} strokeWidth={2.6} /></button>
      </div>
      <div ref={grid} className={`s-cal ${view}`} key={`${view}-${view === "days" ? `${year}-${month}` : view === "months" ? year : firstYear}`}>
        {view === "days" && (
          <>
            {DAYS.map((name) => <span key={name} aria-hidden="true">{name}</span>)}
            {Array.from({ length: count }, (_, index) => {
              const key = `${year}-${pad(month + 1)}-${pad(index + 1)}`;
              return (
                <button key={key} type="button" data-on={key === day} aria-pressed={key === value} aria-current={key === today ? "date" : undefined} aria-label={dateOf(key).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })} disabled={!allowed(key)} tabIndex={key === day ? 0 : -1} style={index ? undefined : { gridColumnStart: lead + 1 }} onClick={() => onPick(key)}>
                  {index + 1}
                </button>
              );
            })}
          </>
        )}
        {view === "months" && MONTHS.map((name, index) => (
          <button key={name} type="button" data-on={index === month} aria-pressed={value.startsWith(`${year}-${pad(index + 1)}`)} aria-label={name} disabled={!allowed(`${year}-${pad(index + 1)}-31`) && !allowed(`${year}-${pad(index + 1)}-01`)} onClick={() => { if (monthly) onPick(`${year}-${pad(index + 1)}`); else { show(year, index); setView("days"); } }}>{name.slice(0, 3)}</button>
        ))}
        {view === "years" && Array.from({ length: 12 }, (_, index) => firstYear + index).map((number) => (
          <button key={number} type="button" data-on={number === year} aria-pressed={value.startsWith(String(number))} disabled={!allowed(`${number}-12-31`) && !allowed(`${number}-01-01`)} onClick={() => { show(number, month); setView("months"); }}>{number}</button>
        ))}
      </div>
      <div className="s-cal-foot">
        <button type="button" disabled={!allowed(today)} onClick={() => onPick(today)}>{monthly ? "This month" : "Today"}</button>
        {value && !field.required && <button type="button" onClick={() => onPick("")}>Clear</button>}
      </div>
    </div>
  );
};

const Pickers = () => {
  const [field, setField] = useState(null);
  const box = useRef(null);
  const byMouseRef = useRef(false);
  const openField = useRef(null);

  useEffect(() => {
    openField.current = field;
    field?.setAttribute("data-picking", "");
    return () => field?.removeAttribute("data-picking");
  }, [field]);

  // ---------- Opening ----------
  useEffect(() => {
    let touch = null;
    const toggle = (next, byKeyboard = false) => {
      byMouseRef.current = !byKeyboard;
      if (byKeyboard || next.matches("select")) next.focus({ preventScroll: true });
      setField((old) => (old === next ? null : next));
    };
    const onMouseDown = (event) => {
      if (box.current?.contains(event.target)) return;
      const next = event.button === 0 ? fieldOf(event) : null;
      if (next) {
        event.preventDefault(); // stops the browser's own list
        toggle(next);
      } else if (openField.current) {
        event.stopPropagation(); // only the list closes, not the window behind it
        setField(null);
      }
    };
    const onTouchStart = (event) => {
      const { clientX: x, clientY: y } = event.touches[0];
      touch = fieldOf(event) && { x, y };
    };
    const onTouchEnd = (event) => {
      const { clientX, clientY } = event.changedTouches[0];
      const next = touch && Math.hypot(clientX - touch.x, clientY - touch.y) < 10 ? fieldOf(event) : null;
      touch = null;
      if (!next) return;
      event.preventDefault();
      toggle(next);
    };
    const onClick = (event) => event.target.matches?.('input[type="date"], input[type="month"]') && event.preventDefault();
    const onKeyDown = (event) => {
      const next = !openField.current && !event.ctrlKey && !event.metaKey ? fieldOf(event) : null;
      if (!next) return;
      const opens = next.matches("select") ? [" ", "Enter", "ArrowDown", "ArrowUp", "F4"].includes(event.key) : event.key === " " || event.key === "F4" || (event.altKey && event.key === "ArrowDown");
      if (!opens) return;
      event.preventDefault();
      event.stopPropagation();
      toggle(next, true);
    };
    document.addEventListener("mousedown", onMouseDown, true);
    document.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    document.addEventListener("touchend", onTouchEnd, { capture: true, passive: false });
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  // ---------- While open ----------
  useEffect(() => {
    if (!field) return undefined;
    let typed = "";
    let timer;
    const close = () => setField(null);
    const onKeyDown = (event) => {
      const inside = box.current?.contains(document.activeElement);
      if (event.key === "Escape" || event.key === "Tab") {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopImmediatePropagation(); // the window behind stays open
        }
        if (inside) giveBack(field, byMouseRef.current);
        close();
        return;
      }
      if (!field.matches("select")) return;
      const options = [...box.current.querySelectorAll('[role="option"]:not(:disabled)')];
      const at = options.indexOf(document.activeElement);
      const jump = { ArrowDown: Math.min(options.length - 1, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: options.length - 1 }[event.key];
      if (jump !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        options[jump]?.focus();
      } else if (event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        typed += event.key.toLowerCase();
        window.clearTimeout(timer);
        timer = window.setTimeout(() => { typed = ""; }, 700);
        options.find((option) => option.textContent.toLowerCase().startsWith(typed))?.focus();
      }
    };
    // Phones scroll and resize by themselves (address bar, keyboard): close only if the field moves away.
    const start = field.getBoundingClientRect().top;
    const onScroll = () => Math.abs(field.getBoundingClientRect().top - start) > 24 && close();
    const onResize = () => box.current && beside(box.current, field);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    window.addEventListener("popstate", close);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("popstate", close);
    };
  }, [field]);

  useLayoutEffect(() => {
    if (!field) return;
    beside(box.current, field);
    const list = box.current;
    const chosen = field.matches("select") && (list.querySelector('[aria-selected="true"]') ?? list.querySelector('[role="option"]'));
    if (!chosen) return;
    list.scrollTop = chosen.offsetTop - list.clientHeight / 2 + chosen.offsetHeight / 2;
    chosen.focus({ preventScroll: true });
  }, [field]);

  if (!field) return null;
  const pick = (value) => {
    if (value !== field.value) fill(field, value);
    giveBack(field, byMouseRef.current);
    setField(null);
  };
  return createPortal(
    <div ref={box} className="s-picker">
      {field.matches("select") ? <Options field={field} onPick={pick} /> : <Calendar field={field} onPick={pick} />}
    </div>,
    document.body,
  );
};

export default Pickers;
