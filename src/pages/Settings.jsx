import React, { useState } from "react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";

import FontSizeSettings from "../components/common/FontSizeSettings";
import SettingsBanner from "../components/Settings/SettingsBanner";
import SettingsSidebar from "../components/Settings/SettingsSidebar";

import ProfileSettings from "../components/Settings/ProfileSettings";
import AccountSettings from "../components/Settings/AccountSettings";

const Settings = () => {
  const [activeTab, setActiveTab] = useState("profile");

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-100">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
      <div className="ml-0 flex min-h-screen min-w-0 flex-col lg:ml-[290px]">
        {/* Header */}
        <Header />

        {/* Page Content */}
        <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-6">
          {/* Banner */}
          <div className="mb-3">
            <SettingsBanner />
            <div className="mt-3"><FontSizeSettings /></div>
          </div>

          {/* Settings Content */}
          <div className="grid grid-cols-1 items-start gap-3 xl:grid-cols-12">
            {/* Left Sidebar */}
            <div className="min-w-0 xl:col-span-3">
              <SettingsSidebar
                activeTab={activeTab}
                setActiveTab={setActiveTab}
              />
            </div>

            {/* Right Content */}
            <div className="min-w-0 xl:col-span-9">
              {activeTab === "profile" && <ProfileSettings />}
              {activeTab === "account" && <AccountSettings />}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Settings;
