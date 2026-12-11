import {
  LayoutDashboard,
  Users,
  CalendarDays,
  MessageSquare,
  FolderKanban,
  User,
} from "lucide-react";

// Mentor navigation (sidebar, phone tab bar, command palette).
export const MENTOR_NAV = [
  { title: "Dashboard", path: "/mentor/dashboard", icon: LayoutDashboard, short: "Home" },
  { title: "My Students", path: "/mentor/students", icon: Users, short: "Students" },
  { title: "Meetings", path: "/mentor/meetings", icon: CalendarDays, short: "Meetings" },
  { title: "Discussions", path: "/mentor/discussions", icon: MessageSquare, short: "Chat" },
  { title: "Projects", path: "/mentor/projects", icon: FolderKanban },
  { title: "Profile", path: "/mentor/profile", icon: User, short: "Me" },
];
