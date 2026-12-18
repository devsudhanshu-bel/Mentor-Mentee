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
    <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-sm sm:p-4 lg:min-h-[754px]">
      <div className="flex gap-1 overflow-x-auto lg:flex-col lg:space-y-1 lg:overflow-visible">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 lg:w-full lg:gap-3 lg:py-3 ${
                isActive
                  ? "bg-blue-50 text-blue-600"
                  : "text-slate-700 hover:bg-slate-100"
              }`}>
              <Icon size={16} className="shrink-0" />
              <span className="whitespace-nowrap">{item.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SettingsSidebar;
