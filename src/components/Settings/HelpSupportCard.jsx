import React, { useState } from "react";
import { BadgeHelp, MessageCircle, Bug, ChevronRight } from "lucide-react";

const items = [
  {
    id: "faqs",
    title: "FAQs",
    subtitle: "Browse common questions.",
    icon: BadgeHelp,
    iconColor: "text-amber-500",
    detail:
      "Most profile, attendance, and academic records can be updated directly from their respective sidebar sections.",
  },
  {
    id: "contact",
    title: "Contact Support",
    subtitle: "Chat or email us.",
    icon: MessageCircle,
    iconColor: "text-emerald-500",
    detail:
      "Reach out to your assigned faculty mentor via Mentor & Meetings or contact the department portal coordinator.",
  },
  {
    id: "report",
    title: "Report Issue",
    subtitle: "Report a bug or problem.",
    icon: Bug,
    iconColor: "text-orange-500",
    detail:
      "Please share the page URL, a screenshot, and the steps to reproduce the issue with the portal support team.",
  },
];

const HelpSupportCard = () => {
  const [openId, setOpenId] = useState(null);

  return (
    <div className="h-full rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      {/* Header */}
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100">
          <BadgeHelp size={18} className="text-amber-500" strokeWidth={2.3} />
        </div>

        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-slate-800">
            Help &amp; Support
          </h3>
          <p className="text-[10px] text-slate-500">
            Need help? We&apos;re here for you.
          </p>
        </div>
      </div>

      {items.map((item, idx) => {
        const Icon = item.icon;
        const isOpen = openId === item.id;
        const isLast = idx === items.length - 1;

        return (
          <div
            key={item.id}
            className={isLast ? "" : "border-b border-slate-100"}>
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              className="flex w-full items-center justify-between rounded-md px-1 py-2.5 transition hover:bg-slate-50">
              <div className="flex items-center gap-2.5">
                <Icon size={15} className={item.iconColor} strokeWidth={2.3} />
                <div className="text-left">
                  <h4 className="text-xs font-medium text-slate-800">
                    {item.title}
                  </h4>
                  <p className="text-[10px] text-slate-500">{item.subtitle}</p>
                </div>
              </div>

              <ChevronRight
                size={15}
                className={`text-slate-400 transition-transform ${
                  isOpen ? "rotate-90" : ""
                }`}
              />
            </button>

            {isOpen && (
              <p className="mb-2.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] leading-4 text-slate-600">
                {item.detail}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default HelpSupportCard;
