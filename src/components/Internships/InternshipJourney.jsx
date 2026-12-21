
import React from "react";
import { Check, Circle, Clock3 } from "lucide-react";

const InternshipJourney = ({ internship }) => {
  const status = internship?.status;
  const initial = internship?.verificationStatus;
  const completion = internship?.completionVerificationStatus;

  const steps = [
    {
      label: "Details Submitted",
      description: "Internship created",
      complete: Boolean(internship?.id),
      rejected: false,
    },
    {
      label: "Mentor Verification",
      description:
        initial === "REJECTED"
          ? "Changes required"
          : initial === "APPROVED"
            ? "Approved"
            : "Awaiting review",
      complete: initial === "APPROVED",
      rejected: initial === "REJECTED",
      pending: initial === "PENDING",
    },
    {
      label: "Ongoing",
      description:
        status === "ONGOING" ? "Current stage" : "Internship in progress",
      complete:
        status === "ONGOING" ||
        status === "PENDING_COMPLETION_VERIFICATION" ||
        status === "COMPLETED",
      rejected: false,
    },
    {
      label: "Completion Review",
      description:
        completion === "REJECTED"
          ? "Changes required"
          : completion === "APPROVED"
            ? "Approved"
            : completion === "PENDING"
              ? "Awaiting review"
              : "Not submitted",
      complete: completion === "APPROVED",
      rejected: completion === "REJECTED",
      pending: completion === "PENDING",
    },
    {
      label: "Completed",
      description:
        status === "COMPLETED" &&
        initial === "APPROVED" &&
        completion === "APPROVED"
          ? "Verified"
          : "Not completed",
      complete:
        status === "COMPLETED" &&
        initial === "APPROVED" &&
        completion === "APPROVED",
      rejected: false,
    },
  ];

  return (
    <section className="w-full min-w-0 rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:p-4">
      <h3 className="font-semibold text-slate-900">Internship Journey</h3>
      <p className="mt-1 text-xs text-slate-500">
        Track your progress from submission to completion.
      </p>

      <div className="mt-4 min-w-0">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;

          return (
            <div
              key={step.label}
              className="relative flex items-start gap-3 pb-4 last:pb-0"
            >
              {index < steps.length - 1 && (
                <div
                  className={`absolute left-[15px] top-8 h-[calc(100%-32px)] w-0.5 ${
                    step.complete ? "bg-green-500" : "bg-slate-200"
                  }`}
                />
              )}

              <div
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${
                  step.rejected
                    ? "border-red-500 bg-red-50 text-red-600"
                    : step.complete
                      ? "border-green-500 bg-green-500 text-white"
                      : step.pending
                        ? "border-amber-400 bg-amber-50 text-amber-600"
                        : "border-slate-300 bg-white text-slate-400"
                }`}
              >
                {step.rejected ? (
                  <span className="text-sm font-bold">!</span>
                ) : step.complete ? (
                  <Check size={16} />
                ) : step.pending ? (
                  <Clock3 size={15} />
                ) : (
                  <Circle size={13} />
                )}
              </div>

              <div className="min-w-0">
              <p
                className={`text-sm font-semibold ${
                  step.rejected
                    ? "text-red-700"
                    : step.complete
                      ? "text-green-700"
                      : step.pending
                        ? "text-amber-700"
                        : "text-slate-600"
                }`}
              >
                {step.label}
              </p>

              <p className="mt-1 text-[11px] leading-4 text-slate-400">
                {step.description}
              </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default InternshipJourney;
