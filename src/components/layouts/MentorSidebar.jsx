import React, { useEffect, useState } from "react";
import {
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";

import logo from "../../assets/ai-department-logo.png";
import { getMentorProfile } from "../../api/profile.api";

import {
  LayoutDashboard,
  Users,
  CalendarDays,
  FolderKanban,
  MessageSquare,
  User,
  Settings,
  LogOut,
  ChevronRight,
  X,
} from "lucide-react";

import authStorage from "../../utils/storage";
const menuItems = [
  {
    title: "Dashboard",
    path: "/mentor/students",
    icon: Users,
  },
  {
    title: "Meetings",
    path: "/mentor/meetings",
    icon: CalendarDays,
  },
  {
    // Opens the discussions drawer on the Meetings page.
    title: "Discussions",
    path: "/mentor/meetings",
    search: "?discussions=open",
    icon: MessageSquare,
  },
  {
    title: "Projects",
    path: "/mentor/projects",
    icon: FolderKanban,
  },
  {
    title: "Profile",
    path: "/mentor/profile",
    icon: User,
  },
];

const MentorSidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mentorName, setMentorName] = useState("");

  useEffect(() => {
    let active = true;
    getMentorProfile()
      .then((response) => {
        if (!active) return;
        const record = response?.profile;
        const name = record?.fullName || record?.name || "";
        setMentorName(name);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const handleSidebarToggle = () => {
      setMobileOpen((previous) => !previous);
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    window.addEventListener("mentor-sidebar-toggle", handleSidebarToggle);
    document.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("mentor-sidebar-toggle", handleSidebarToggle);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  //--------------------------------------------------
  // Logged In User
  //--------------------------------------------------

  const user = JSON.parse(
    authStorage.getItem("user") || "{}"
  );

  const userName = mentorName || user?.fullName || user?.name || user?.username || "Mentor";

  const userRole = user?.role || "MENTOR";

  const initial = userName.charAt(0).toUpperCase();

  //--------------------------------------------------
  // Logout
  //--------------------------------------------------

  const handleLogout = () => {
    authStorage.removeItem("accessToken");
    authStorage.removeItem("user");
    authStorage.removeItem("userRole");
    authStorage.removeItem("isAuthenticated");

    navigate("/login", {
      replace: true,
    });
  };

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close mentor sidebar"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/45 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[290px] flex-col overflow-hidden border-r border-gray-200 bg-white shadow-xl transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
        aria-hidden={!mobileOpen ? undefined : false}
      >
      {/* ================= Header ================= */}

      <div className="relative flex h-32 shrink-0 items-center justify-start gap-3 border-b border-gray-100 px-4 pt-8 lg:h-28 lg:pt-0">
        <img src={logo} alt="Department of Artificial Intelligence, CHRIST University" draggable={false} className="h-24 w-24 shrink-0 object-contain" />
        <span style={{ fontFamily: '"Times New Roman", Times, serif' }} className="whitespace-nowrap text-[10px] font-semibold leading-[1.2] tracking-normal text-slate-800">
          DEPARTMENT OF AI AND<br />
          DATA SCIENCE ENGINEERING
        </span>
        <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation menu" className="absolute right-3 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-slate-50 text-slate-500 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-100 hover:text-blue-600 lg:hidden">
          <X size={21} />
        </button>
      </div>

      <div className="flex flex-col flex-1 overflow-hidden">
        {/* ================= Navigation ================= */}

        <nav
          className="
            flex-1
            overflow-y-auto
            px-3
            py-4
            space-y-1.5
            scrollbar-thin
          "
        >
          {menuItems.map((item) => {
            const Icon = item.icon;

            const discussionsOpen = new URLSearchParams(
              location.search
            ).get("discussions") === "open";

            const active =
              location.pathname.startsWith(item.path) &&
              (item.search ? discussionsOpen : !discussionsOpen ||
                !menuItems.some((other) => other.search && other.path === item.path));

            return (
              <NavLink
                key={item.title}
                to={item.search ? `${item.path}${item.search}` : item.path}
                onClick={() => setMobileOpen(false)}
                className={`
                  group
                  relative
                  flex
                  items-center
                  justify-between
                  rounded-[18px]
                  px-4
                  py-3
                  transition-all
                  duration-300
                  hover:translate-x-1
                  ${
                    active
                      ? "bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-200"
                      : "text-gray-600 hover:bg-slate-100"
                  }
                `}
              >
                {active && (
                  <div
                    className="
                      absolute
                      left-0
                      top-1/2
                      -translate-y-1/2
                      h-8
                      w-1
                      rounded-r-full
                      bg-white
                    "
                  />
                )}

                <div className="flex items-center gap-3">
                  <div
                    className={`
                      h-10
                      w-10
                      rounded-xl
                      flex
                      items-center
                      justify-center
                      transition-all
                      duration-300
                      group-hover:scale-110
                      ${
                        active
                          ? "bg-white/20"
                          : "group-hover:bg-white group-hover:shadow-md"
                      }
                    `}
                  >
                    <Icon
                      size={19}
                      strokeWidth={2}
                    />
                  </div>

                  <span className="text-[14px] font-medium tracking-wide">
                    {item.title}
                  </span>
                </div>

                <ChevronRight
                  size={16}
                  className={`
                    transition-all
                    duration-300
                    ${
                      active
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-60 group-hover:translate-x-1"
                    }
                  `}
                />
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* ================= User Card ================= */}

      <div
        className="
          border-t
          border-gray-100
          bg-white
          p-3
          shrink-0
        "
      >
        <div
          className="
            rounded-2xl
            border
            border-gray-200
            bg-gradient-to-br
            from-white
            to-slate-50
            p-3
            transition-all
            duration-300
            hover:shadow-lg
          "
        >
          <NavLink to="/mentor/profile" onClick={() => setMobileOpen(false)} className="flex items-center gap-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500">
            <div
              className="
                h-11
                w-11
                rounded-xl
                bg-gradient-to-br
                from-blue-600
                via-blue-500
                to-indigo-600
                flex
                items-center
                justify-center
                text-white
                font-semibold
                shadow-md
              "
            >
              {initial}
            </div>

            <div className="flex-1 overflow-hidden">
              <h3 className="text-sm font-semibold text-gray-900 truncate">
                {userName}
              </h3>

              <p className="text-xs text-gray-500 capitalize">
                {userRole.toLowerCase()}
              </p>
            </div>
          </NavLink>

          <div className="my-3 h-px bg-gray-200" />

          <button
            onClick={handleLogout}
            className="
              w-full
              h-11
              rounded-xl
              flex
              items-center
              justify-center
              gap-2
              bg-red-50
              text-red-600
              text-sm
              font-medium
              transition-all
              duration-300
              hover:bg-red-500
              hover:text-white
            "
          >
            <LogOut size={17} />
            Logout
          </button>
        </div>

        <div className="mt-3 text-center">
          <p className="text-[11px] text-gray-400">
            Mentor Portal
          </p>

          <p className="text-[10px] text-gray-300 mt-1">
            Version 1.0.0
          </p>
        </div>
      </div>
      </aside>
    </>
  );
};

export default MentorSidebar;
