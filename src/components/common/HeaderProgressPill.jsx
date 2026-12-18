import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  LoaderCircle,
} from "lucide-react";

import {
  fetchStudentProgress,
  getProgressTone,
} from "../../utils/studentProgress";

const RING_RADIUS = 8;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const HeaderProgressPill = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const containerRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(null);

  const loadProgress = useCallback(async () => {
    try {
      const data = await fetchStudentProgress();
      setProgress(data);
    } catch (error) {
      console.warn("Unable to compute student progress:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress, location.pathname]);

  useEffect(() => {
    const refresh = () => loadProgress();
    window.addEventListener("student-profile-updated", refresh);
    window.addEventListener("student-progress-updated", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      window.removeEventListener("student-profile-updated", refresh);
      window.removeEventListener("student-progress-updated", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [loadProgress]);

  useEffect(() => {
    const handleOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const totalPct = progress?.totalPercentage ?? 0;
  const strokeOffset =
    RING_CIRCUMFERENCE - (totalPct / 100) * RING_CIRCUMFERENCE;
  const isComplete = progress?.isComplete ?? false;
  const tone = getProgressTone(totalPct);

  const goTo = (path) => {
    setOpen(false);
    navigate(path);
  };

  const pillarRows = progress
    ? [
        {
          key: "profile",
          label: "Profile Details",
          path: "/student/profile",
          data: progress.pillars.profile,
        },
        {
          key: "academics",
          label: "Academic Information",
          path: "/student/academics",
          data: progress.pillars.academics,
        },
        {
          key: "attendance",
          label: "Attendance Records",
          path: "/student/attendance",
          data: progress.pillars.attendance,
        },
      ]
    : [];

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Required setup progress ${totalPct}%`}
        aria-expanded={open}
        className={`flex h-9 items-center gap-1.5 rounded-xl border px-2 transition sm:h-10 sm:px-2.5 ${
          loading && !progress
            ? "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
            : tone.pill
        }`}>
        <svg
          width="20"
          height="20"
          viewBox="0 0 22 22"
          className="-rotate-90 shrink-0"
          aria-hidden="true">
          <circle
            cx="11"
            cy="11"
            r={RING_RADIUS}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="3"
          />
          <circle
            cx="11"
            cy="11"
            r={RING_RADIUS}
            fill="none"
            stroke={tone.stroke}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={loading ? RING_CIRCUMFERENCE : strokeOffset}
            className="transition-all duration-500"
          />
        </svg>

        <span className="flex items-center gap-1 text-xs font-semibold tabular-nums sm:text-sm">
          {loading && !progress ? (
            <LoaderCircle size={12} className="animate-spin text-slate-400" />
          ) : (
            `${totalPct}%`
          )}
        </span>

        <ChevronDown
          size={14}
          className={`text-slate-500 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="fixed left-3 right-3 top-[68px] z-50 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 sm:max-w-[calc(100vw-1.5rem)]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-slate-800">
              Required Setup: {totalPct}%
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone.badge}`}>
              {tone.label}
            </span>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
              style={{ width: `${totalPct}%` }}
            />
          </div>

          {loading && !progress ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
              <LoaderCircle size={15} className="animate-spin text-blue-600" />
              Calculating setup progress...
            </div>
          ) : (
            <>
              <div className="mt-3.5 space-y-2">
                {pillarRows.map(({ key, label, path, data }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => goTo(path)}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50">
                    <div className="flex min-w-0 items-center gap-2">
                      {data.complete ? (
                        <CheckCircle2
                          size={16}
                          className="shrink-0 text-green-600"
                        />
                      ) : (
                        <AlertTriangle
                          size={16}
                          className="shrink-0 text-amber-500"
                        />
                      )}

                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-slate-700">
                          {label}
                        </p>
                        {key === "attendance" && data.lowestSubject && (
                          <p className="mt-0.5 truncate text-[10px] font-medium text-amber-600">
                            ⚠ Lowest: {data.lowestSubject.name} (
                            {data.lowestSubject.percentage}%)
                          </p>
                        )}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        data.complete
                          ? "bg-green-50 text-green-700"
                          : "bg-slate-100 text-slate-600"
                      }`}>
                      {data.percent}%
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-3.5 flex flex-col gap-2 border-t border-slate-100 pt-3">
                {!isComplete && progress?.nextAction && (
                  <button
                    type="button"
                    onClick={() => goTo(progress.nextAction.path)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700">
                    {progress.nextAction.label}
                    <ArrowRight size={14} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => goTo("/student/progress")}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">
                  View Full Progress Hub
                  <ArrowRight size={14} />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default HeaderProgressPill;
