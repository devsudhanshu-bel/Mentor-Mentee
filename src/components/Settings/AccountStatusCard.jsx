import React from "react";
import { ShieldCheck } from "lucide-react";
import authStorage from "../../utils/storage";

const AccountStatusCard = () => {
  let lastLoginLabel = "Active session";
  try {
    const rawUser = authStorage.getItem("user");
    const user = rawUser ? JSON.parse(rawUser) : null;
    if (user?.lastLoginAt || user?.lastLogin) {
      lastLoginLabel = new Date(
        user.lastLoginAt || user.lastLogin,
      ).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  } catch {
    // keep default
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Header */}
      <h2 className="text-center text-sm font-semibold text-slate-800">
        Account Status
      </h2>

      {/* Status Icon */}
      <div className="my-3 flex justify-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
          <ShieldCheck
            size={28}
            strokeWidth={2.3}
            className="text-emerald-600"
          />
        </div>
      </div>

      {/* Status */}
      <h3 className="text-center text-xs font-semibold text-emerald-600">
        Your account is active
      </h3>

      <p className="mt-1 text-center text-[11px] text-slate-500">Last login</p>

      <p className="text-center text-[11px] font-medium text-slate-700">
        {lastLoginLabel}
      </p>
    </div>
  );
};

export default AccountStatusCard;
