
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useParams,
  useLocation,
  useSearchParams,
} from "react-router-dom";

import {
  Trophy,
  ShieldCheck,
  Clock3,
  RotateCcw,
  Files,
  AlertCircle,
  CheckCircle2,
  X,
  LoaderCircle,
} from "lucide-react";

import AdminSidebar from "../../../components/layouts/AdminSidebar";
import AdminHeader from "../../../components/layouts/AdminHeader";
import AdminBackButton from "../../../components/Admin/Students/Header/AdminBackButton";
import AdminStudentTabs from "../../../components/Admin/Students/Header/AdminStudentTabs";
import MentorSidebar from "../../../components/layouts/MentorSidebar";
import MentorHeader from "../../../components/layouts/MentorHeader";

import BackButton from "../../../components/Mentors/Students/Header/BackButton";
import ActionButtons from "../../../components/Mentors/Students/Header/ActionButtons";
import StudentTabs from "../../../components/Mentors/Students/Header/StudentTabs";

import StudentExtraCurricularProfile from "../../../components/Mentors/Students/ExtraCurricular/StudentExtraCurricularProfile";
import ExtraCurricularStatCard from "../../../components/Mentors/Students/ExtraCurricular/ExtraCurricularStatCard";
import StudentExtraCurricularList from "../../../components/Mentors/Students/ExtraCurricular/StudentExtraCurricularList";
import ExtraCurricularVerificationModal from "../../../components/Mentors/Students/ExtraCurricular/ExtraCurricularVerificationModal";

import api from "../../../api/axios";

// Mentor routes use the mentor API; admin routes reuse this page with the admin API.
const isAdminPath = (pathname = "") =>
  pathname.startsWith("/admin/overview/students/") ||
  pathname.startsWith("/admin/mentor/");

// ==========================================================
// STUDENT ID RESOLUTION
// ==========================================================

function getStudentIdFromValue(value) {
  if (typeof value === "string" && value.trim()) {
    return value.trim();
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (value && typeof value === "object") {
    return (
      getStudentIdFromValue(value.studentId) ||
      getStudentIdFromValue(value.id) ||
      getStudentIdFromValue(value.student?.id) ||
      getStudentIdFromValue(value.selectedStudent?.id) ||
      getStudentIdFromValue(value.student?.studentId) ||
      null
    );
  }

  return null;
}

function useSelectedStudentId(studentIdProp) {
  const params = useParams();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  return useMemo(() => {
    const state = location.state;

    const candidates = [
      studentIdProp,
      params.studentId,
      params.studentID,
      params.id,
      state?.studentId,
      state?.studentID,
      state?.id,
      state?.student,
      state?.selectedStudent,
      state?.studentData,
      searchParams.get("studentId"),
      searchParams.get("studentID"),
      searchParams.get("id"),
    ];

    for (const candidate of candidates) {
      const id = getStudentIdFromValue(candidate);

      if (id) return id;
    }

    return null;
  }, [studentIdProp, params, location.state, searchParams]);
}

// ==========================================================
// API HELPER
// ==========================================================

async function apiRequest(url, options = {}) {
  try {
    const response = await api.request({
      url,
      method: options.method || "GET",
      data: options.body,
      withCredentials: true,
      headers: options.headers,
    });

    return response.data;
  } catch (error) {
    const requestError = new Error(
      error.response?.data?.message ||
        error.response?.data?.error ||
        error.message ||
        "The request failed.",
      { cause: error }
    );
    requestError.status = error.response?.status;
    throw requestError;
  }
}

// ==========================================================
// PRIVATE FILE URL RESOLVER
// ==========================================================

function resolveFileUrl(fileUrl) {
  if (!fileUrl || typeof fileUrl !== "string") {
    return "";
  }

  const trimmedUrl = fileUrl.trim();

  if (!trimmedUrl) {
    return "";
  }

  // Preserve absolute URLs.
  if (/^https?:\/\//i.test(trimmedUrl)) {
    return trimmedUrl;
  }

  // Axios baseURL already contains /api.
  if (trimmedUrl.startsWith("/api/")) {
    return trimmedUrl.replace(/^\/api/, "");
  }

  if (trimmedUrl.startsWith("/")) {
    return trimmedUrl;
  }

  return `/${trimmedUrl}`;
}

// ==========================================================
// MAP DATABASE DOCUMENT TO UI ACTIVITY
// ==========================================================

function mapActivity(document) {
  return {
    ...document,
    id: document.id,
    title: document.documentName || "Untitled Activity",
    activityName: document.documentName || "Untitled Activity",
    description: document.description || "",
    category: document.category || "EXTRA_CURRICULAR",
    fileName: document.documentName || "Activity document",
    fileUrl: document.fileUrl || "",
    fileType: document.fileType || "",
    fileSize: document.fileSize ?? null,
    submittedAt: document.uploadedAt || null,
    uploadedAt: document.uploadedAt || null,
    status: document.researchReviewStatus || "NOT_REVIEWED",
    mentorRemark: document.mentorRemark || "",
    reviewedAt: document.reviewedAt || null,
  };
}

// ==========================================================
// ACTIVITY PREVIEW MODAL
// AUTHENTICATED PRIVATE FILE FETCHING
// ==========================================================

function ActivityPreviewModal({ activity, onClose }) {
  const [previewUrl, setPreviewUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");

  useEffect(() => {
    if (!activity?.fileUrl) {
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;

    Promise.resolve().then(async () => {
      if (cancelled) return;

      setIsLoading(true);
      setPreviewError("");
      setPreviewUrl("");

      try {
        const resolvedUrl = resolveFileUrl(activity.fileUrl);

        const response = await api.get(resolvedUrl, {
          responseType: "blob",
          withCredentials: true,
        });

        if (cancelled) return;

        objectUrl = window.URL.createObjectURL(response.data);

        setPreviewUrl(objectUrl);
      } catch (error) {
        if (cancelled) return;

        const status = error.response?.status;

        let message = "Unable to load this document.";

        if (status === 401 || status === 403) {
          message =
            "You are not authorized to access this document. Please refresh your session and try again.";
        } else if (status === 404) {
          message = "The requested document could not be found.";
        } else if (!error.response) {
          message =
            "Unable to connect to the server. Please check your connection.";
        } else {
          message =
            error.response?.data?.message ||
            error.response?.data?.error ||
            message;
        }

        setPreviewError(message);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    });

    return () => {
      cancelled = true;

      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl);
      }
    };
  }, [activity?.id, activity?.fileUrl]);

  if (!activity) return null;

  const fileType = (activity.fileType || "").toLowerCase();
  const fileName = (activity.fileName || "").toLowerCase();
  const cleanUrl = (activity.fileUrl || "").split("?")[0].toLowerCase();

  const isPdf =
    fileType.includes("pdf") ||
    fileName.endsWith(".pdf") ||
    cleanUrl.endsWith(".pdf");

  const isImage =
    fileType.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(fileName) ||
    /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(cleanUrl);

  const handleDownload = () => {
    if (!previewUrl) return;

    const link = document.createElement("a");

    link.href = previewUrl;
    link.download = activity.fileName || activity.title || "document";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOpenDocument = () => {
    if (!previewUrl) return;

    window.open(previewUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-sm sm:p-4 md:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Activity document preview"
        className="flex max-h-[calc(100dvh-1rem)] w-full min-w-0 max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[94dvh] sm:rounded-2xl"
      >
        <header className="flex items-start justify-between gap-2 border-b border-slate-100 p-3 sm:gap-4 sm:p-5">
          <div className="min-w-0">
            <h2 className="break-words text-base font-semibold text-slate-900">
              {activity.title}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Uploaded{" "}
              {activity.uploadedAt
                ? new Date(activity.uploadedAt).toLocaleDateString("en-IN")
                : "date unavailable"}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {previewUrl && (
              <>
                <button
                  type="button"
                  onClick={handleOpenDocument}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Open
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  Download
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
            >
              <X size={20} />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-auto bg-slate-100 p-2 sm:p-4">
          {isLoading ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
              <LoaderCircle
                size={32}
                className="animate-spin text-blue-600"
              />

              <p className="text-sm font-medium text-slate-600">
                Loading document securely...
              </p>
            </div>
          ) : previewError ? (
            <div
              role="alert"
              className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-8 text-center"
            >
              <AlertCircle size={32} className="text-red-500" />

              <p className="max-w-md text-sm text-red-600">
                {previewError}
              </p>
            </div>
          ) : previewUrl ? (
            isImage ? (
              <img
                src={previewUrl}
                alt={activity.title}
                className="mx-auto max-h-[65vh] max-w-full object-contain"
              />
            ) : isPdf ? (
              <iframe
                title={activity.title}
                src={previewUrl}
                className="h-[65vh] w-full bg-white"
              />
            ) : (
              <div className="flex min-h-[40vh] flex-col items-center justify-center p-8 text-center">
                <Files size={40} className="mb-3 text-slate-400" />

                <p className="mb-2 text-sm font-semibold text-slate-700">
                  Preview is unavailable for this file type.
                </p>

                <p className="mb-4 text-xs text-slate-500">
                  You can open or download the document instead.
                </p>

                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleOpenDocument}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Open document
                  </button>

                  <button
                    type="button"
                    onClick={handleDownload}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Download document
                  </button>
                </div>
              </div>
            )
          ) : (
            <p className="p-10 text-center text-sm text-slate-500">
              No document URL is available.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

// ==========================================================
// MAIN PAGE
// ==========================================================

const ExtraCurricular = ({ studentId: studentIdProp }) => {
  const isAdminRoute = isAdminPath(useLocation().pathname);
  const API = isAdminRoute ? "/admin/student-profile" : "/mentor/students";

  const studentId = useSelectedStudentId(studentIdProp);

  const [activities, setActivities] = useState([]);
  const [student, setStudent] = useState(null);
  const [mentor, setMentor] = useState(null);
  const [dashboardStats, setDashboardStats] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [selectedActivity, setSelectedActivity] = useState(null);
  const [reviewActivity, setReviewActivity] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // --------------------------------------------------------
  // LOAD EXTRA CURRICULAR DASHBOARD
  // --------------------------------------------------------

  const loadActivities = useCallback(async () => {
    if (!studentId) {
      setActivities([]);
      setStudent(null);
      setMentor(null);
      setDashboardStats(null);
      setIsLoading(false);

      setError(
        "Student ID is missing. Open this page from a selected student's profile."
      );

      return;
    }

    setIsLoading(true);
    setError("");

    try {
      const response = await apiRequest(
        `${API}/${encodeURIComponent(studentId)}/extra-curricular/dashboard`
      );

      const data = response?.data;

      if (!data) {
        throw new Error(
          "The Extra Curricular dashboard returned no data."
        );
      }

      setStudent(data.student || null);
      setMentor(data.mentor || null);
      setDashboardStats(data.stats || null);

      setActivities(
        (Array.isArray(data.documents) ? data.documents : []).map(
          mapActivity
        )
      );
    } catch (requestError) {
      setError(
        requestError.message ||
          "Unable to load Extra Curricular activities."
      );
    } finally {
      setIsLoading(false);
    }
  }, [API, studentId]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadActivities();
    });
  }, [loadActivities]);

  // --------------------------------------------------------
  // STATISTICS
  // --------------------------------------------------------

  const stats = useMemo(() => {
    const verified = activities.filter(
      (item) => item.status === "VERIFIED"
    ).length;

    const pending = activities.filter(
      (item) =>
        item.status === "NOT_REVIEWED" ||
        item.status === "PENDING"
    ).length;

    const corrections = activities.filter(
      (item) => item.status === "CORRECTIONS_REQUESTED"
    ).length;

    return [
      {
        id: "total",
        title: "Total Activities",
        value:
          dashboardStats?.totalActivities ??
          dashboardStats?.totalSubmissions ??
          activities.length,
        subtitle: "All submissions",
        icon: Trophy,
        iconBg: "bg-blue-100",
        iconColor: "text-blue-600",
      },
      {
        id: "approved",
        title: "Approved",
        value: dashboardStats?.approved ?? verified,
        subtitle: "Verified activities",
        icon: ShieldCheck,
        iconBg: "bg-green-100",
        iconColor: "text-green-600",
      },
      {
        id: "pending",
        title: "Under Review",
        value:
          dashboardStats?.underReview ??
          dashboardStats?.pendingReview ??
          pending,
        subtitle: "Awaiting mentor review",
        icon: Clock3,
        iconBg: "bg-orange-100",
        iconColor: "text-orange-600",
      },
      {
        id: "corrections",
        title: "Corrections",
        value:
          dashboardStats?.correctionsRequested ??
          corrections,
        subtitle: "Returned to student",
        icon: RotateCcw,
        iconBg: "bg-violet-100",
        iconColor: "text-violet-600",
      },
      {
        id: "documents",
        title: "Documents",
        value: activities.filter((item) => Boolean(item.fileUrl)).length,
        subtitle: "Attached files",
        icon: Files,
        iconBg: "bg-cyan-100",
        iconColor: "text-cyan-600",
      },
    ];
  }, [activities, dashboardStats]);

  // --------------------------------------------------------
  // SEARCH AND FILTER
  // --------------------------------------------------------

  const filteredActivities = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return activities.filter((item) => {
      const matchesSearch =
        !query ||
        (item.title || "").toLowerCase().includes(query) ||
        (item.description || "").toLowerCase().includes(query) ||
        (item.category || "").toLowerCase().includes(query) ||
        (item.fileName || "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" ||
        item.status === statusFilter ||
        (statusFilter === "PENDING" &&
          item.status === "NOT_REVIEWED");

      return matchesSearch && matchesStatus;
    });
  }, [activities, searchTerm, statusFilter]);

  // --------------------------------------------------------
  // REVIEW ACTIVITY
  // --------------------------------------------------------

  const handleReviewSubmit = async ({ id, status, remark }) => {
    if (!studentId) {
      throw new Error("Student ID is missing.");
    }

    setIsSubmitting(true);
    setError("");
    setNotice("");

    try {
      const response = await apiRequest(
        `${API}/${encodeURIComponent(studentId)}/extra-curricular/${encodeURIComponent(id)}/review`,
        {
          method: "PATCH",
          body: {
            status,
            mentorRemark: remark,
            expectedUpdatedAt: reviewActivity?.updatedAt || undefined,
          },
        }
      );

      setReviewActivity(null);

      setNotice(
        response?.message ||
          (status === "VERIFIED"
            ? "Activity verified successfully."
            : "Corrections requested successfully.")
      );

      await loadActivities();
    } catch (requestError) {
      if (requestError.status === 409) {
        setReviewActivity(null);
        await loadActivities();
      }

      setError(
        requestError.message ||
          "Unable to submit the activity review."
      );

      throw requestError;
    } finally {
      setIsSubmitting(false);
    }
  };

  // --------------------------------------------------------
  // RENDER
  // --------------------------------------------------------

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-slate-100">
      {isAdminRoute ? <AdminSidebar /> : <MentorSidebar />}

      <div className="min-h-screen w-full min-w-0 lg:ml-[290px] lg:w-[calc(100%-290px)]">
        {isAdminRoute ? <AdminHeader /> : <MentorHeader />}

        <main className="w-full min-w-0 space-y-4 p-3 sm:space-y-5 sm:p-4 md:p-6">
          {/* Page actions */}

          <div className="flex min-w-0 flex-col items-stretch justify-between gap-3 min-[420px]:flex-row min-[420px]:items-center">
            {isAdminRoute ? <AdminBackButton /> : <BackButton />}
            <ActionButtons />
          </div>

          {/* Error message */}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertCircle size={20} className="mt-0.5 shrink-0" />

              <div className="flex-1">
                <p className="font-semibold">
                  Something went wrong
                </p>

                <p className="mt-1">{error}</p>
              </div>

              <button
                type="button"
                onClick={loadActivities}
                disabled={isLoading || !studentId}
                className="rounded-lg border border-red-200 px-3 py-1.5 font-semibold hover:bg-red-100 disabled:opacity-50"
              >
                Retry
              </button>
            </div>
          )}

          {/* Success message */}

          {notice && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
            >
              <CheckCircle2 size={20} className="shrink-0" />

              <p className="flex-1">{notice}</p>

              <button
                type="button"
                onClick={() => setNotice("")}
                aria-label="Dismiss notification"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* Student profile and dashboard */}

          <section className="grid w-full min-w-0 grid-cols-1 items-start gap-3 sm:gap-4 xl:grid-cols-[230px_minmax(0,1fr)] 2xl:grid-cols-[260px_minmax(0,1fr)]">
            <StudentExtraCurricularProfile
              student={student}
              mentor={mentor}
            />

            <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
              {isAdminRoute ? <AdminStudentTabs /> : <StudentTabs />}

              {/* Page title */}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                    Extra Curricular Activities
                  </h1>

                  <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">
                    Review extracurricular activities, supporting
                    documents, and mentor feedback.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadActivities}
                  disabled={isLoading || !studentId}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
                >
                  <RotateCcw
                    size={16}
                    className={isLoading ? "animate-spin" : ""}
                  />

                  Refresh
                </button>
              </div>

              {/* Statistics */}

              <section
                aria-label="Extra Curricular statistics"
                className="grid min-w-0 grid-cols-2 gap-2 min-[420px]:gap-3 lg:grid-cols-3 2xl:grid-cols-5"
              >
                {stats.map((stat) => (
                  <ExtraCurricularStatCard
                    key={stat.id}
                    title={stat.title}
                    value={stat.value}
                    subtitle={stat.subtitle}
                    icon={stat.icon}
                    iconBg={stat.iconBg}
                    iconColor={stat.iconColor}
                  />
                ))}
              </section>

              {/* Activities list */}

              {isLoading ? (
                <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white p-8">
                  <LoaderCircle
                    size={32}
                    className="animate-spin text-blue-600"
                  />

                  <p className="text-sm font-medium text-slate-600">
                    Loading Extra Curricular activities...
                  </p>
                </div>
              ) : (
                <StudentExtraCurricularList
                  activities={filteredActivities}
                  hasActivities={activities.length > 0}
                  searchTerm={searchTerm}
                  onSearchChange={setSearchTerm}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  onView={setSelectedActivity}
                  onReview={setReviewActivity}
                />
              )}
            </div>
          </section>
        </main>
      </div>

      {/* Activity preview */}

      <ActivityPreviewModal
        activity={selectedActivity}
        onClose={() => setSelectedActivity(null)}
      />

      {/* Verification modal */}

      <ExtraCurricularVerificationModal
        activity={reviewActivity}
        onClose={() => {
          if (!isSubmitting) {
            setReviewActivity(null);
          }
        }}
        onSubmit={handleReviewSubmit}
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

export default ExtraCurricular;
