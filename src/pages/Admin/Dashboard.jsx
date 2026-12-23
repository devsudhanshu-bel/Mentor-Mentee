import React, { useEffect, useState } from "react";
import { AlertTriangle, CalendarX2 } from "lucide-react";

import AdminSidebar from "../../components/layouts/AdminSidebar";
import AdminHeader from "../../components/layouts/AdminHeader";

import DashboardBanner from "../../components/Admin/Dashboard/DashboardBanner";
import KPICards from "../../components/Admin/Dashboard/KPICards";
import StudentsPerMentor from "../../components/Admin/Dashboard/StudentsPerMentor";
import MentorWorkloadOverview from "../../components/Admin/Dashboard/MentorWorkloadOverview";
import DashboardSection from "../../components/Admin/Dashboard/DashboardSection";
import FollowUpPreview from "../../components/Admin/Dashboard/FollowUpPreview";

import { getAdminDashboardOverview } from "../../api/dashboard.api";
import {
  getMentorFollowUp,
  getStudentsNeedingAttention,
} from "../../api/adminInsights.api";

// Students with more than a missing meeting, same as "Priority" on the full list.
const loadStudentPreview = async () => {
  const { students = [] } = await getStudentsNeedingAttention();
  const priority = students.filter((s) =>
    s.reasons.some((r) => r.code !== "NO_RECENT_MEETING"),
  );
  return {
    total: priority.length,
    rows: priority.map((student) => ({
      id: student.id,
      to: `/admin/overview/students/${student.id}`,
      title: student.fullName,
      detail: student.reasons.map((reason) => reason.label).join(" · "),
    })),
  };
};

const loadMentorPreview = async () => {
  const { mentors = [] } = await getMentorFollowUp(0);
  // Longest without a meeting first.
  const ordered = [...mentors].sort(
    (a, b) => new Date(a.lastMeetingAt ?? 0) - new Date(b.lastMeetingAt ?? 0),
  );
  return {
    total: ordered.length,
    rows: ordered.map((mentor) => ({
      id: mentor.id,
      to: `/admin/mentor/${mentor.id}?tab=meetings`,
      title: mentor.fullName,
      detail: `${mentor.students} student${mentor.students === 1 ? "" : "s"} · ${
        mentor.lastMeetingAt
          ? `last meeting ${new Date(mentor.lastMeetingAt).toLocaleDateString(
              "en-IN",
              {
                timeZone: "Asia/Kolkata",
                day: "numeric",
                month: "short",
                year: "numeric",
              },
            )}`
          : "no meeting recorded"
      }`,
    })),
  };
};

const Dashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getAdminDashboardOverview();

        if (mounted) {
          setDashboard(data);
        }
      } catch (err) {
        console.error("Failed to load admin dashboard:", err);

        if (mounted) {
          setError(
            err?.response?.data?.message ||
              err?.message ||
              "Failed to load dashboard.",
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  const kpis = dashboard?.kpis || {};
  const mentors = dashboard?.mentorWorkload || [];

  const unsupportedMetrics = dashboard?.unsupportedMetrics || {
    meetings: false,
    goals: false,
  };

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-slate-100">
      {/* Sidebar */}
      <AdminSidebar />

      {/* Main content */}
      <div className="ml-0 min-h-screen w-full min-w-0 flex flex-col lg:ml-[290px] lg:w-[calc(100%-290px)]">
        {/* Header */}
        <AdminHeader />

        {/* Dashboard content */}
        <main className="min-w-0 flex-1 space-y-4 px-3 py-4 sm:space-y-5 sm:px-4 sm:py-5 lg:px-6 lg:py-6">
          {/* Welcome banner */}
          <DashboardBanner />

          {/* Error message */}
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <DashboardSection
            id="at-a-glance"
            title="At a glance"
            linkTo="/admin/reports"
            linkText="Monthly report"
          >
            {/* KPI cards */}
            {loading ? (
              <section
                aria-label="Loading dashboard metrics"
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2"
              >
                {Array.from({ length: 8 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-[88px] rounded-xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </section>
            ) : (
              <KPICards kpis={kpis} unsupportedMetrics={unsupportedMetrics} />
            )}
          </DashboardSection>

          <DashboardSection id="follow-up" title="Follow-up">
            <div className="grid gap-4 lg:grid-cols-2">
              <FollowUpPreview
                icon={AlertTriangle}
                tone="bg-red-50 text-red-600"
                title="Students who need attention"
                description="Low attendance, backlogs, falling SGPA or no mentor"
                load={loadStudentPreview}
                linkTo="/admin/needs-attention"
                emptyText="No students need attention right now."
              />
              <FollowUpPreview
                icon={CalendarX2}
                tone="bg-amber-50 text-amber-600"
                title="Mentors without meetings"
                description="No meeting held this week"
                load={loadMentorPreview}
                linkTo="/admin/mentor-follow-up"
                emptyText="Every active mentor held a meeting this week."
              />
            </div>
          </DashboardSection>

          <DashboardSection id="mentor-workload" title="Mentor workload">
            {/* Analytics */}
            <section
              aria-label="Dashboard analytics"
              className="grid grid-cols-1 xl:grid-cols-12 gap-5"
            >
              {/* Students per mentor */}
              <div className="xl:col-span-4">
                {loading ? (
                  <div className="h-[420px] rounded-3xl bg-white border border-slate-200 animate-pulse" />
                ) : (
                  <StudentsPerMentor mentors={mentors} />
                )}
              </div>

              {/* Mentor workload */}
              <div className="xl:col-span-8">
                {loading ? (
                  <div className="h-[420px] rounded-3xl bg-white border border-slate-200 animate-pulse" />
                ) : (
                  <MentorWorkloadOverview mentors={mentors} />
                )}
              </div>
            </section>
          </DashboardSection>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
