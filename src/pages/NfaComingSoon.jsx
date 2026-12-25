import { FileCheck2 } from "lucide-react";

import AdminHeader from "../components/layouts/AdminHeader";
import AdminSidebar from "../components/layouts/AdminSidebar";
import MentorHeader from "../components/layouts/MentorHeader";
import MentorSidebar from "../components/layouts/MentorSidebar";
import authStorage from "../utils/storage";

/** Holds the menu place of Note for Approval, which is built on the nfa-approval branch. */
export default function NfaComingSoon() {
  const isMentor = JSON.parse(authStorage.getItem("user") || "{}").role === "MENTOR";
  const [Sidebar, Header] = isMentor ? [MentorSidebar, MentorHeader] : [AdminSidebar, AdminHeader];

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-clip bg-slate-100">
      <Sidebar />
      <div className="min-h-screen w-full min-w-0 lg:ml-[290px] lg:w-[calc(100%-290px)]">
        <Header />
        <main className="flex min-h-[70vh] items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <FileCheck2 size={28} aria-hidden="true" />
            </span>
            <h1 className="mt-5 text-xl font-bold text-slate-900">Coming soon</h1>
            <p className="mt-2 text-sm text-slate-500">Note for Approval (NFA) is not available yet.</p>
          </div>
        </main>
      </div>
    </div>
  );
}
