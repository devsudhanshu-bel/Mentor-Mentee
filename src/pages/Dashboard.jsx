import React, { useCallback, useEffect, useState } from "react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";

import DashboardBanner from "../components/Dashboard/DashboardBanner";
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
    dashboardData?.student?.fullName ??
    dashboardData?.student?.name ??
    "";

  return (
    <div className="
      min-h-screen
      w-full
      overflow-x-hidden
      bg-slate-100
    ">
      <Sidebar />

      <div className="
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

        <main className="
          flex
          flex-col
          flex-1
          min-w-0
          w-full

          gap-3
          px-3
          py-3

          sm:gap-4
          sm:px-5
          sm:py-4

          lg:gap-4
          lg:px-5
          lg:py-5

          xl:px-6
          xl:py-5

          2xl:gap-5
          2xl:px-8
          2xl:py-6
        ">
          {/* Dashboard loading/error feedback */}
          {error && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
            >
              <p>{error}</p>

              <button
                type="button"
                onClick={fetchDashboard}
                disabled={loading}
                className="w-fit rounded-lg bg-red-100 px-4 py-2 font-semibold hover:bg-red-200 disabled:opacity-50"
              >
                {loading ? "Retrying..." : "Retry"}
              </button>
            </div>
          )}

          {/* Welcome Banner */}
          <div className="order-1">
            <DashboardBanner studentName={studentName} />
          </div>

          {/* KPI Cards */}
          <div className="order-3 xl:order-2">
            <KPICards
              dashboardData={dashboardData}
              loading={loading}
            />
          </div>

          {/* Row 2 */}
          <div className="order-4 xl:order-3 flex flex-col gap-3 sm:gap-4 w-full min-w-0 xl:grid xl:grid-cols-12 xl:gap-4">
            <div className="col-span-12 xl:col-span-5">
              <CGPATrend
                dashboardData={dashboardData}
                loading={loading}
              />
            </div>

            <div className="col-span-12 xl:col-span-4">
              <AttendanceOverview
                attendanceData={dashboardData?.attendance}
                loading={loading}
              />
            </div>

            <div className="col-span-12 xl:col-span-3">
              <UpcomingMeetings />
            </div>
          </div>

          {/* Row 3 (Announcements appear right under banner on mobile) */}
          <div className="contents xl:order-4 xl:grid xl:grid-cols-12 xl:gap-4">
            <div className="order-2 xl:order-none col-span-12 lg:col-span-6 xl:col-span-4">
              <AnnouncementCards compact />
            </div>

            <div className="order-5 xl:order-none col-span-12 xl:col-span-8">
              <QuickLinks />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Dashboard;