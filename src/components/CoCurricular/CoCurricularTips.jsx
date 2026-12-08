import React from "react";
import { Lightbulb, Check } from "lucide-react";

const tips = [
  "Include certificates or proof of participation.",
  "Provide a brief description of your role.",
  "Add date, event name, and organizer details.",
  "Approved activities will be visible to your mentor.",
];

const CoCurricularTips = () => {
  return (
    <div className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">

      {/* Header */}
      <div className="mb-4 flex items-center gap-2">

        <Lightbulb
          size={16}
          className="shrink-0 text-slate-600"
        />

        <h2 className="text-sm font-semibold text-slate-800 sm:text-base">
          Tips
        </h2>

      </div>

      {/* Tips */}
      <div className="space-y-3">

        {tips.map((tip, index) => (
          <div
            key={index}
            className="flex items-start gap-2"
          >
            <Check
              size={14}
              className="text-emerald-500 mt-0.5 flex-shrink-0"
            />

            <p className="text-xs text-slate-600 leading-5">
              {tip}
            </p>

          </div>
        ))}

      </div>

    </div>
  );
};

export default CoCurricularTips;