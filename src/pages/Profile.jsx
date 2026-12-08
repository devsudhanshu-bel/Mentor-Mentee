
import React, { useEffect, useState } from "react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";

import ProfileHeader from "../components/Profile/ProfileHeader";
import ProfileTabs from "../components/Profile/ProfileTabs";

import PersonalInformationCard from "../components/Profile/PersonalInformationCard";
import ParentGuardianCard from "../components/Profile/ParentGuardianCard";
import ContactDetailsCard from "../components/Profile/ContactDetailsCard";
import AcademicInformationCard from "../components/Profile/AcademicInformationCard";

const Profile = () => {
  const [activeTab, setActiveTab] = useState("personal");
  const [profileImageVersion, setProfileImageVersion] = useState(0);

  useEffect(() => {
    const handleProfileUpdate = () => {
      setProfileImageVersion((version) => version + 1);
    };

    window.addEventListener(
      "student-profile-updated",
      handleProfileUpdate
    );

    return () => {
      window.removeEventListener(
        "student-profile-updated",
        handleProfileUpdate
      );
    };
  }, []);

  const renderContent = () => {
    switch (activeTab) {
      case "personal":
        return <PersonalInformationCard />;

      case "parent":
        return <ParentGuardianCard />;

      case "contact":
        return <ContactDetailsCard />;

      case "academic":
        return <AcademicInformationCard />;

      default:
        return <PersonalInformationCard />;
    }
  };

  return (
    <div
      className="
        min-h-screen
        w-full
        overflow-x-hidden
        bg-slate-100
      "
      data-profile-image-version={profileImageVersion}
    >
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content */}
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
        {/* Header */}
        <Header />

        {/* Profile Content */}
        <main className="
            w-full
            min-w-0
            flex-1
            px-3
            py-4
            space-y-5
            sm:px-5
            sm:py-5
            sm:space-y-6
            lg:px-6
            lg:py-6
            2xl:px-8
          ">
          {/* Profile Header */}
          <ProfileHeader />

          {/* Profile Navigation Tabs */}
          <ProfileTabs
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />

          {/* Selected Profile Section */}
          {renderContent()}
        </main>
      </div>
    </div>
  );
};

export default Profile;
