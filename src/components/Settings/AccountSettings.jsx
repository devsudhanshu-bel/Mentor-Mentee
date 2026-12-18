import React from "react";

import PersonalInformationCard from "./PersonalInformationCard";
import AccountStatusCard from "./AccountStatusCard";
import AccountActionsCard from "./AccountActionsCard";
import NeedHelpCard from "./NeedHelpCard";

import ProfilePictureCard from "./ProfilePictureCard";
import OtherInformationCard from "./OtherInformationCard";

const AccountSettings = () => {
  return (
    <div className="space-y-3">
      {/* Top Section */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left */}
        <div className="min-w-0 lg:col-span-8">
          <PersonalInformationCard />
        </div>

        {/* Right */}
        <div className="min-w-0 space-y-3 lg:col-span-4">
          <AccountStatusCard />
          <AccountActionsCard />
          <NeedHelpCard />
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Profile Picture */}
        <div className="min-w-0 lg:col-span-4">
          <ProfilePictureCard />
        </div>

        {/* Other Information */}
        <div className="min-w-0 lg:col-span-8">
          <OtherInformationCard />
        </div>
      </div>
    </div>
  );
};

export default AccountSettings;
