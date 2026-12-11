import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  GraduationCap,
  LoaderCircle,
  Microscope,
  RefreshCw,
  Star,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";
import { fetchStudentProgress, getProgressTone } from "../utils/studentProgress";

const Progress = () => {
  const navigate = useNavigate();
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchStudentProgress();
      setProgress(data);
    } catch (err) {
      setError(err?.message || "Unable to load setup progress.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const totalPct = progress?.totalPercentage ?? 0;
  const isComplete = progress?.isComplete ?? false;
  const tone = getProgressTone(totalPct);

  const pillars = progress
    ? [
        {
          key: "profile",
          title: "1. Profile Details",
          icon: UserRound,
          path: "/student/profile",
          cta: "Open Profile",
          data: progress.pillars.profile,
          breakdown: [
            {
              label: "Personal Information",
              value: `${progress.pillars.profile.subSections.personal.valid} / ${progress.pillars.profile.subSections.personal.total} fields`,
            },
            {
              label: "Parent / Guardian",
              value: `${progress.pillars.profile.subSections.parent.valid} / ${progress.pillars.profile.subSections.parent.total} required`,
            },
            {
              label: "Contact Details",
              value: `${progress.pillars.profile.subSections.contact.valid} / ${progress.pillars.profile.subSections.contact.total} items`,
            },
          ],
        },
        {
          key: "academics",
          title: "2. Academic Information",
          icon: GraduationCap,
          path: "/student/academics",
          cta: "Open Academics",
          data: progress.pillars.academics,
          breakdown: [
            {
              label: "Past Semesters",
              value:
                progress.pillars.academics.subSections.pastSemesters.total === 0
                  ? "None required"
                  : `${progress.pillars.academics.subSections.pastSemesters.valid} / ${progress.pillars.academics.subSections.pastSemesters.total} sems`,
            },
            {
              label: "Current Courses",
              value: `${progress.pillars.academics.subSections.currentSubjects.valid} enrolled`,
            },
            {
              label: "Internal / CIA Marks",
              value: `${progress.pillars.academics.subSections.internalMarks.valid} / ${progress.pillars.academics.subSections.internalMarks.total} subjects`,
            },
          ],
        },
        {
          key: "attendance",
          title: "3. Attendance Records",
          icon: ClipboardCheck,
          path: "/student/attendance",
          cta: "Open Attendance",
          data: progress.pillars.attendance,
          breakdown: [
            {
              label: "Active Semesters",
              value: `${progress.pillars.attendance.completedSemesters} / ${progress.pillars.attendance.activeSemesters} logged`,
            },
            {
              label: "Current Semester",
              value: `Semester ${progress.currentSemester}`,
            },
          ],
        },
      ]
    : [];

  const optionalModules = [
    {
      title: "Mentor & Meetings",
      path: "/student/mentor-meetings",
      icon: Users,
      badge: progress?.optionalPortfolio?.nextMeeting
        ? "Meeting scheduled"
        : "Optional",
    },
    {
      title: "Projects",
      path: "/student/projects",
      icon: FolderKanban,
      badge: "Portfolio",
    },
    {
      title: "Internships",
      path: "/student/internships",
      icon: Briefcase,
      badge: `${progress?.optionalPortfolio?.internships ?? 0} logged`,
    },
    {
      title: "Research",
      path: "/student/research",
      icon: Microscope,
      badge: "Portfolio",
    },
    {
      title: "Co-Curricular",
      path: "/student/co-curricular",
      icon: Trophy,
      badge: "Portfolio",
    },
    {
      title: "Extra-Curricular",
      path: "/student/extra-curricular",
      icon: Star,
      badge: "Portfolio",
    },
    {
      title: "Awards & Achievements",
      path: "/student/awards",
      icon: Award,
      badge: "Portfolio",
    },
    {
      title: "Certificates",
      path: "/student/certificates",
      icon: BadgeCheck,
      badge: "Portfolio",
    },
    {
      title: "Documents",
      path: "/student/documents",
      icon: FileText,
      badge: `${progress?.optionalPortfolio?.documents ?? 0} files`,
    },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-100">
      <Sidebar />

      <div className="ml-0 flex min-h-screen w-full min-w-0 flex-col lg:ml-[290px] lg:w-[calc(100%-290px)]">
        <Header />

        <main className="w-full min-w-0 flex-1 space-y-4 px-3 py-4 sm:space-y-5 sm:px-5 lg:px-6 xl:px-8">
          {/* TOP SUMMARY BANNER */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold text-slate-900 sm:text-2xl">
                    Required Setup Progress
                  </h1>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.badge}`}
                  >
                    {totalPct}%
                  </span>
                </div>

                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  Measures completion across Profile Details, Academic
                  Information, and Attendance (33.33% each).
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={load}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw
                    size={14}
                    className={loading ? "animate-spin" : ""}
                  />
                  Refresh
                </button>

                {!isComplete && progress?.nextAction && (
                  <button
                    type="button"
                    onClick={() => navigate(progress.nextAction.path)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                  >
                    {progress.nextAction.label}
                    <ArrowRight size={14} />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${tone.bar}`}
                style={{ width: `${totalPct}%` }}
              />
            </div>

            {progress && (
              <p className="mt-2 text-xs text-slate-500">
                Exact score: <span className="font-semibold text-slate-700">{progress.rawTotal}%</span> / 100%
              </p>
            )}
          </section>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading && !progress ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-500">
              <LoaderCircle size={18} className="animate-spin text-blue-600" />
              Loading setup breakdown...
            </div>
          ) : (
            <>
              {/* REQUIRED PILLARS */}
              <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {pillars.map(({ key, title, icon: Icon, path, cta, data, breakdown }) => (
                  <article
                    key={key}
                    className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                            <Icon size={20} />
                          </div>
                          <div className="min-w-0">
                            <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                              {title}
                            </h2>
                            <p className="text-xs text-slate-500">
                              {data.score.toFixed(2)}% / 33.33%
                            </p>
                          </div>
                        </div>

                        {data.complete ? (
                          <CheckCircle2
                            size={18}
                            className="shrink-0 text-green-600"
                          />
                        ) : (
                          <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                            {data.percent}%
                          </span>
                        )}
                      </div>

                      {key === "attendance" && data.lowestSubject && (
                        <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">
                          <AlertTriangle size={13} />
                          Lowest Subject: {data.lowestSubject.name} (
                          {data.lowestSubject.percentage}%)
                        </div>
                      )}

                      <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                        {breakdown.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-slate-500">{row.label}</span>
                            <span className="font-semibold text-slate-800">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>

                      {data.missing.length > 0 && (
                        <div className="mt-3 rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                            Missing Items ({data.missing.length})
                          </p>
                          <ul className="mt-1.5 space-y-1 text-xs text-slate-600">
                            {data.missing.slice(0, 5).map((item) => (
                              <li key={item} className="truncate">
                                • {item}
                              </li>
                            ))}
                            {data.missing.length > 5 && (
                              <li className="text-[11px] font-medium text-slate-400">
                                +{data.missing.length - 5} more
                              </li>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(path)}
                      className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-blue-600 transition hover:bg-blue-50"
                    >
                      {cta}
                      <ArrowRight size={14} />
                    </button>
                  </article>
                ))}
              </section>

              {/* OPTIONAL PORTFOLIO & MENTOR */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Optional Portfolio &amp; Mentor Modules
                    </h2>
                    <p className="text-xs text-slate-500">
                      Value-add records that enhance your profile without
                      blocking 100% setup completion.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    <CalendarDays size={12} />
                    Non-Blocking
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4">
                  {optionalModules.map(({ title, path, icon: Icon, badge }) => (
                    <button
                      key={title}
                      type="button"
                      onClick={() => navigate(path)}
                      className="flex min-w-0 flex-col items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-left transition hover:border-blue-300 hover:bg-blue-50/40"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 shadow-xs">
                          <Icon size={16} />
                        </div>
                        <span className="truncate rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500">
                          {badge}
                        </span>
                      </div>
                      <span className="truncate text-xs font-semibold text-slate-800 sm:text-sm">
                        {title}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
};

export default Progress;
