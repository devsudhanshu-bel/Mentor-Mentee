import React from "react";
import { User, Lock } from "lucide-react";

const menuItems = [
  {
    id: "profile",
    title: "Profile Settings",
    icon: User,
  },
  {
    id: "account",
    title: "Account Settings",
    icon: Lock,
  },
];

const SettingsSidebar = ({ activeTab, setActiveTab }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm sm:p-4 xl:min-h-[754px]">
      <div className="grid grid-cols-2 gap-2 xl:flex xl:flex-col xl:space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 xl:w-full xl:gap-3 xl:py-3 ${
                isActive
                  ? "bg-blue-50 text-blue-600"
                  : "text-slate-700 hover:bg-slate-100"
              }`}>
              <Icon size={16} className="shrink-0" />
              <span className="break-words">{item.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SettingsSidebar;
