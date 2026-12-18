import React, { useState } from "react";
import { Lock, ShieldCheck } from "lucide-react";
import authStorage from "../../utils/storage";

const PasswordSecurityCard = () => {
  const [message, setMessage] = useState("");

  let lastChanged = "Not recorded";
  try {
    const rawUser = authStorage.getItem("user");
    const user = rawUser ? JSON.parse(rawUser) : null;
    if (user?.passwordChangedAt) {
      lastChanged = new Date(user.passwordChangedAt).toLocaleDateString(
        "en-IN",
        { day: "2-digit", month: "short", year: "numeric" },
      );
    }
  } catch {
    // keep default
  }

  const handleChangePassword = () => {
    setMessage(
      "Password changes are managed through your university login portal or IT administrator.",
    );
  };

  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Header */}
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100">
          <Lock size={16} className="text-emerald-600" />
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800">
            Password &amp; Security
          </h3>
          <p className="text-[10px] text-slate-500">
            Keep your account secure.
          </p>
        </div>
      </div>

      {/* Last Password Change */}
      <div className="mb-4">
        <p className="text-[10px] text-slate-500">Last password change</p>
        <p className="mt-1 text-base font-semibold text-slate-800">
          {lastChanged}
        </p>
      </div>

      {/* Security Status */}
      <div className="mb-4 flex items-center gap-2">
        <ShieldCheck size={14} className="text-emerald-500" />
        <span className="text-xs font-medium text-emerald-600">
          Account Protected
        </span>
      </div>

      {/* Button */}
      <button
        type="button"
        onClick={handleChangePassword}
        className="h-9 w-full rounded-md bg-blue-600 text-xs font-medium text-white transition hover:bg-blue-700">
        Change Password
      </button>

      {message && (
        <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-2.5 text-[11px] leading-4 text-blue-700">
          {message}
        </p>
      )}
    </div>
  );
};

export default PasswordSecurityCard;
