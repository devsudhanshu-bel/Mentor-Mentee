// Building blocks shared by the student pages.
import { useEffect, useId, useRef, useState } from "react";
import { NavLink } from "react-router-dom";
import { X } from "lucide-react";

import departmentLogo from "../assets/ai-department-logo.webp";
import christLogo from "../assets/logo.png";
import { initialsOf } from "./helpers";

/** The university and department logos, side by side. */
export const Logos = () => (
  <span className="s-logos">
    <img className="christ" src={christLogo} alt="CHRIST (Deemed to be University)" width="1794" height="608" />
    <img className="department" src={departmentLogo} alt="Department of AI and Data Science Engineering" width="2064" height="2052" />
    <span className="s-logos-name" aria-hidden="true">AI and Data Science<br />Engineering</span>
  </span>
);

/** A person's photo, or their initials when there is none or it cannot be loaded. */
export const Face = ({ src, name }) => {
  const [failed, setFailed] = useState("");
  return src && failed !== src ? <img src={src} alt="" onError={() => setFailed(src)} /> : name && initialsOf(name);
};

export const PageHead = ({ title, children }) => (
  <div className="s-head">
    <h1>{title}</h1>
    {children}
  </div>
);

export const Switch = ({ label, items }) => (
  <nav aria-label={label} className="s-switch">
    {items.map(([text, to]) => <NavLink key={to} to={to}>{text}</NavLink>)}
  </nav>
);

export const Panel = ({ tone = "", size = "", className = "", children, ...rest }) => (
  <section className={`s-panel ${tone} ${size} ${className}`} {...rest}>{children}</section>
);

export const Loading = ({ what = "this page" }) => <p role="status" className="s-empty">Loading {what}…</p>;

export const Problem = ({ text, onRetry }) =>
  text ? (
    <div role="alert" className="s-note peach s-row" style={{ marginBottom: 18 }}>
      <span>{text}</span>
      {onRetry && <button type="button" className="s-ghost" onClick={onRetry}>Try again</button>}
    </div>
  ) : null;

export const Bar = ({ value, low = false, marked = false, label }) => (
  <div role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} className={`s-bar ${low ? "low" : ""} ${marked ? "marked" : ""}`}>
    <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
  </div>
);

export const Ring = ({ value, text, size }) => (
  <div className="s-ring" style={size ? { width: size } : undefined}>
    <svg role="img" aria-label={`Attendance ${text}`} viewBox="0 0 200 200">
      <g transform="rotate(-90 100 100)" fill="none" strokeWidth="22">
        <circle cx="100" cy="100" r="86" stroke="var(--cream)" />
        <circle cx="100" cy="100" r="86" pathLength="100" stroke="var(--ink)" strokeLinecap={value > 0 ? "round" : "butt"} strokeDasharray={`${value} 100`} />
      </g>
    </svg>
    <strong>{text}</strong>
  </div>
);

export const SpeechBubbles = (props) => (
  <svg aria-hidden="true" viewBox="0 0 330 270" {...props}>
    <g className="s-bubble">
      <path d="M40 30h180a30 30 0 0 1 30 30v62a30 30 0 0 1-30 30H96l-42 36v-36H40a30 30 0 0 1-30-30V60a30 30 0 0 1 30-30z" fill="var(--ink)" />
      <path d="M48 72h150M48 104h96" stroke="var(--butter)" strokeWidth="13" strokeLinecap="round" />
    </g>
    <g className="s-bubble" style={{ animationDelay: ".18s" }}>
      <path d="M150 118h138a28 28 0 0 1 28 28v52a28 28 0 0 1-28 28h-8v32l-38-32h-92a28 28 0 0 1-28-28v-52a28 28 0 0 1 28-28z" fill="var(--cream)" />
      <circle cx="176" cy="172" r="10" fill="var(--coral)" />
      <circle cx="219" cy="172" r="10" fill="var(--sage)" />
      <circle cx="262" cy="172" r="10" fill="var(--lilac)" />
    </g>
  </svg>
);

export const Field = ({ label, className = "", options, rows, ...rest }) => (
  <label className={`s-field ${className}`}>
    <span>{label}</span>
    {options ? (
        <select className="s-input" {...rest}>
          {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      ) : rows ? <textarea className="s-input" rows={rows} {...rest} type={undefined} /> : <input className="s-input" {...rest} />}
  </label>
);

/** File box that takes a click or a drop. */
export const FileDrop = ({ file, hint, accept, onFile, label = "Choose a file or drop it here" }) => {
  const [over, setOver] = useState(false);
  return (
    <label className={`s-drop ${over ? "over" : ""}`} onDragOver={() => setOver(true)} onDragLeave={() => setOver(false)} onDrop={() => setOver(false)}>
      <strong>{file?.name ?? label}</strong>
      <span className="s-muted">{hint}</span>
      <input
        type="file"
        accept={accept}
        aria-label={label}
        onChange={(event) => {
          const next = event.target.files?.[0];
          event.target.value = "";
          if (next) onFile(next);
        }}
      />
    </label>
  );
};

/** Pop-up: closes with Escape, keeps Tab inside, gives focus back when closed. */
export const Dialog = ({ title, onClose, children, footer, busy = false }) => {
  const id = useId();
  const box = useRef(null);
  const close = useRef(null);
  useEffect(() => {
    close.current = busy ? null : onClose;
  });
  useEffect(() => {
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    const onKey = (event) => {
      if (document.querySelector('[role="alertdialog"]')) return; // a confirm box is on top
      if (event.key === "Escape") close.current?.();
      if (event.key !== "Tab") return;
      const stops = [...box.current.querySelectorAll("a[href], button:not(:disabled), input:not(:disabled), select, textarea")];
      const edge = event.shiftKey ? stops[0] : stops.at(-1);
      if (document.activeElement === edge || document.activeElement === box.current) {
        event.preventDefault();
        (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  return (
    <div className="s-shade" onMouseDown={(event) => event.target === event.currentTarget && close.current?.()}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} className="s-dialog" style={{ outline: "none" }}>
        <header>
          <h2 id={id}>{title}</h2>
          <button type="button" className="s-round" aria-label="Close" onClick={onClose} disabled={busy}><X size={20} strokeWidth={3} /></button>
        </header>
        {children}
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  );
};
