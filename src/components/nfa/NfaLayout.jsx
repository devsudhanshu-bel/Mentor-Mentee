import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { logout } from "../../api/auth.api";
import logo from "../../assets/logo.png";
import authStorage from "../../utils/storage";
import AdminHeader from "../layouts/AdminHeader";
import AdminSidebar from "../layouts/AdminSidebar";
import MentorHeader from "../layouts/MentorHeader";
import MentorSidebar from "../layouts/MentorSidebar";
import AccountCheck from "./AccountCheck";

const main = "mx-auto w-full min-w-0 max-w-6xl px-3 py-5 sm:px-5 md:p-8";

/** Teacher and HOD keep their own menus; Dean and Directors only have NFA. */
export default function NfaLayout({ children }) {
  const navigate = useNavigate();
  const { role, email } = JSON.parse(authStorage.getItem("user") || "{}");

  const menus = {
    MENTOR: [MentorSidebar, MentorHeader],
    ADMIN: [AdminSidebar, AdminHeader],
    SYSTEM_ADMIN: [AdminSidebar, AdminHeader],
  }[role];

  if (menus) {
    const [Sidebar, Header] = menus;
    return (
      <div className="min-h-screen w-full min-w-0 overflow-x-clip bg-slate-100">
        <Sidebar />
        <div className="min-h-screen w-full min-w-0 lg:ml-[290px] lg:w-[calc(100%-290px)]">
          <Header />
          <main className={main}>{children}</main>
        </div>
        <AccountCheck />
      </div>
    );
  }

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <img src={logo} alt="CHRIST University" className="h-11 w-auto object-contain" />
          <div className="flex min-w-0 items-center gap-4">
            <span className="hidden truncate text-sm text-slate-500 sm:block">{email}</span>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-100"
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </div>
      </header>
      <main className={main}>{children}</main>
      <AccountCheck />
    </div>
  );
}
