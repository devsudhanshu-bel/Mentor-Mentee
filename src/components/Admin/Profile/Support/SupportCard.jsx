import React from "react";
import { Headset, UserCircle2, Mail, Phone, Clock3, Building2 } from "lucide-react";

// Support contact details come from build-time config (VITE_SUPPORT_*).
// Previously this card showed made-up placeholder contacts. Fields that are
// not configured are simply not shown.
const SUPPORT_FIELDS = [
  { key: "VITE_SUPPORT_NAME", label: "System Administrator", icon: UserCircle2 },
  { key: "VITE_SUPPORT_EMAIL", label: "Email", icon: Mail, href: (v) => `mailto:${v}` },
  { key: "VITE_SUPPORT_PHONE", label: "Phone", icon: Phone, href: (v) => `tel:${v.replace(/\s+/g, "")}` },
  { key: "VITE_SUPPORT_OFFICE", label: "Office", icon: Building2 },
  { key: "VITE_SUPPORT_HOURS", label: "Support Hours", icon: Clock3 },
];

const SupportCard = () => {
  const fields = SUPPORT_FIELDS.map((field) => ({
    ...field,
    value: String(import.meta.env[field.key] || "").trim(),
  })).filter((field) => field.value);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <Headset size={18} className="text-blue-600" />
        <h2 className="text-[18px] font-semibold text-slate-900">Need Help?</h2>
      </div>

      <p className="text-[13px] leading-5 text-slate-500">
        Contact the system administrator if you face any issues with your
        account or the mentoring portal.
      </p>

      {fields.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
          {fields.map(({ key, label, icon: Icon, href, value }) => (
            <div key={key} className="min-w-0">
              <p className="mb-1 text-[12px] font-medium text-slate-500">{label}</p>
              <div className="flex min-w-0 items-center gap-2">
                <Icon size={16} className="shrink-0 text-slate-500" />
                {href ? (
                  <a href={href(value)} className="truncate text-[13px] text-blue-700 hover:underline">
                    {value}
                  </a>
                ) : (
                  <span className="truncate text-[13px] text-slate-700">{value}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SupportCard;
