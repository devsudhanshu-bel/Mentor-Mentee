import React from "react";
import banner from "../../assets/Settings.webp";
export default function SettingsBanner() {
  return <div className="relative flex min-h-32 items-center overflow-hidden rounded-xl border border-slate-200 bg-blue-50 shadow-sm">
    <img src={banner} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-20" />
    <div className="relative w-full bg-gradient-to-r from-white via-white/90 to-white/30 px-5 py-6 sm:px-8">
      <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
      <p className="mt-1 text-sm text-slate-600">Manage your profile and account preferences.</p>
    </div>
  </div>;
}
