import {
  Award,
  BadgeCheck,
  Briefcase,
  ClipboardCheck,
  FileText,
  FolderKanban,
  GraduationCap,
  House,
  Microscope,
  Settings,
  Star,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";

// One list drives the sidebar, the phone tab bar and the header search.
// `short` marks the items shown in the phone tab bar.
export const STUDENT_NAV = [
  {
    items: [
      { title: "Dashboard", short: "Home", path: "/student/dashboard", icon: House, keywords: "home overview summary" },
    ],
  },
  {
    label: "Studies",
    items: [
      { title: "Academics", short: "Academics", path: "/student/academics", icon: GraduationCap, keywords: "academic marks grades cgpa semester subjects backlogs transcript" },
      { title: "Attendance", short: "Attendance", path: "/student/attendance", icon: ClipboardCheck, keywords: "attendance absent present classes" },
      { title: "Projects", path: "/student/projects", icon: FolderKanban, keywords: "projects assignments submission work" },
      { title: "Mentor & Meetings", short: "Mentor", path: "/student/mentor-meetings", icon: Users, keywords: "mentor teacher meetings appointment schedule chat discussion" },
    ],
  },
  {
    label: "Portfolio",
    items: [
      { title: "Internships", path: "/student/internships", icon: Briefcase, keywords: "internship company employment offer experience" },
      { title: "Research", path: "/student/research", icon: Microscope, keywords: "research paper publication journal project" },
      { title: "Co-Curricular", path: "/student/co-curricular", icon: Trophy, keywords: "co curricular activities participation" },
      { title: "Extra Curricular", path: "/student/extra-curricular", icon: Star, keywords: "extra curricular events clubs activities" },
      { title: "Awards & Achievements", path: "/student/awards", icon: Award, keywords: "awards achievements prizes recognition" },
      { title: "Certificates", path: "/student/certificates", icon: BadgeCheck, keywords: "certificate certification credentials" },
      { title: "Documents", path: "/student/documents", icon: FileText, keywords: "documents files uploads pdf attachments" },
    ],
  },
  {
    label: "You",
    items: [
      { title: "Profile", path: "/student/profile", icon: UserRound, keywords: "personal information details account parent guardian contact" },
      { title: "Settings", path: "/student/settings", icon: Settings, keywords: "settings account preferences profile security password" },
    ],
  },
];

export const STUDENT_PAGES = STUDENT_NAV.flatMap((group) => group.items);
