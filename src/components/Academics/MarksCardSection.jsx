import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardPaste, Loader2 } from "lucide-react";

import { getAcademicSemester } from "../../api/academic.api";
import { FIRST_SEMESTER_WITH_ATTENDANCE, hasAttendance, onlyCia } from "../../utils/marksCard";
import CiaTable from "./CiaTable";
import MarksCard from "./MarksCard";
import MarksEditor from "./MarksEditor";

/** The student's marks card for one semester, with adding and correcting marks. */
const MarksCardSection = ({ semesterNumber, isCurrent = false, onSaved }) => {
  const [semester, setSemester] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const load = useCallback(
    () =>
      getAcademicSemester(semesterNumber)
        .then((response) => {
          setSemester(response?.data ?? response);
          setError("");
        })
        .catch((err) => setError(err?.response?.data?.message || "The marks could not be loaded. Please try again."))
        .finally(() => setLoading(false)),
    [semesterNumber],
  );

  useEffect(() => {
    load();
  }, [load]);

  const subjects = semester?.subjects || [];
  const attendanceSaved = hasAttendance(subjects);
  const canAdd = isCurrent || attendanceSaved || Number(semesterNumber) < FIRST_SEMESTER_WITH_ATTENDANCE;
  const hasMarks = subjects.some((subject) => subject.grade || subject.components?.length || subject.totalMarksObtained !== null);
  const ciaOnly = onlyCia(subjects);
  const failed = subjects.filter((subject) => subject.grade === "F").length;

  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-[#0B63F6] sm:text-lg">Semester {semesterNumber} {isCurrent ? "CIA Marks" : "Marks Card"}</h2>
          {isCurrent ? (
            <p className="mt-0.5 text-xs text-slate-500">Paste the CIA page again each time a new CIA is published. Attendance and the marks card are added after the semester ends.</p>
          ) : (
            hasMarks && !ciaOnly && <p className="mt-0.5 text-xs text-slate-500">Click a CIA mark to see CIA 1, CIA 2 and CIA 3.</p>
          )}
        </div>
        {!loading && !error && canAdd && !semester?.needsUpdate && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="flex w-fit items-center gap-2 rounded-lg bg-[#0B63F6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            <ClipboardPaste size={14} aria-hidden="true" />
            {isCurrent ? (hasMarks ? "Update CIA marks" : "Add CIA marks") : hasMarks ? "Update marks" : "Add marks"}
          </button>
        )}
      </div>

      {semester?.needsUpdate && (
        <div className="flex flex-col gap-3 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            <b>Update these marks to see your GPA.</b> Your old marks are still here. {canAdd ? "Copy your marks card, paste it, and you are done." : "Add your attendance first, then paste your marks card."}
          </p>
          {canAdd ? (
            <button type="button" onClick={() => setEditing(true)} className="shrink-0 rounded-lg bg-[#0B63F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">Update marks</button>
          ) : (
            <Link to={`/student/attendance?semester=${semesterNumber}`} className="shrink-0 rounded-lg bg-[#0B63F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">Go to Attendance</Link>
          )}
        </div>
      )}

      {failed > 0 && (
        <p className="border-b border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700 sm:px-6">
          {failed} {failed === 1 ? "subject is" : "subjects are"} not cleared yet. After a supplementary exam, choose Update marks and paste the new card.
        </p>
      )}

      {loading ? (
        <p className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Loading marks...
        </p>
      ) : error ? (
        <p role="alert" className="px-4 py-10 text-center text-sm text-red-600">{error}</p>
      ) : hasMarks ? (
        ciaOnly ? <CiaTable subjects={subjects} /> : <MarksCard semester={semester} />
      ) : (
        <div className="px-4 py-10 text-center text-sm text-slate-600">
          {canAdd ? (
            isCurrent ? <p>Choose Add CIA marks to paste your CIA page from Knowledge Pro.</p> : <p>{attendanceSaved ? "Your attendance is saved. " : ""}Choose Add marks to paste your marks card from Knowledge Pro.</p>
          ) : (
            <>
              <p>Add your Semester {semesterNumber} attendance first. It gives us your subjects and course codes.</p>
              <Link to={`/student/attendance?semester=${semesterNumber}`} className="mt-4 inline-block rounded-lg bg-[#0B63F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                Go to Attendance
              </Link>
            </>
          )}
        </div>
      )}

      {editing && (
        <MarksEditor
          semester={{ ...semester, semesterNumber: Number(semesterNumber), isCurrent }}
          onClose={() => setEditing(false)}
          onSaved={() => {
            load();
            onSaved?.();
          }}
        />
      )}
    </div>
  );
};

export default MarksCardSection;
