import React from "react";

import {
  Users,
  GraduationCap,
  UserCheck,
  UserX,
  CalendarCheck2,
  CalendarClock,
  FolderKanban,
  CalendarX2,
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
      // Weeks run Monday to Sunday (India time); value is this week so far.
      title: "Mentors Without Meetings",
      value: formatNumber(kpis.mentorsWithoutMeetingsThisWeek),
      subtitle: `This week · Last week: ${formatNumber(
        kpis.mentorsWithoutMeetingsLastWeek,
      )}`,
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