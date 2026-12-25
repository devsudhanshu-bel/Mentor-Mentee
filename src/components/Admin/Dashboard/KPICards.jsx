import React, { useState } from "react";
import { Link } from "react-router-dom";

import {
  Users,
  GraduationCap,
  UserCheck,
  UserX,
  CalendarCheck2,
  CalendarClock,
  FolderKanban,
  CalendarX2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import StatCard from "./StatCard";

const formatNumber = (value) => {
  if (value === null || value === undefined) {
    return "—";
  }

  return Number(value).toLocaleString("en-IN");
};

const KPICards = ({ kpis = {}, unsupportedMetrics = {} }) => {
  // Meeting metrics are available when the backend explicitly
  // marks them as supported.
  const meetingsAvailable = unsupportedMetrics.meetings === false;

  // Week picker for "Mentors Without Meetings" (index 0 = this week).
  const weeks = Array.isArray(kpis.mentorsWithoutMeetingsByWeek)
    ? kpis.mentorsWithoutMeetingsByWeek
    : [];
  const [weekIndex, setWeekIndex] = useState(0);
  const selectedWeek = weeks[Math.min(weekIndex, Math.max(weeks.length - 1, 0))];
  const formatDay = (value, withMonth) =>
    new Date(value).toLocaleDateString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      ...(withMonth ? { month: "short" } : {}),
    });
  const weekLabel = selectedWeek
    ? `${weekIndex === 0 ? "This week" : weekIndex === 1 ? "Last week" : `${weekIndex} weeks ago`} · ${formatDay(
        selectedWeek.weekStart,
        true,
      )} – ${formatDay(new Date(selectedWeek.weekEnd).getTime() - 1, true)}`
    : "This week";

  const stats = [
    {
      title: "Total Mentors",
      value: formatNumber(kpis.totalMentors),
      subtitle: "Active faculty mentors",
      icon: Users,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
    },

    {
      title: "Total Students",
      value: formatNumber(kpis.totalStudents),
      subtitle: "Active students",
      icon: GraduationCap,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
    },

    {
      title: "Assigned Students",
      value: formatNumber(kpis.assignedStudents),
      subtitle: "Currently under mentors",
      icon: UserCheck,
      iconBg: "bg-orange-50",
      iconColor: "text-orange-500",
    },

    {
      title: "Unassigned Students",
      value: formatNumber(kpis.unassignedStudents),
      subtitle: "Need mentor assignment",
      icon: UserX,
      iconBg: "bg-red-50",
      iconColor: "text-red-500",
    },

    {
      title: "Meetings Conducted",
      value: meetingsAvailable
        ? formatNumber(kpis.meetingsConducted)
        : "—",
      subtitle: meetingsAvailable
        ? "Completed across all mentors"
        : "Meeting data unavailable",
      icon: CalendarCheck2,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
    },

    {
      title: "Upcoming Meetings",
      value: meetingsAvailable
        ? formatNumber(kpis.upcomingMeetings)
        : "—",
      subtitle: meetingsAvailable
        ? "Next 7 days"
        : "Meeting data unavailable",
      icon: CalendarClock,
      iconBg: "bg-sky-50",
      iconColor: "text-sky-600",
    },

    {
      title: "Mentors with Projects",
      value:
        kpis.mentorsWithProjects !== null && kpis.mentorsWithProjects !== undefined
          ? `${formatNumber(kpis.mentorsWithProjects)} / ${formatNumber(kpis.totalMentors)}`
          : "—",
      subtitle: "Have assigned at least one project",
      icon: FolderKanban,
      iconBg: "bg-green-50",
      iconColor: "text-green-600",
    },

    {
      // Weeks run Monday to Sunday (India time). Arrows pick the week.
      title: "Mentors Without Meetings",
      value: formatNumber(selectedWeek?.withoutMeetings ?? kpis.mentorsWithoutMeetingsThisWeek),
      subtitle: weekLabel,
      footer: weeks.length > 1 && (
        <div className="mt-1.5 flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous week"
            disabled={weekIndex >= weeks.length - 1}
            onClick={() => setWeekIndex((i) => Math.min(i + 1, weeks.length - 1))}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft size={13} />
          </button>
          <button
            type="button"
            aria-label="Next week"
            disabled={weekIndex === 0}
            onClick={() => setWeekIndex((i) => Math.max(i - 1, 0))}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronRight size={13} />
          </button>
          <Link
            to={`/admin/mentor-follow-up?week=${weekIndex}`}
            className="ml-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline"
          >
            View list
          </Link>
        </div>
      ),
      icon: CalendarX2,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
    },
  ];

  return (
    <section className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((item) => (
        <StatCard key={item.title} {...item} />
      ))}
    </section>
  );
};

export default KPICards;