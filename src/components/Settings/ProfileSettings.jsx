import React from "react";

import ProfileSettingsCard from "./ProfileSettingsCard";
import PasswordSecurityCard from "./PasswordSecurityCard";
import AccountSettingsCard from "./AccountSettingsCard";
import NotificationCard from "./NotificationCard";
import PrivacySettingsCard from "./PrivacySettingsCard";
import HelpSupportCard from "./HelpSupportCard";

const ProfileSettings = () => {
  return (
    <div className="space-y-3">
      {/* Top Row */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <ProfileSettingsCard />
        </div>

        <div className="min-w-0 lg:col-span-4">
          <PasswordSecurityCard />
        </div>
      </div>

      {/* Middle Row */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <AccountSettingsCard />
        </div>

        <div className="min-w-0 lg:col-span-4">
          <NotificationCard />
        </div>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <PrivacySettingsCard />
        </div>

        <div className="min-w-0 lg:col-span-4">
          <HelpSupportCard />
        </div>
      </div>
    </div>
  );
};

export default ProfileSettings;
