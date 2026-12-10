import React from "react";

const KPICard = ({
  icon: Icon,
  iconBg,
  iconColor,
  title,
  value,
}) => {
  const valueClass =
    value.length > 5
      ? "text-[15px]"
      : value.length > 3
      ? "text-[16px]"
      : "text-[18px]";

  return (
    <div
      className="
        bg-white
        border border-slate-200
        rounded-[18px]
        min-h-[96px] sm:h-[92px]
        px-3.5 sm:px-4
        py-3
        shadow-sm
        hover:shadow-md
        transition-all
        duration-300
        flex
        flex-col
        justify-between
        gap-2 sm:gap-0
      "
    >
      {/* Mobile: icon + stacked label/value; Desktop: label top, icon+value bottom */}
      <div className="flex items-center gap-2.5 sm:block">
        <div
          className="w-9 h-9 rounded-full flex sm:hidden shrink-0 items-center justify-center"
          style={{
            backgroundColor: iconBg,
          }}
        >
          <Icon
            size={17}
            strokeWidth={2}
            style={{
              color: iconColor,
            }}
          />
        </div>

        <div className="min-w-0 flex-1">
          <h4 className="text-[11px] font-medium text-slate-600 leading-tight">
            {title}
          </h4>
          <span
            className={`mt-1 block sm:hidden ${valueClass} font-bold text-slate-900 leading-tight whitespace-nowrap`}
          >
            {value}
          </span>
        </div>
      </div>

      {/* Desktop Bottom */}
      <div className="hidden sm:flex items-center justify-between gap-2">
        <div
          className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center"
          style={{
            backgroundColor: iconBg,
          }}
        >
          <Icon
            size={18}
            strokeWidth={2}
            style={{
              color: iconColor,
            }}
          />
        </div>

        <span
          className={`${valueClass} font-bold text-slate-900 leading-none whitespace-nowrap`}
        >
          {value}
        </span>
      </div>
    </div>
  );
};

export default KPICard;
