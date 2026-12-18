import React, { useEffect, useState } from "react";
import { X, GraduationCap, CheckCircle2, Lock } from "lucide-react";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];

const AcademicSetupModal = ({
  isOpen,
  currentSemester,
  onClose,
  onContinue,
}) => {
  const [selectedSemester, setSelectedSemester] = useState(null);

  const previousSemesters = Array.from(
    { length: Math.max(currentSemester - 1, 0) },
    (_, index) => index + 1,
  );

  useEffect(() => {
    if (previousSemesters.length > 0) {
      setSelectedSemester(previousSemesters[0]);
    }
  }, [currentSemester, isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleContinue = () => {
    if (!selectedSemester) {
      return;
    }

    onContinue(selectedSemester);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 px-3 py-3 backdrop-blur-sm sm:px-5 sm:py-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="academic-setup-title"
        aria-describedby="academic-setup-description"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose?.();
        }}
        className="my-auto flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 sm:h-12 sm:w-12">
              <GraduationCap size={23} className="text-[#0B63F6]" />
            </div>

            <div>
              <h2
                id="academic-setup-title"
                className="text-base font-bold leading-snug text-[#082B73] sm:text-lg"
              >
                Set Up Your Academic Records
              </h2>

              <p
                id="academic-setup-description"
                className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm"
              >
                Enter your previous semester results to build your academic
                profile.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close academic setup"
            autoFocus
            className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        {/* Current semester information */}
        <div className="mx-4 mt-3 shrink-0 rounded-xl border border-blue-100 bg-blue-50/80 px-3.5 py-2.5 sm:mx-6 sm:mt-5 sm:rounded-2xl sm:px-5 sm:py-4">
          <p className="text-[11px] font-medium text-blue-600">
            Current Semester
          </p>

          <p className="mt-1 text-sm font-semibold text-[#082B73]">
            Semester {ROMAN[currentSemester - 1]}
          </p>

          <p className="mt-1 text-[11px] text-slate-500">
            Only semesters completed before your current semester can be
            entered.
          </p>
        </div>

        {/* Semester selection */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6 sm:py-6">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">
            Select a semester to enter
          </h3>

          <div className="mb-1 grid grid-cols-2 gap-2 sm:gap-3">
            {previousSemesters.map((semesterNumber) => {
              const selected = selectedSemester === semesterNumber;

              return (
                <button
                  key={semesterNumber}
                  onClick={() => setSelectedSemester(semesterNumber)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition sm:px-4 sm:py-4 ${
                    selected
                      ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
                      : "border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-semibold ${
                        selected ? "text-[#0B63F6]" : "text-slate-700"
                      }`}
                    >
                      Semester {ROMAN[semesterNumber - 1]}
                    </span>

                    {selected && (
                      <CheckCircle2 size={17} className="shrink-0 text-[#0B63F6]" />
                    )}
                  </div>

                  <p className="mt-1 text-[10px] text-slate-500">
                    Previous semester
                  </p>
                </button>
              );
            })}

            {/* Current semester */}
            {currentSemester <= 8 && (
              <div className="cursor-not-allowed rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 opacity-70 sm:px-4 sm:py-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-500">
                    Semester {ROMAN[currentSemester - 1]}
                  </span>

                  <Lock size={16} className="shrink-0 text-slate-400" />
                </div>

                <p className="mt-1 text-[10px] text-slate-400">
                  Current semester
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-4">
          <p className="text-center text-[10px] leading-relaxed text-slate-400 sm:max-w-[55%] sm:text-left sm:text-xs">
            You can add your previous semester records one by one.
          </p>

          <button
            onClick={handleContinue}
            disabled={!selectedSemester}
            className="w-full rounded-xl bg-[#0B63F6] px-6 py-3 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:py-2.5"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
};

export default AcademicSetupModal;
