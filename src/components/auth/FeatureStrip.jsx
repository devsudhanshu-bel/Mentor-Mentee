import React from "react";
import {
  Users,
  CalendarDays,
  FileText,
  ChartNoAxesColumnIncreasing,
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Strong Mentorship",
    description: "Build lasting mentor-mentee relationships",
  },
  {
    icon: CalendarDays,
    title: "Track Progress",
    description: "Monitor meetings, tasks and goals",
  },
  {
    icon: FileText,
    title: "Share & Collaborate",
    description: "Exchange ideas and resources",
  },
  {
    icon: ChartNoAxesColumnIncreasing,
    title: "Achieve Goals",
    description: "Stay motivated and achieve together",
  },
];

const FeatureStrip = ({ tablet = false }) => {
  return (
    <div className={`w-full ${tablet ? "px-3 pb-3" : "px-5 pb-6 xl:px-8"}`}>
      <div className="overflow-hidden rounded-[22px] border border-white/80 bg-white/95 shadow-xl">
        <div className={tablet ? "grid grid-cols-2" : "grid grid-cols-2 sm:grid-cols-4"}>
          {features.map((feature, index) => {
            const Icon = feature.icon;

            if (tablet) {
              return (
                <div
                  key={feature.title}
                  className={`flex min-w-0 items-center gap-3 px-3 py-3 min-[800px]:gap-4 min-[800px]:px-5 min-[800px]:py-4 ${
                    index % 2 === 0 ? "border-r border-slate-200" : ""
                  } ${index < 2 ? "border-b border-slate-200" : ""}`}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 min-[800px]:h-14 min-[800px]:w-14">
                    <Icon size={25} className="text-blue-600" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold leading-5 text-slate-900 min-[800px]:text-sm">
                      {feature.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-4 text-slate-600 min-[800px]:text-xs min-[800px]:leading-5">
                      {feature.description}
                    </p>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={feature.title}
                className={`flex flex-col items-center px-3 py-4 text-center sm:px-5 sm:py-6 ${
                  index % 2 === 0 ? "border-r border-slate-200 sm:border-r-0" : ""
                } ${index < 2 ? "border-b border-slate-200 sm:border-b-0" : ""} ${
                  index !== features.length - 1 ? "sm:border-r sm:border-slate-200" : ""
                }`}
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 sm:mb-4 sm:h-12 sm:w-12">
                  <Icon size={22} className="text-blue-600 sm:h-6 sm:w-6" strokeWidth={2} />
                </div>
                <h3 className="text-sm font-bold leading-5 text-slate-800 sm:text-[15px] sm:leading-6">
                  {feature.title}
                </h3>
                <p className="mt-1 text-xs leading-5 text-slate-500 sm:mt-2 sm:text-[13px] sm:leading-6">
                  {feature.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default FeatureStrip;