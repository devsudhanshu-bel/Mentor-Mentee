import { CalendarDays, GraduationCap, Users } from "lucide-react";

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// Turns the search response into groups of links, in display order.
export const buildSearchGroups = ({ mentors = [], students = [], meetings = [] } = {}) =>
  [
    {
      label: "Mentors",
      icon: Users,
      items: mentors.map((mentor) => ({
        key: mentor.id,
        title: mentor.fullName,
        detail: [mentor.employeeCode, mentor.designation].filter(Boolean).join(" · "),
        to: `/admin/mentor/${mentor.id}`,
      })),
    },
    {
      label: "Students",
      icon: GraduationCap,
      items: students.map((student) => ({
        key: student.id,
        title: student.fullName,
        detail: [student.registerNumber, student.semester && `Semester ${student.semester}`]
          .filter(Boolean)
          .join(" · "),
        to: `/admin/overview/students/${student.id}`,
      })),
    },
    {
      label: "Meetings",
      icon: CalendarDays,
      items: meetings.map((meeting) => ({
        key: meeting.id,
        title: meeting.title,
        detail: [formatDate(meeting.startAt), meeting.studentName, meeting.mentorName]
          .filter(Boolean)
          .join(" · "),
        to: `/admin/mentor/${meeting.mentorId}?tab=meetings`,
      })),
    },
  ].filter((group) => group.items.length > 0);
