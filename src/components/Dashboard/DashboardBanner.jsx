import React from "react";
import banner from "../../assets/banner.webp";

const DashboardBanner = ({ studentName }) => {
  const hour = new Date().getHours();

  const greeting =
    hour < 12
      ? "Good Morning"
      : hour < 17
        ? "Good Afternoon"
        : "Good Evening";

  const displayName =
    typeof studentName === "string" && studentName.trim()
      ? studentName.trim()
      : "Student";

  return (
    <div
      className="
        relative w-full min-h-[140px] sm:h-[165px] rounded-3xl overflow-hidden
        shadow-sm border border-slate-200
        bg-gradient-to-br from-blue-50 via-indigo-50/60 to-white
      "
    >
      <img
        src={banner}
        alt=""
        aria-hidden="true"
        className="hidden sm:block absolute inset-0 w-full h-full object-cover"
      />

      <div className="hidden sm:block absolute inset-0 bg-gradient-to-r from-white/95 via-white/50 to-transparent" />

      <div className="relative z-10 h-full flex flex-col justify-center px-5 py-5 sm:py-0 sm:px-9">
        <p className="text-[16px] text-slate-700 mb-1">
          {greeting},
        </p>

        <h1 className="text-2xl sm:text-[30px] font-bold text-slate-900 leading-tight">
          {displayName}! 👋
        </h1>

        <p className="mt-3 text-xs sm:text-[14px] text-slate-600">
          Welcome back! Keep learning, growing, and moving forward.
        </p>
      </div>
    </div>
  );
};

export default DashboardBanner;
