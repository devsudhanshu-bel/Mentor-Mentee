import React from "react";

import MentorSidebar from "../../components/layouts/MentorSidebar";
import MentorHeader from "../../components/layouts/MentorHeader";

import WelcomeBanner from "../../components/Mentors/Dashboard/WelcomeBanner";
import KPICards from "../../components/Mentors/Dashboard/KPICards";
import TodaysSchedule from "../../components/Mentors/Dashboard/TodaysSchedule";
import UpcomingDeadlines from "../../components/Mentors/Dashboard/UpcomingDeadlines";
import QuickActions from "../../components/Mentors/Dashboard/QuickActions";
import MentoringAttendancePanel from "../../components/Mentors/Dashboard/MentoringAttendancePanel";
import MentorAnnouncementsCard from "../../components/Mentors/Dashboard/MentorAnnouncementsCard";

const Dashboard = () => {
  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-slate-100">
      {/* Sidebar */}
      <MentorSidebar />

      {/* Main Content */}
      <div className="ml-0 min-h-screen w-full min-w-0 lg:ml-[290px] lg:w-[calc(100%-290px)] lg:max-w-[calc(100%-290px)]">
        {/* Header */}
        <MentorHeader />

        {/* Dashboard Content */}
        <main className="box-border w-full min-w-0 max-w-full space-y-3 overflow-x-clip p-3 sm:space-y-4 sm:p-4 md:p-5 lg:space-y-5 lg:p-6">
          {/* Welcome Banner */}
          <WelcomeBanner />

          {/* KPI Cards */}
          <KPICards />

          {/* Today's Schedule & Upcoming Deadlines */}
          <div className="grid w-full min-w-0 max-w-full grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="w-full min-w-0 max-w-full">
              <TodaysSchedule />
            </div>

            <div className="w-full min-w-0 max-w-full">
              <UpcomingDeadlines />
            </div>
          </div>

          {/* Announcements and attendance share equal desktop columns. */}
          <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 xl:grid-cols-2">
            <MentorAnnouncementsCard />
            <MentoringAttendancePanel />
          </div>

          {/* Quick Actions */}
          <QuickActions />
        </main>
      </div>
    </div>
  );
};

export default Dashboard;