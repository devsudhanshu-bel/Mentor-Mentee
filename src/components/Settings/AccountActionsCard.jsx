import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Mail, Phone } from "lucide-react";

const AccountActionsCard = () => {
  const navigate = useNavigate();
  const [notice, setNotice] = useState("");

  const actions = [
    {
      id: "password",
      title: "Change Password",
      icon: Lock,
      onClick: () =>
        setNotice(
          "Contact your department IT administrator or use the portal reset flow to change your password.",
        ),
    },
    {
      id: "email",
      title: "Update Email",
      icon: Mail,
      onClick: () => navigate("/student/profile"),
    },
    {
      id: "phone",
      title: "Update Phone",
      icon: Phone,
      onClick: () => navigate("/student/profile"),
    },
  ];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      {/* Header */}
      <h2 className="mb-3 text-sm font-semibold text-slate-800">
        Account Actions
      </h2>

      {/* Action Buttons */}
      <div className="space-y-2">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white transition-all duration-200 hover:border-blue-300 hover:bg-blue-50">
              <Icon size={14} strokeWidth={2.2} className="text-blue-600" />
              <span className="text-[11px] font-medium text-blue-600">
                {action.title}
              </span>
            </button>
          );
        })}
      </div>

      {notice && (
        <p className="mt-2.5 rounded-lg border border-blue-100 bg-blue-50 p-2 text-[11px] leading-4 text-blue-700">
          {notice}
        </p>
      )}
    </div>
  );
};

export default AccountActionsCard;
