import React, { useCallback, useEffect, useState } from "react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";

import DashboardBanner from "../components/Dashboard/DashboardBanner";
import GoogleCalendarReminder from "../components/Dashboard/GoogleCalendarReminder";
import KPICards from "../components/Dashboard/KPICards";
import CGPATrend from "../components/Dashboard/CGPATrend";
import AttendanceOverview from "../components/Dashboard/AttendanceOverview";
import UpcomingMeetings from "../components/Dashboard/UpcomingMeetings";
import QuickLinks from "../components/Dashboard/QuickLinks";

import dashboardApi from "../api/dashboard.api";
import AnnouncementCards from "../components/Announcements/AnnouncementCards";

const Dashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await dashboardApi.getOverview();

      if (!response || typeof response !== "object") {
        throw new Error("The server returned an invalid dashboard response.");
      }

      setDashboardData(response);
    } catch (err) {
      console.error("Failed to load student dashboard:", err);
      setError(err.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const studentName =
    dashboardData?.student?.fullName ?? dashboardData?.student?.name ?? "";

  return (
    <div
      className="
      min-h-screen
      w-full
      overflow-x-hidden
      bg-slate-100
    ">
      <Sidebar />

      <div
        className="
        flex
        min-h-screen
        min-w-0
        w-full
        flex-col

        ml-0

        lg:ml-[290px]
        lg:w-[calc(100%-290px)]
      ">
        <Header />

        <main
          className="
          flex
          flex-col
          flex-1
          min-w-0
          w-full

          gap-4
          px-3
          py-4

          sm:px-5
          lg:px-6
          2xl:px-8
        ">
          {/* Dashboard loading/error feedback */}
          {error && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
              <p>{error}</p>

              <button
                type="button"
                onClick={fetchDashboard}
                disabled={loading}
                className="w-fit rounded-lg bg-red-100 px-4 py-2 font-semibold hover:bg-red-200 disabled:opacity-50">
                {loading ? "Retrying..." : "Retry"}
              </button>
            </div>
          )}

          {/* Welcome Banner */}
          <div className="w-full min-w-0">
            <DashboardBanner studentName={studentName} />
          </div>

          <GoogleCalendarReminder />

          {/* Row 1: 2x3 KPI Cards (Left, 8 cols) + Announcements (Right, 4 cols) */}
          <div className="grid w-full min-w-0 grid-cols-1 gap-4 lg:grid-cols-12 lg:items-stretch">
            <div className="min-w-0 lg:col-span-8">
              <KPICards dashboardData={dashboardData} loading={loading} />
            </div>

            <div className="min-w-0 lg:col-span-4">
              <AnnouncementCards compact />
            </div>
          </div>

          {/* Row 2: Attendance Overview + Upcoming Meetings (Equal 50% / 50% width) */}
          <div className="grid w-full min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
            <div className="min-w-0 [&>*]:h-full">
              <AttendanceOverview
                attendanceData={dashboardData?.attendance}
                loading={loading}
              />
            </div>

            <div className="min-w-0 [&>*]:h-full">
              <UpcomingMeetings />
            </div>
          </div>

          {/* Row 3: SGPA Trend + Quick Links (Equal 50% / 50% width) */}
          <div className="grid w-full min-w-0 grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
            <div className="min-w-0 [&>*]:h-full">
              <CGPATrend dashboardData={dashboardData} loading={loading} />
            </div>

            <div className="min-w-0 [&>*]:h-full">
              <QuickLinks />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
