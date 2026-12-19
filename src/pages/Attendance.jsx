
import React, { useEffect, useState } from "react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";

import AttendanceBanner from "../components/Attendance/AttendanceBanner";
import AttendanceOverview from "../components/Attendance/AttendanceOverview";
import AttendanceStatistics from "../components/Attendance/AttendanceStatistics";
import AttendanceCategory from "../components/Attendance/AttendanceCategory";
import SubjectAttendance from "../components/Attendance/SubjectAttendance";
import AttendanceEntryModal from "../components/Attendance/AttendanceEntryModal";
import { PortalSyncButton } from "../components/common/PortalSync";

import {
  getSemesterAttendance,
  saveSemesterAttendance,
  clearSemesterSubjects,
} from "../api/attendance.api";

import authStorage from "../utils/storage";
/* ==========================================================
   ATTENDANCE PAGE
========================================================== */

const Attendance = () => {
  /* ========================================================
     STATE
  ======================================================== */

  const [selectedSemester, setSelectedSemester] = useState(null);
  const [attendanceData, setAttendanceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState("");
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [clearingSubjects, setClearingSubjects] = useState(false);

  /* ========================================================
     SEMESTER PARSER
  ======================================================== */

  const getCurrentSemester = () => {
    try {
      const storedUser = authStorage.getItem("user");

      if (!storedUser) {
        return 1;
      }

      const user = JSON.parse(storedUser);

      const values = [
        user?.semester,
        user?.currentSemester,
        user?.semesterNumber,
      ];

      const romanMap = {
        I: 1,
        II: 2,
        III: 3,
        IV: 4,
        V: 5,
        VI: 6,
        VII: 7,
        VIII: 8,
      };

      for (const value of values) {
        if (value === null || value === undefined) {
          continue;
        }

        const stringValue = String(value).trim();

        /* ----------------------------------------------
           Numeric semester
        ---------------------------------------------- */

        const numericMatch = stringValue.match(/\d+/);

        if (numericMatch) {
          const number = Number(numericMatch[0]);

          if (number >= 1 && number <= 8) {
            return number;
          }
        }

        /* ----------------------------------------------
           Roman semester
        ---------------------------------------------- */

        const normalized = stringValue
          .toUpperCase()
          .replace("SEMESTER", "")
          .trim();

        if (romanMap[normalized]) {
          return romanMap[normalized];
        }
      }

      return 1;
    } catch (err) {
      console.error("Failed to determine current semester:", err);

      return 1;
    }
  };

  /* ========================================================
     LOAD ATTENDANCE
  ======================================================== */

  const loadAttendance = async (semester, shouldOpenModal = true) => {
    try {
      setLoading(true);
      setError("");

      const response = await getSemesterAttendance(semester);

      const data = response?.data || null;

      /*
       * Only replace existing UI data
       * after a successful request.
       */

      setAttendanceData(data);

      /*
       * Automatically open the entry
       * modal when the semester has
       * no attendance yet.
       */

      if (shouldOpenModal && data && data.hasAttendance === false) {
        setShowEntryModal(true);
      } else {
        setShowEntryModal(false);
      }

      return data;
    } catch (err) {
      console.error("Failed to load attendance:", err);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to load attendance.",
      );

      setAttendanceData(null);
      setShowEntryModal(false);

      throw err;
    } finally {
      setLoading(false);
    }
  };

  /* ========================================================
     INITIAL LOAD
  ======================================================== */

  useEffect(() => {
    let mounted = true;

    const initialiseAttendance = async () => {
      const currentSemester = getCurrentSemester();

      try {
        /*
         * Load the actual backend
         * semester first.
         */

        const data = await loadAttendance(currentSemester, false);

        /*
         * Prefer backend current semester
         * when it is available.
         */

        const backendSemester = Number(data?.currentSemester);

        const resolvedSemester =
          Number.isInteger(backendSemester) &&
          backendSemester >= 1 &&
          backendSemester <= 8
            ? backendSemester
            : currentSemester;

        if (mounted) {
          setSelectedSemester(resolvedSemester);
        }
      } catch (err) {
        /*
         * Even when the API fails,
         * preserve the locally resolved
         * semester for the error UI.
         */

        if (mounted) {
          setSelectedSemester(currentSemester);
        }
      } finally {
        if (mounted) {
          setInitializing(false);
        }
      }
    };

    initialiseAttendance();

    return () => {
      mounted = false;
    };
  }, []);

  /* ========================================================
     CLEAR SUBJECTS
  ======================================================== */

  const handleClearSubjects = async () => {
    console.log("[Clear Subjects] Clicked", {
      selectedSemester,
      clearingSubjects,
    });

    if (clearingSubjects) {
      console.warn("[Clear Subjects] Already in progress.");
      return;
    }

    if (
      !Number.isInteger(Number(selectedSemester)) ||
      Number(selectedSemester) < 1 ||
      Number(selectedSemester) > 8
    ) {
      setError("Please select a valid semester before clearing subjects.");
      return;
    }

    const semester = Number(selectedSemester);

    const confirmed = window.confirm(
      `Permanently delete all subjects for Semester ${semester}?\n\n` +
        "Subjects in other semesters will remain unchanged. This action cannot be undone.",
    );

    if (!confirmed) {
      console.log("[Clear Subjects] Cancelled by user.");
      return;
    }

    try {
      setClearingSubjects(true);
      setError("");

      console.log("[Clear Subjects] Sending DELETE request...", {
        semester,
      });

      const response = await clearSemesterSubjects(semester);

      console.log("[Clear Subjects] API response:", response);

      await loadAttendance(semester, false);

      setShowEntryModal(false);

      console.log("[Clear Subjects] Semester refreshed successfully.");
    } catch (err) {
      console.error("[Clear Subjects] Failed:", err);

      setError(
        err?.message ||
          "Unable to clear subjects. Please check the server and try again.",
      );
    } finally {
      setClearingSubjects(false);
    }
  };

  /* ========================================================
     SEMESTER CHANGE
  ======================================================== */

  const handleSemesterChange = async (semester) => {
    const number = Number(semester);

    if (!Number.isInteger(number) || number < 1 || number > 8) {
      return;
    }

    /*
     * Remove old semester data
     * immediately so that stale
     * data isn't displayed while
     * the new semester loads.
     */

    setAttendanceData(null);
    setSelectedSemester(number);

    await loadAttendance(number, true);
  };

  /* ========================================================
     SAVE ATTENDANCE
  ======================================================== */

  const handleSaveAttendance = async (subjects) => {
    try {
      setError("");

      const response = await saveSemesterAttendance(
        selectedSemester,
        subjects,
      );

      /*
       * Show returned data immediately.
       */

      setAttendanceData(response?.data || null);
      setShowEntryModal(false);

      /*
       * Re-fetch from database.
       *
       * This makes the displayed data
       * the actual persisted data.
       */

      await loadAttendance(selectedSemester, false);
    } catch (err) {
      console.error("Failed to save attendance:", err);

      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Unable to save attendance.",
      );

      throw err;
    }
  };

  /* ========================================================
     INITIAL PAGE LOADING
  ======================================================== */

  if (initializing || selectedSemester === null) {
    return (
      <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-slate-100">
        <Sidebar />

        <div className="min-h-screen w-full min-w-0 lg:ml-[290px] lg:w-[calc(100vw-290px)] lg:max-w-[calc(100vw-290px)]">
          <Header />

          <main className="flex min-h-[70vh] items-center justify-center px-4 py-8">
            <div className="text-center">
              <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-[#0B63F6]" />

              <div className="mb-2 text-sm font-medium text-slate-600">
                Loading attendance...
              </div>

              <div className="text-xs text-slate-400">
                Please wait
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  /* ========================================================
     MAIN PAGE
  ======================================================== */

  return (
    <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-slate-100">
      <Sidebar />

      <div className="flex min-h-screen w-full min-w-0 flex-col lg:ml-[290px] lg:w-[calc(100vw-290px)] lg:max-w-[calc(100vw-290px)]">

        {/* ==================================================
            HEADER
        ================================================== */}

        <Header />

        {/* ==================================================
            MAIN CONTENT
        ================================================== */}

        <main className="w-full min-w-0 flex-1 space-y-4 px-3 py-4 sm:space-y-5 sm:px-5 sm:py-5 lg:px-6 xl:px-7">

          {/* ==================================================
              ERROR
          ================================================== */}

          {error && (
            <div
              className="
                flex
                items-start
                gap-2
                rounded-xl
                border
                border-red-200
                bg-red-50
                px-3
                py-3
                text-xs
                leading-relaxed
                text-red-600
                sm:px-4
              "
            >
              <span className="mt-0.5 shrink-0">!</span>

              <p className="min-w-0 break-words">
                {error}
              </p>
            </div>
          )}

          {/* ==================================================
              BANNER
          ================================================== */}

          <div className="w-full min-w-0">
            <AttendanceBanner
              selectedSemester={selectedSemester}
              onSemesterChange={handleSemesterChange}
              attendanceData={attendanceData}
            />
          </div>

          {/* ==================================================
              PAGE TITLE
          ================================================== */}

          <div className="flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0">
            <h1
              className="
                text-xl
                font-bold
                leading-tight
                text-[#142970]
                sm:text-2xl
                lg:text-[28px]
              "
            >
              Attendance Overview
            </h1>

            <p
              className="
                mt-1
                text-xs
                leading-relaxed
                text-slate-500
                sm:text-sm
              "
            >
              Track your overall and subject-wise attendance
            </p>
          </div>

            <PortalSyncButton
              type="attendance"
              onSynced={(result) => {
                const semester =
                  result?.saved?.find((item) => item.semester === selectedSemester)?.semester ??
                  result?.saved?.[0]?.semester ??
                  selectedSemester;
                setSelectedSemester(semester);
                loadAttendance(semester, false).catch(() => {});
              }}
            />
          </div>

          {/* ==================================================
              OVERVIEW CARDS
          ================================================== */}

          <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">

            {/* Overall */}

            <div className="min-w-0">
              <AttendanceOverview
                selectedSemester={selectedSemester}
                attendanceData={attendanceData}
              />
            </div>

            {/* Statistics */}

            <div className="min-w-0">
              <AttendanceStatistics
                selectedSemester={selectedSemester}
                attendanceData={attendanceData}
              />
            </div>

            {/* Category */}

            <div className="min-w-0 md:col-span-2 xl:col-span-1">
              <AttendanceCategory
                selectedSemester={selectedSemester}
                attendanceData={attendanceData}
              />
            </div>
          </div>

          {/* ==================================================
              SUBJECT ATTENDANCE
          ================================================== */}

          <div className="grid min-w-0 grid-cols-1 gap-3">
            <div className="w-full min-w-0">
              <SubjectAttendance
                selectedSemester={selectedSemester}
                attendanceData={attendanceData}
                onEdit={() => {
                  setShowEntryModal(true);
                }}
                onClear={handleClearSubjects}
                clearing={clearingSubjects}
              />
            </div>
          </div>
        </main>
      </div>

      {/* ======================================================
          ENTRY MODAL
      ====================================================== */}

      {showEntryModal && (
        <AttendanceEntryModal
          semester={selectedSemester}
          onClose={() => setShowEntryModal(false)}
          onSave={handleSaveAttendance}
        />
      )}

      {/* ======================================================
          SEMESTER LOADING INDICATOR
      ====================================================== */}

      {loading && !initializing && (
        <div
          className="
            fixed
            bottom-4
            right-3
            z-[90]
            max-w-[calc(100vw-24px)] break-words
            rounded-xl
            border
            border-slate-200
            bg-white
            px-4
            py-3
            text-xs
            text-slate-500
            shadow-lg
            sm:bottom-5
            sm:right-5
          "
        >
          Loading Semester {selectedSemester}...
        </div>
      )}
    </div>
  );
};

export default Attendance;
