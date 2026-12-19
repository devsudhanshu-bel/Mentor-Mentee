import React from "react";

const KPICard = ({ icon: Icon, iconBg, iconColor, title, value }) => {
  const valueClass =
    value.length > 8
      ? "text-[15px] sm:text-[16px]"
      : "text-[16px] sm:text-[18px]";

  return (
    <div
      className="
        bg-white
        border border-slate-200
        rounded-[18px]
        h-[84px]
        px-4
        py-3
        shadow-sm
        hover:shadow-md
        transition-all
        duration-300
        flex
        items-center
        justify-between
        gap-3
      ">
      <div className="flex min-w-0 items-center gap-3">
        <div
          className="h-10 w-10 shrink-0 rounded-full flex items-center justify-center"
          style={{
            backgroundColor: iconBg,
          }}>
          <Icon
            size={18}
            strokeWidth={2}
            style={{
              color: iconColor,
            }}
          />
        </div>

        <h2 className="break-words text-[13px] font-medium text-slate-600 leading-tight">
          {title}
        </h2>
      </div>

      <span
        className={`${valueClass} shrink-0 font-bold text-slate-900 leading-none whitespace-nowrap`}>
        {value}
      </span>
    </div>
  );
};

export default KPICard;
