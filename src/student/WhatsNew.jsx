// A few slides that show a student what changed. Opens by itself once per account.
import { useRef, useState } from "react";

import authStorage from "../utils/storage";
import { Dialog, Glide } from "./ui";
import { semesterList } from "./Updates";

// For the next set of news, change the slides and this name: everyone sees them once more.
const RELEASE = "marks-2026";

const seenKey = () => {
  let id = "";
  try {
    id = JSON.parse(authStorage.getItem("user") || "{}").id ?? "";
  } catch {
    /* unreadable: one shared key is fine */
  }
  return `whatsNew:${RELEASE}:${id}`;
};

export const hasSeenNews = () => {
  try {
    return localStorage.getItem(seenKey()) !== null;
  } catch {
    return true; // storage blocked: it could never be remembered, so do not open on every visit
  }
};

const markSeen = () => {
  try {
    localStorage.setItem(seenKey(), "1");
  } catch {
    /* storage blocked: opened from Settings only */
  }
};

const NewLook = () => (
  <div className="s-new-look">
    <div className="menu"><i /><i /><i /><i /></div>
    <b className="peach" /><b className="butter" /><b className="sage" /><b className="lilac" />
  </div>
);

const Keys = () => (
  <div className="s-new-keys">
    {[["A", "Select all"], ["C", "Copy"], ["V", "Paste here"]].map(([key, does]) => (
      <div key={key}><span><kbd>Ctrl</kbd><kbd>{key}</kbd></span><small>{does}</small></div>
    ))}
  </div>
);

const Screenshot = () => (
  <div className="s-new-shot">
    <div className="shot"><i /><i /><i /></div>
    <svg viewBox="0 0 44 24" width="44" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12h36M30 3l9 9-9 9" /></svg>
    <div className="read">
      {[["Networks", 92], ["Databases", 86], ["Statistics", 78]].map(([name, percent]) => (
        <p key={name}><span>{name}</span><strong>{percent}%</strong></p>
      ))}
    </div>
  </div>
);

const Calendar = () => (
  <svg viewBox="0 0 220 150" width="220" fill="none">
    <rect x="30" y="22" width="160" height="118" rx="22" fill="var(--cream)" />
    <path d="M30 44a22 22 0 0 1 22-22h116a22 22 0 0 1 22 22v12H30z" fill="var(--ink)" />
    <path d="M70 12v22M150 12v22" stroke="var(--ink)" strokeWidth="9" strokeLinecap="round" />
    <rect x="48" y="72" width="54" height="22" rx="11" fill="var(--lilac)" />
    <rect x="112" y="102" width="60" height="22" rx="11" fill="var(--coral)" />
  </svg>
);

const slidesFor = ({ old, missing }) => [
  {
    tone: "butter",
    picture: <Keys />,
    title: old.length ? "Update your marks, the easy way" : "Paste your marks, don't type them",
    text: <>On a laptop, open your marks card in Knowledge Pro and press <b>Ctrl+A</b>, then <b>Ctrl+C</b>. Come back here, click the box and press <b>Ctrl+V</b>. Your subjects, marks and grades fill in.{" "}
      {old.length > 0 && <>Do this for <b>{semesterList(old)}</b>, saved in our old form, to see your GPA again. Your old marks stay until then.</>}
      {!old.length && missing.length > 0 && <>You still have to add <b>{semesterList(missing)}</b>.</>}</>,
    where: old.length ? "Studies, Marks, Update marks" : "Studies, Marks, Add marks",
  },
  {
    tone: "sage",
    picture: <Screenshot />,
    title: "Attendance works the same way",
    text: "Copy your attendance page and paste it. If a page can't be copied, take a screenshot and upload it instead. Check the numbers, then save.",
    where: "Studies, Attendance, Add attendance",
  },
  {
    tone: "peach",
    picture: <Calendar />,
    title: "Meetings in your Google Calendar",
    text: "Connect once, and your mentor meetings are added to your calendar with reminders. Any Google account works.",
    where: "your profile picture, Settings, Google Calendar",
  },
  {
    tone: "lilac",
    picture: <NewLook />,
    title: "The portal has a new look",
    text: "Every student page is redesigned, on your laptop and on your phone. Everything you saved is still here.",
  },
];

const WhatsNew = ({ marks, onClose }) => {
  const SLIDES = slidesFor(marks);
  const track = useRef(null);
  const [now, setNow] = useState(0);
  const last = now === SLIDES.length - 1;

  const close = () => {
    markSeen();
    onClose();
  };
  const go = (index) => track.current.scrollTo({ left: index * track.current.clientWidth });

  return (
    <Dialog title="What's new" onClose={close}>
      {/* A real scroller, so a finger can swipe it too. */}
      <div ref={track} tabIndex={-1} className="s-new" onScroll={({ currentTarget: box }) => setNow(Math.round(box.scrollLeft / box.clientWidth))}>
        {SLIDES.map(({ tone, picture, title, text, where }, index) => (
          <section key={title} className={index === now ? "on" : ""} aria-hidden={index !== now}>
            <div className={`s-new-picture ${tone}`} aria-hidden="true">{picture}</div>
            <h3>{title}</h3>
            <p>{text}</p>
            {where && <p className="where">Find it in <b>{where}</b></p>}
          </section>
        ))}
      </div>
      <p role="status" className="sr-only">{now + 1} of {SLIDES.length}: {SLIDES[now].title}</p>
      <footer className="s-new-foot">
        <Glide className="s-new-steps" role="group" aria-label="Slides">
          {SLIDES.map(({ title }, index) => (
            <button key={title} type="button" aria-pressed={index === now} aria-label={`${index + 1}: ${title}`} onClick={() => go(index)}><span>{index + 1}</span></button>
          ))}
        </Glide>
        {/* The second half of a double click on Next must not close the last slide. */}
        <button type="button" className="s-btn" onClick={(event) => (!last ? go(now + 1) : event.detail < 2 && close())}>{last ? "Got it" : "Next"}</button>
      </footer>
    </Dialog>
  );
};

export default WhatsNew;
