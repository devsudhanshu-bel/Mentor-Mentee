import { Link } from "react-router-dom";
import { FolderKanban, CalendarCheck2, Users } from "lucide-react";

import MonthlyReportPanel from "../../components/Admin/Insights/MonthlyReportPanel";
import AdminPage from "../../components/layouts/AdminPage";

// Reports that are created from their own page, where the filters are.
const OTHER_REPORTS = [
  { title: "Mentors report", detail: "Filter the mentor list, then export it.", to: "/admin/mentors", icon: Users },
  { title: "Project roster", detail: "Students and their projects.", to: "/admin/projects", icon: FolderKanban },
  { title: "Completed meetings", detail: "Open a mentor, then the Meetings tab.", to: "/admin/mentors", icon: CalendarCheck2 },
];

const Reports = () => (
  <AdminPage title="Reports" description="Download PDF reports for department meetings and records.">
    <MonthlyReportPanel />
    <section aria-labelledby="other-reports" className="space-y-3">
      <h2 id="other-reports" className="px-1 text-base font-bold text-slate-900 sm:text-lg">Other reports</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {OTHER_REPORTS.map(({ title, detail, to, icon: Icon }) => (
          <Link
            key={title}
            to={to}
            className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:bg-blue-50"
          >
            <Icon size={20} className="shrink-0 text-blue-600" />
            <span>
              <span className="block text-sm font-semibold text-slate-800">{title}</span>
              <span className="block text-xs text-slate-600">{detail}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  </AdminPage>
);

export default Reports;
