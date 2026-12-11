import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Users, CalendarDays, CheckCircle2, PlayCircle, ArrowRight } from "lucide-react";

import MentorSidebar from "../../components/layouts/MentorSidebar";
import MentorHeader from "../../components/layouts/MentorHeader";
import TodaysSchedule from "../../components/Mentors/Dashboard/TodaysSchedule";
import UpcomingDeadlines from "../../components/Mentors/Dashboard/UpcomingDeadlines";
import MentoringAttendancePanel from "../../components/Mentors/Dashboard/MentoringAttendancePanel";
import MentorAnnouncementsCard from "../../components/Mentors/Dashboard/MentorAnnouncementsCard";
import api from "../../api/axios";
import { getMentorProfile } from "../../api/profile.api";

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

const weekStart = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return date;
};

const StatTile = ({ icon: Icon, label, value, hint }) => (
  <div className="rounded-xl border border-line bg-surface p-4">
    <div className="flex items-center gap-2 text-xs font-medium text-fg-muted">
      <Icon size={15} className="text-accent" />
      {label}
    </div>
    <div className="mt-2 text-2xl font-semibold tabular-nums text-fg">{value}</div>
    {hint && <div className="mt-0.5 text-xs text-fg-subtle">{hint}</div>}
  </div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const [students, setStudents] = useState(null);
  const [meetings, setMeetings] = useState(null);
  const [mentorName, setMentorName] = useState("");

  useEffect(() => {
    getMentorProfile()
      .then((response) => setMentorName(response?.profile?.fullName || response?.profile?.name || ""))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    Promise.allSettled([api.get("/mentor/students"), api.get("/mentor/meetings")]).then(([s, m]) => {
      if (!active) return;
      const sp = s.status === "fulfilled" ? s.value.data?.data : [];
      const mp = m.status === "fulfilled" ? m.value.data?.data : [];
      setStudents(Array.isArray(sp) ? sp : sp?.students || []);
      setMeetings(Array.isArray(mp) ? mp : mp?.meetings || []);
    });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    if (!students || !meetings) return null;
    const start = weekStart();
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

    return {
      mentees: students.filter((s) => String(s.status || "ACTIVE").toUpperCase() === "ACTIVE").length,
      thisWeek: meetings.filter((m) => {
        const at = new Date(m.startAt);
        return at >= start && at < end && m.status !== "CANCELLED";
      }).length,
      completed: meetings.filter((m) => m.status === "COMPLETED" && new Date(m.endedAt || m.startAt) >= monthStart).length,
      unfinished: meetings.filter((m) => m.status === "IN_PROGRESS" && !m.groupId),
    };
  }, [students, meetings]);

  // "DR. SAHAAYA ARUL MARY" -> "Dr. Sahaaya"
  const firstName = mentorName
    .toLowerCase()
    .split(" ")
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-bg">
      <MentorSidebar />

      <div className="min-h-screen min-w-0 w-full lg:ml-[var(--sidebar-w)] lg:w-[calc(100%-var(--sidebar-w))]">
        <MentorHeader />

        <main className="mx-auto w-full max-w-[1400px] space-y-6 p-4 sm:p-6 lg:p-8">
          {/* Greeting */}
          <section className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm text-fg-muted">{today}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-fg">
                {greeting()}{firstName ? `, ${firstName}` : ""}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate("/mentor/students")}
              className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-accent hover:underline"
            >
              View my students <ArrowRight size={15} />
            </button>
          </section>

          {/* KPI strip */}
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Summary">
            <StatTile icon={Users} label="Mentees" value={stats ? stats.mentees : "–"} hint="Active assignments" />
            <StatTile icon={CalendarDays} label="Meetings this week" value={stats ? stats.thisWeek : "–"} hint="Excluding cancelled" />
            <StatTile icon={CheckCircle2} label="Completed this month" value={stats ? stats.completed : "–"} />
            <StatTile icon={PlayCircle} label="Unfinished meetings" value={stats ? stats.unfinished.length : "–"} hint={stats?.unfinished.length ? "Continue or end them" : "All clear"} />
          </section>

          {/* Bento grid */}
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="min-w-0 xl:col-span-7">
              <TodaysSchedule />
            </div>

            <div className="min-w-0 space-y-4 xl:col-span-5">
              {stats?.unfinished.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <h3 className="text-sm font-semibold text-amber-900">Unfinished meetings</h3>
                  <ul className="mt-2 space-y-1.5">
                    {stats.unfinished.slice(0, 3).map((meeting) => (
                      <li key={meeting.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-amber-900">
                          {meeting.title || "Meeting"}
                          <span className="ml-1.5 text-xs text-amber-700">
                            {new Date(meeting.startAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate("/mentor/meetings")}
                          className="shrink-0 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          Continue
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <UpcomingDeadlines />
            </div>

            <div className="min-w-0 xl:col-span-7">
              <MentoringAttendancePanel />
            </div>

            <div className="min-w-0 xl:col-span-5">
              <MentorAnnouncementsCard />
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
