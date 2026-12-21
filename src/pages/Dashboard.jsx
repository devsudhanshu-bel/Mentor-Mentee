import React, { useCallback, useEffect, useState } from "react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";

import AttendanceSummary from "../components/Dashboard/AttendanceSummary";
import SemesterStrip from "../components/Dashboard/SemesterStrip";
import Shortcuts from "../components/Dashboard/Shortcuts";
import UpcomingMeetings from "../components/Dashboard/UpcomingMeetings";

import dashboardApi from "../api/dashboard.api";
import AnnouncementCards from "../components/Announcements/AnnouncementCards";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
};

const formatMeeting = (value) => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return "";
  const day = date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const time = date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  return `${day} at ${time}`;
};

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

  const firstName = studentName.trim().split(/\s+/)[0];
  const nextMeeting = formatMeeting(dashboardData?.kpis?.nextMeeting?.startAt);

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

          <div className="pb-2 pt-1 sm:pt-3">
            <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-fg sm:text-4xl">
              {getGreeting()}
              {firstName && `, ${firstName}`}
            </h1>
            <p className="mt-2 text-sm text-fg-muted sm:text-base">
              {loading
                ? "Loading your semester..."
                : nextMeeting
                  ? `You meet your mentor on ${nextMeeting}.`
                  : "No mentor meeting is scheduled."}
            </p>
          </div>

          <SemesterStrip dashboardData={dashboardData} loading={loading} />

          <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 [&>*]:min-w-0">
            <AttendanceSummary attendanceData={dashboardData?.attendance} loading={loading} />
            <UpcomingMeetings />
            <div className="md:col-span-2 xl:col-span-1">
              <AnnouncementCards compact />
            </div>
          </div>

          <Shortcuts kpis={dashboardData?.kpis} />
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
