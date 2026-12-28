import React from "react";

import authStorage from "../../utils/storage";
/* ==========================================================
   GLOBAL ERROR BOUNDARY
   Prevents a single component crash from blanking the app.
========================================================== */

const DASHBOARD_BY_ROLE = {
  ADMIN: "/admin/dashboard",
  SYSTEM_ADMIN: "/admin/dashboard",
  MENTOR: "/mentor/dashboard",
  STUDENT: "/student/dashboard",
};

const getDashboardPath = () => {
  try {
    return DASHBOARD_BY_ROLE[authStorage.getItem("userRole")] || "/login";
  } catch {
    return "/login";
  }
};

// After a release, a tab opened before it still asks for page files that no longer
// exist. Loading the site again fixes that. At most once a minute, so never a loop.
const RELOADED_AT = "newVersionReload";
const MISSING_PAGE = /dynamically imported module|importing a module script failed|unable to preload css|valid javascript mime type/i;

const shouldLoadNewVersion = (error) => {
  try {
    return MISSING_PAGE.test(error?.message) && Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) > 60_000;
  } catch {
    return false;
  }
};

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, reloading: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, reloading: shouldLoadNewVersion(error) };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error:", error, info?.componentStack);
    if (this.state.reloading) {
      sessionStorage.setItem(RELOADED_AT, String(Date.now()));
      window.location.reload();
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.state.reloading) return null;

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-slate-800">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            This page ran into an unexpected problem. You can reload it or go
            back to your dashboard.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reload
            </button>
            <a
              href={getDashboardPath()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Back to dashboard
            </a>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
