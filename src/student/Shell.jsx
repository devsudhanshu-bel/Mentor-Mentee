// The frame around every student page: menu, search and the student's own profile.
// It stays mounted while pages change, so these requests run once, not per page.
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Bell, Search } from "lucide-react";

import { getAcademicOverview } from "../api/academic.api";
import { getDocumentsDashboard } from "../api/document.api";
import { getPersonalProfile } from "../api/profile.api";
import studentProjectsApi from "../api/studentProjects.api";
import authStorage from "../utils/storage";
import { kindOf, unwrap, useStudentLook } from "./helpers";
import Pickers from "./Pickers";
import { Dialog, Face, Glide, Loading, Logos } from "./ui";
import Updates, { markUpdatesSeen, marksToDo, unseenUpdates } from "./Updates";
import WhatsNew, { hasSeenNews } from "./WhatsNew";
import "@fontsource-variable/gabarito";
import "./student.css";

const MENU = [
  ["Home", "/student/dashboard"],
  ["Studies", "/student/academics", ["/student/attendance"]],
  ["Mentor", "/student/mentor-meetings"],
  ["Projects", "/student/projects"],
  ["Portfolio", "/student/portfolio"],
];

const PLACES = [
  ["Home", "/student/dashboard", "dashboard overview announcements"],
  ["Marks", "/student/academics", "studies academics cgpa sgpa grades semester backlogs results"],
  ["Attendance", "/student/attendance", "studies classes absent present"],
  ["Mentor", "/student/mentor-meetings", "meetings messages chat calendar teacher"],
  ["Projects", "/student/projects", "assignments submission work"],
  ["Portfolio", "/student/portfolio", "certificates awards research activities co-curricular extra-curricular documents"],
  ["Internships", "/student/portfolio", "company offer letter"],
  ["Profile", "/student/profile", "personal parent guardian contact details photo"],
  ["Settings", "/student/settings", "password text size google calendar sign out help"],
];

const Avatar = ({ student }) => (
  <Link to="/student/profile" aria-label="Your profile and settings" className="s-avatar">
    <Face src={student?.profileImage} name={student?.fullName} />
  </Link>
);

const SearchDialog = ({ onClose }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [work, setWork] = useState([]);

  useEffect(() => {
    getDocumentsDashboard().then((data) => setWork(data?.documents ?? [])).catch(() => {});
  }, []);

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text) => words.every((word) => text.toLowerCase().includes(word));
  const places = PLACES.filter(([name, , extra]) => matches(`${name} ${extra}`));
  const found = words.length ? work.filter((item) => matches(`${item.documentName} ${kindOf(item).label} ${item.description ?? ""}`)).slice(0, 6) : [];
  const results = [
    ...places.map(([name, to]) => ({ key: name, name, note: "Page", to })),
    ...found.map((item) => ({ key: item.id, name: item.documentName, note: kindOf(item).label, to: `/student/portfolio?open=${item.id}` })),
  ];
  const go = (to) => {
    onClose();
    navigate(to);
  };

  return (
    <Dialog title="Search" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); if (results[0]) go(results[0].to); }}>
        <input className="s-input" type="search" autoFocus aria-label="Search pages and your work" placeholder="Pages and your work" value={query} onChange={(event) => setQuery(event.target.value)} />
      </form>
      <ul className="s-list ruled" style={{ marginTop: 10 }}>
        {results.map((item) => (
          <li key={item.key} style={{ padding: 0 }}>
            <button type="button" className="s-row" style={{ width: "100%", padding: "12px 4px", textAlign: "left" }} onClick={() => go(item.to)}>
              <strong style={{ fontWeight: 600 }}>{item.name}</strong>
              <span className="s-muted">{item.note}</span>
            </button>
          </li>
        ))}
      </ul>
      {!results.length && <p className="s-empty">Nothing found. Try another word.</p>}
    </Dialog>
  );
};

const storedUser = () => {
  try {
    return JSON.parse(authStorage.getItem("user") || "{}");
  } catch {
    return {};
  }
};

const Shell = () => {
  useStudentLook();
  const { pathname } = useLocation();
  const [student, setStudent] = useState(storedUser);
  const [newProjects, setNewProjects] = useState(0);
  const [searching, setSearching] = useState(false);
  const [news, setNews] = useState(() => !hasSeenNews());
  const [marks, setMarks] = useState({ old: [], missing: [] });
  const [unseen, setUnseen] = useState(unseenUpdates);
  const [bell, setBell] = useState(false);

  // Again on every page change, so the bell is right as soon as marks are updated.
  useEffect(() => {
    getAcademicOverview().then((response) => setMarks(marksToDo(unwrap(response)))).catch(() => {});
  }, [pathname, bell]);
  const closeBell = () => {
    markUpdatesSeen();
    setUnseen([]);
    setBell(false);
  };
  const waiting = unseen.length + (marks.old.length ? 1 : 0);

  const reloadStudent = useCallback(
    () => getPersonalProfile().then((response) => setStudent((old) => ({ ...old, ...(unwrap(response) ?? {}) }))).catch(() => {}),
    [],
  );
  useEffect(() => {
    reloadStudent();
  }, [reloadStudent]);

  useEffect(() => {
    const count = () => studentProjectsApi.getUnreadCount().then(setNewProjects).catch(() => {});
    count();
    const timer = window.setInterval(() => !document.hidden && count(), 60_000);
    window.addEventListener("student-projects-read", count);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("student-projects-read", count);
    };
  }, []);

  useEffect(() => {
    const page = PLACES.find(([, to]) => pathname.startsWith(to))?.[0];
    document.title = page ? `${page} | ADSE Mentoring` : "ADSE Mentoring";
    return () => { document.title = "ADSE Mentoring"; };
  }, [pathname]);

  // Fetched ahead, so the menu's black shape never has to wait for a page's code.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const page of [() => import("./Home"), () => import("./Marks"), () => import("./Attendance"), () => import("./Mentor"), () => import("./Projects"), () => import("./Portfolio"), () => import("./Profile"), () => import("./Settings")]) page().catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  const context = useMemo(() => ({ student, reloadStudent, showNews: () => setNews(true) }), [student, reloadStudent]);

  const links = MENU.map(([name, to, also = []]) => (
    <NavLink key={to} to={to} className={({ isActive }) => (isActive || also.some((path) => pathname.startsWith(path)) ? "active" : "")}>
      <span>{name}</span>
      {name === "Projects" && newProjects > 0 && <span className="s-count" aria-label={`${newProjects} new`}>{newProjects}</span>}
    </NavLink>
  ));

  return (
    <div className="s-page">
      <header className="s-top">
        <Link to="/student/dashboard" className="s-brand"><Logos /></Link>
        <Glide as="nav" aria-label="Main" className="s-nav">{links}</Glide>
        <button type="button" className="s-btn s-desk" onClick={() => setSearching(true)}>Search</button>
        <button type="button" className="s-round s-phone" aria-label="Search" onClick={() => setSearching(true)}><Search size={20} strokeWidth={2.6} style={{ margin: "auto" }} /></button>
        <button type="button" className="s-round s-bell" aria-label={waiting ? `Updates, ${waiting} new` : "Updates"} onClick={() => setBell(true)}>
          <Bell size={20} strokeWidth={2.4} aria-hidden="true" />
          {waiting > 0 && <span aria-hidden="true">{waiting}</span>}
        </button>
        <Avatar student={student} />
      </header>
      <main>
        <Suspense fallback={<Loading />}>
          <Outlet context={context} />
        </Suspense>
      </main>
      <Glide as="nav" aria-label="Main, bottom" className="s-tabbar">{links}</Glide>
      <Pickers />
      {searching && <SearchDialog onClose={() => setSearching(false)} />}
      {bell && <Updates marks={marks} unseen={unseen} onClose={closeBell} onTour={() => { closeBell(); setNews(true); }} />}
      {news && <WhatsNew marks={marks} onClose={() => setNews(false)} />}
    </div>
  );
};

export default Shell;
