import React, { useMemo, useState } from "react";
import { importAttendancePdf } from "../../api/attendance.api";
import { parseAttendancePage } from "../../utils/attendancePaste";
import { mergeSubjects, readAttendanceScreenshots } from "../../utils/attendanceScreenshot";

import {
  X,
  Plus,
  Trash2,
  BookOpen,
  Save,
  AlertCircle,
  ChevronDown,
} from "lucide-react";

const ROMAN = {
  1: "I",
  2: "II",
  3: "III",
  4: "IV",
  5: "V",
  6: "VI",
  7: "VII",
  8: "VIII",
};

/* ==========================================================
   PERCENTAGE
========================================================== */

const calculatePercentage = (attended, held) => {
  const numericHeld = Number(held) || 0;
  const numericAttended = Number(attended) || 0;

  if (numericHeld <= 0) {
    return 0;
  }

  return Math.min(Math.max((numericAttended / numericHeld) * 100, 0), 100);
};

/* ==========================================================
   EMPTY SUBJECT
========================================================== */

const createSubject = () => ({
  id: Date.now() + Math.random(),

  subjectName: "",

  courseCode: "",

  credits: "",

  category: "THEORY",

  /* Theory */

  theoryClassesHeld: "",

  theoryClassesAttended: "",

  /* Practical */

  practicalClassesHeld: "",

  practicalClassesAttended: "",
});

/* ==========================================================
   COMPONENT
========================================================== */

const AttendanceEntryModal = ({ semester, onClose, onSave }) => {
  const [subjects, setSubjects] = useState([createSubject()]);

  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [pasteNotes, setPasteNotes] = useState(null);
  const [reading, setReading] = useState("");

  const [showPdfDialog, setShowPdfDialog] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [pdfError, setPdfError] = useState("");
  const [uploadedPdfName, setUploadedPdfName] = useState("");

  /* ========================================================
     ADD SUBJECT
  ======================================================== */

  const addSubject = () => {
    setSubjects((current) => [...current, createSubject()]);
  };

  /* ========================================================
     PASTE THE ATTENDANCE PAGE, OR SCREENSHOTS OF IT
  ======================================================== */

  // A subject that was read -> what this form edits.
  const toFormSubject = (subject) => {
    const part = (type) => subject.parts.find((item) => item.type === type);
    const theory = part("THEORY");
    const practical = part("PRACTICAL");
    const both = Boolean(theory && practical);

    return {
      ...createSubject(),
      subjectName: subject.name,
      courseCode: subject.courseCode,
      category: both ? "PRACTICAL" : "THEORY",
      theoryClassesHeld: String((both ? theory.held : subject.held) ?? ""),
      theoryClassesAttended: String((both ? theory.attended : subject.attended) ?? ""),
      practicalClassesHeld: both ? String(practical.held) : "",
      practicalClassesAttended: both ? String(practical.attended) : "",
    };
  };

  const readScreenshots = async (files) => {
    if (!files.length || reading) return;

    try {
      setError("");
      setReading("Getting ready to read...");
      const read = await readAttendanceScreenshots(files, setReading);

      // Screenshots can be added one after another, so keep what is already filled in.
      const filled = subjects.filter((subject) => subject.subjectName.trim());
      const { subjects: all, problems } = mergeSubjects(
        filled.map((subject) => {
          const totals = getSubjectTotals(subject);
          const empty = subject.theoryClassesHeld === "";
          return { form: subject, name: subject.subjectName, held: empty ? null : totals.totalHeld, attended: empty ? null : totals.totalAttended };
        }),
        read.subjects,
      );
      const next = all.map((subject) => {
        if (!subject.form) return toFormSubject(subject);
        if (subject.form.theoryClassesHeld !== "" || subject.held === null) return subject.form;
        return { ...subject.form, theoryClassesHeld: String(subject.held), theoryClassesAttended: String(subject.attended) };
      });

      if (next.length) setSubjects(next);
      setPasteNotes({
        count: next.length,
        screenshots: true,
        problems: [
          ...[...read.problems, ...problems].map((message) => ({ subject: null, message })),
        ],
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setReading("");
    }
  };

  const handlePaste = (event) => {
    event.preventDefault();

    const images = [...event.clipboardData.files].filter((file) => file.type.startsWith("image/"));
    if (images.length) {
      readScreenshots(images);
      return;
    }

    const result = parseAttendancePage(event.clipboardData.getData("text/plain"));

    if (result.error) {
      setPasteNotes(null);
      setError(result.error);
      return;
    }

    setSubjects(result.subjects.map(toFormSubject));
    setPasteNotes({ count: result.subjects.length, problems: result.problems });
    setError("");
  };

  /* ========================================================
     REMOVE SUBJECT
  ======================================================== */

  const removeSubject = (id) => {
    if (subjects.length === 1) {
      return;
    }

    setSubjects((current) => current.filter((subject) => subject.id !== id));

    setError("");
  };

  /* ========================================================
     UPDATE SUBJECT
  ======================================================== */

  const updateSubject = (id, field, value) => {
    setSubjects((current) =>
      current.map((subject) =>
        subject.id === id
          ? {
              ...subject,
              [field]: value,
            }
          : subject,
      ),
    );

    setError("");
  };

  /* ========================================================
     GET SUBJECT TOTALS
  ======================================================== */

  const getSubjectTotals = (subject) => {
    if (subject.category === "PRACTICAL") {
      const theoryHeld = Number(subject.theoryClassesHeld) || 0;

      const theoryAttended = Number(subject.theoryClassesAttended) || 0;

      const practicalHeld = Number(subject.practicalClassesHeld) || 0;

      const practicalAttended = Number(subject.practicalClassesAttended) || 0;

      const totalHeld = theoryHeld + practicalHeld;

      const totalAttended = theoryAttended + practicalAttended;

      return {
        theoryHeld,

        theoryAttended,

        theoryPercentage: calculatePercentage(theoryAttended, theoryHeld),

        practicalHeld,

        practicalAttended,

        practicalPercentage: calculatePercentage(
          practicalAttended,
          practicalHeld,
        ),

        totalHeld,

        totalAttended,

        combinedPercentage: calculatePercentage(totalAttended, totalHeld),
      };
    }

    const classesHeld = Number(subject.theoryClassesHeld) || 0;

    const classesAttended = Number(subject.theoryClassesAttended) || 0;

    return {
      theoryHeld: classesHeld,

      theoryAttended: classesAttended,

      theoryPercentage: calculatePercentage(classesAttended, classesHeld),

      practicalHeld: 0,

      practicalAttended: 0,

      practicalPercentage: 0,

      totalHeld: classesHeld,

      totalAttended: classesAttended,

      combinedPercentage: calculatePercentage(classesAttended, classesHeld),
    };
  };

  /* ========================================================
     LIVE SUMMARY
  ======================================================== */

  const summary = useMemo(() => {
    let classesHeld = 0;

    let classesAttended = 0;

    subjects.forEach((subject) => {
      const totals = getSubjectTotals(subject);

      classesHeld += totals.totalHeld;

      classesAttended += totals.totalAttended;
    });

    return {
      classesHeld,

      classesAttended,

      percentage: calculatePercentage(classesAttended, classesHeld),
    };
  }, [subjects]);

  // Subjects with a name but no hours are not in the percentage yet.
  const incomplete = subjects.filter((subject) => subject.subjectName.trim() && subject.theoryClassesHeld === "");

  /* ========================================================
     VALIDATE
  ======================================================== */

  const validate = () => {
    const names = [];

    for (const subject of subjects) {
      const name = subject.subjectName.trim();

      if (!name) {
        return "Please enter every subject name.";
      }

      const normalizedName = name.toLowerCase();

      if (names.includes(normalizedName)) {
        return `Duplicate subject: ${name}.`;
      }

      names.push(normalizedName);

      /* ======================================================
         THEORY
      ====================================================== */

      const theoryHeld = Number(subject.theoryClassesHeld);

      const theoryAttended = Number(subject.theoryClassesAttended);

      if (
        subject.theoryClassesHeld === "" ||
        !Number.isInteger(theoryHeld) ||
        theoryHeld < 0
      ) {
        return `Enter valid theory classes held for ${name}.`;
      }

      if (
        subject.theoryClassesAttended === "" ||
        !Number.isInteger(theoryAttended) ||
        theoryAttended < 0
      ) {
        return `Enter valid theory classes attended for ${name}.`;
      }

      if (theoryAttended > theoryHeld) {
        return `Theory classes attended cannot exceed classes held for ${name}.`;
      }

      /* ======================================================
         PRACTICAL
      ====================================================== */

      if (subject.category === "PRACTICAL") {
        const practicalHeld = Number(subject.practicalClassesHeld);

        const practicalAttended = Number(subject.practicalClassesAttended);

        if (
          subject.practicalClassesHeld === "" ||
          !Number.isInteger(practicalHeld) ||
          practicalHeld < 0
        ) {
          return `Enter valid practical classes held for ${name}.`;
        }

        if (
          subject.practicalClassesAttended === "" ||
          !Number.isInteger(practicalAttended) ||
          practicalAttended < 0
        ) {
          return `Enter valid practical classes attended for ${name}.`;
        }

        if (practicalAttended > practicalHeld) {
          return `Practical classes attended cannot exceed classes held for ${name}.`;
        }
      }
    }

    return "";
  };

  /* ========================================================
     SAVE
  ======================================================== */

  const handleSave = async () => {
    const validationError = validate();

    if (validationError) {
      setError(validationError);

      return;
    }

    try {
      setSaving(true);

      setError("");

      /*
       * IMPORTANT:
       *
       * For practical subjects:
       *
       * Combined Held =
       * Theory Held + Practical Held
       *
       * Combined Attended =
       * Theory Attended + Practical Attended
       *
       * The backend therefore receives the
       * final combined subject attendance.
       */

      const payload = subjects.map((subject) => {
        const totals = getSubjectTotals(subject);

        return {
          subjectName: subject.subjectName.trim(),

          courseCode: subject.courseCode.trim(),

          credits: Number(subject.credits) || 0,

          category: subject.category,

          /*
           * FINAL COMBINED VALUES
           */

          classesHeld: totals.totalHeld,

          classesAttended: totals.totalAttended,
        };
      });

      await onSave(payload);
    } catch (err) {
      setError(err?.message || "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  };

  /* ========================================================
     RENDER
  ======================================================== */

  return (
    <div
      data-student-dialog className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4"
    >
      {/* ======================================================
          BACKDROP
      ====================================================== */}

      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={saving ? undefined : onClose}
      />

      {/* ======================================================
          MODAL
      ====================================================== */}

      <div
        role="dialog" aria-modal="true" aria-label="Enter Attendance" className="relative z-10 flex max-h-[calc(100dvh-1rem)] w-full max-w-[760px] flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[90dvh] sm:rounded-2xl"
      >
        {/* ====================================================
            HEADER
        ==================================================== */}

        <div
          className="shrink-0 flex flex-row gap-2 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5"
        >
          <div
            className="flex min-w-0 items-center gap-3"
          >
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50"
            >
              <BookOpen size={19} className="text-blue-600" />
            </div>

            <div>
              <h2
                className="text-base font-semibold text-[#142970] sm:text-[17px]"
              >
                Enter Attendance
              </h2>

              <p
                className="mt-0.5 text-xs text-slate-500"
              >
                Semester {ROMAN[semester] || semester}
              </p>
            </div>
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setPdfError("");
                setSelectedPdf(null);
                setShowPdfDialog(true);
              }}
              className="h-9 flex-1 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-medium text-blue-700 transition hover:bg-blue-100 disabled:opacity-50 sm:flex-none"
            >
              Upload PDF
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close attendance dialog"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ====================================================
            CONTENT
        ==================================================== */}

        <div
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5"
        >
          {/* ==================================================
              PASTE
          ================================================== */}

          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
            <label htmlFor="attendance-paste" className="text-sm font-semibold text-slate-700">
              Paste your attendance page
            </label>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Open your Semester {ROMAN[semester] || semester} course-wise attendance, press Ctrl+A and Ctrl+C, then
              click the box and press Ctrl+V.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Older semesters cannot be copied. Take screenshots of the subject list instead, then paste or upload
              them. One subject can appear in two screenshots.
            </p>
            <textarea
              id="attendance-paste"
              rows={2}
              value=""
              onChange={() => {}}
              onPaste={handlePaste}
              disabled={saving || Boolean(reading)}
              placeholder="Paste the copied page or a screenshot here"
              className="mt-2 w-full rounded-lg border-2 border-dashed border-blue-300 bg-white p-3 text-xs outline-none focus:border-blue-600"
            />
            <label
              className={`mt-2 inline-block rounded-lg border border-blue-300 bg-white px-3 py-2 text-xs font-semibold text-blue-700 focus-within:ring-2 focus-within:ring-blue-300 ${
                saving || reading ? "opacity-60" : "cursor-pointer hover:bg-blue-50"
              }`}
            >
              Upload screenshots
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={saving || Boolean(reading)}
                onChange={(event) => {
                  const files = [...event.target.files];
                  event.target.value = "";
                  readScreenshots(files);
                }}
                className="sr-only"
              />
            </label>
            {reading && (
              <p role="status" className="mt-2 text-xs font-medium text-blue-700">
                {reading}
              </p>
            )}
            {pasteNotes && !reading && (
              <div role="status" className="mt-2 space-y-1 text-xs">
                <p className="font-medium text-emerald-700">
                  {pasteNotes.count} subjects found. Check them below, then save.
                  {pasteNotes.screenshots && " Compare the overall percentage with the official page."}
                </p>
                {incomplete.length > 0 && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-semibold text-red-700">
                    The percentage is not final yet. Type the hours for: {incomplete.map((subject) => subject.subjectName).join(", ")}.
                  </p>
                )}
                {pasteNotes.problems.map((problem) => (
                  <p key={`${problem.subject}${problem.message}`} className="text-amber-700">
                    {problem.subject ? `${problem.subject}: ` : ""}
                    {problem.message}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3
              className="text-sm font-semibold text-slate-700"
            >
              Or enter your subjects yourself
            </h3>

            <p
              className="mt-1 text-xs leading-relaxed text-slate-500"
            >
              Select the subject category and enter the corresponding attendance
              details.
            </p>
          </div>

          {/* ==================================================
              ERROR
          ================================================== */}

          {error && (
            <div
              className="
                flex
                items-start
                gap-2
                px-3
                py-2.5
                rounded-lg
                bg-red-50
                border
                border-red-100
                text-red-600
                text-[12px]
              "
            >
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />

              <span>{error}</span>
            </div>
          )}

          {/* ==================================================
              SUBJECTS
          ================================================== */}

          <div className="space-y-3">
            {subjects.map((subject, index) => {
              const totals = getSubjectTotals(subject);

              return (
                <div
                  key={subject.id}
                  className="
                      border
                      border-slate-200
                      rounded-xl
                      p-4
                      bg-slate-50/50
                    "
                >
                  {/* ========================================
                        SUBJECT HEADER
                    ======================================== */}

                  <div
                    className="
                        flex
                        items-center
                        justify-between
                        mb-4
                      "
                  >
                    <p
                      className="
                          text-[12px]
                          font-semibold
                          text-slate-600
                        "
                    >
                      Subject {index + 1}
                    </p>

                    {subjects.length > 1 && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => removeSubject(subject.id)}
                        className="
                            text-slate-400
                            hover:text-red-500
                          "
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>

                  {/* ========================================
                        SUBJECT NAME
                    ======================================== */}

                  <div className="mb-3">
                    <label
                      className="
                          block
                          text-[11px]
                          font-medium
                          text-slate-600
                          mb-1.5
                        "
                    >
                      Subject Name
                    </label>

                    <input
                      type="text"
                      value={subject.subjectName}
                      onChange={(event) =>
                        updateSubject(
                          subject.id,
                          "subjectName",
                          event.target.value,
                        )
                      }
                      placeholder="e.g. Deep Learning"
                      className="
                          w-full
                          h-10
                          px-3
                          rounded-lg
                          border
                          border-slate-300
                          bg-white
                          text-[13px]
                          outline-none
                          focus:border-blue-500
                        "
                    />
                  </div>

                  {/* ========================================
                        COURSE CODE + CREDITS
                    ======================================== */}

                  <div
                    className="
                        grid
                        grid-cols-2
                        gap-3
                        mb-3
                      "
                  >
                    <div>
                      <label
                        className="
                            block
                            text-[11px]
                            font-medium
                            text-slate-600
                            mb-1.5
                          "
                      >
                        Course Code
                        <span className="text-slate-400 font-normal">
                          {" "}
                        </span>
                      </label>

                      <input
                        type="text"
                        value={subject.courseCode}
                        onChange={(event) =>
                          updateSubject(
                            subject.id,
                            "courseCode",
                            event.target.value,
                          )
                        }
                        placeholder="e.g. CSE701"
                        className="
                            w-full
                            h-10
                            px-3
                            rounded-lg
                            border
                            border-slate-300
                            bg-white
                            text-[13px]
                            outline-none
                            focus:border-blue-500
                          "
                      />
                    </div>

                    <div>
                      <label
                        className="
                            block
                            text-[11px]
                            font-medium
                            text-slate-600
                            mb-1.5
                          "
                      >
                        Credits
                        <span className="text-slate-400 font-normal">
                          {" "}
                        </span>
                      </label>

                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={subject.credits}
                        onChange={(event) =>
                          updateSubject(
                            subject.id,
                            "credits",
                            event.target.value,
                          )
                        }
                        placeholder="0"
                        className="
                            w-full
                            h-10
                            px-3
                            rounded-lg
                            border
                            border-slate-300
                            bg-white
                            text-[13px]
                            outline-none
                            focus:border-blue-500
                          "
                      />
                    </div>
                  </div>

                  {/* ========================================
                        CATEGORY
                    ======================================== */}

                  <div className="mb-4">
                    <label
                      className="
                          block
                          text-[11px]
                          font-medium
                          text-slate-600
                          mb-1.5
                        "
                    >
                      Subject Category
                    </label>

                    <div className="relative">
                      <select aria-label="Subject category"
                        value={subject.category}
                        onChange={(event) =>
                          updateSubject(
                            subject.id,
                            "category",
                            event.target.value,
                          )
                        }
                        className="
                            appearance-none
                            w-full
                            h-10
                            px-3
                            pr-9
                            rounded-lg
                            border
                            border-slate-300
                            bg-white
                            text-[13px]
                            outline-none
                            focus:border-blue-500
                            cursor-pointer
                          "
                      >
                        <option value="THEORY">Theory</option>

                        <option value="PRACTICAL">Practical</option>
                      </select>

                      <ChevronDown
                        size={16}
                        className="
                            absolute
                            right-3
                            top-1/2
                            -translate-y-1/2
                            text-slate-400
                            pointer-events-none
                          "
                      />
                    </div>
                  </div>

                  {/* ========================================
                        THEORY
                    ======================================== */}

                  <div
                    className="
                        border
                        border-slate-200
                        rounded-xl
                        p-3
                        bg-white
                      "
                  >
                    {subject.category === "PRACTICAL" ? (
                      <div className="mb-3">
                        <p
                          className="
                              text-[12px]
                              font-semibold
                              text-[#142970]
                            "
                        >
                          Theory Part
                        </p>

                        <p
                          className="
                              text-[10px]
                              text-slate-400
                              mt-0.5
                            "
                        >
                          Enter theory attendance
                        </p>
                      </div>
                    ) : null}

                    <div
                      className="
                          grid
                          grid-cols-2
                          gap-3
                        "
                    >
                      <div>
                        <label
                          className="
                              block
                              text-[11px]
                              font-medium
                              text-slate-600
                              mb-1.5
                            "
                        >
                          Classes Held
                        </label>

                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={subject.theoryClassesHeld}
                          onChange={(event) =>
                            updateSubject(
                              subject.id,
                              "theoryClassesHeld",
                              event.target.value,
                            )
                          }
                          placeholder="0"
                          className="
                              w-full
                              h-10
                              px-3
                              rounded-lg
                              border
                              border-slate-300
                              bg-white
                              text-[13px]
                              outline-none
                              focus:border-blue-500
                            "
                        />
                      </div>

                      <div>
                        <label
                          className="
                              block
                              text-[11px]
                              font-medium
                              text-slate-600
                              mb-1.5
                            "
                        >
                          Classes Attended
                        </label>

                        <input
                          type="number"
                          min="0"
                          max={subject.theoryClassesHeld || undefined}
                          step="1"
                          value={subject.theoryClassesAttended}
                          onChange={(event) =>
                            updateSubject(
                              subject.id,
                              "theoryClassesAttended",
                              event.target.value,
                            )
                          }
                          placeholder="0"
                          className="
                              w-full
                              h-10
                              px-3
                              rounded-lg
                              border
                              border-slate-300
                              bg-white
                              text-[13px]
                              outline-none
                              focus:border-blue-500
                            "
                        />
                      </div>
                    </div>

                    {/* THEORY PERCENTAGE */}

                    <div
                      className="
                          mt-3
                          text-right
                        "
                    >
                      <span
                        className="
                            text-[11px]
                            text-slate-400
                          "
                      >
                        Theory Attendance:{" "}
                      </span>

                      <span
                        className="
                            text-[11px]
                            font-semibold
                            text-blue-600
                          "
                      >
                        {totals.theoryPercentage.toFixed(2)}%
                      </span>
                    </div>
                  </div>

                  {/* ========================================
                        PRACTICAL
                    ======================================== */}

                  {subject.category === "PRACTICAL" && (
                    <>
                      <div
                        className="
                            border
                            border-slate-200
                            rounded-xl
                            p-3
                            bg-white
                            mt-3
                          "
                      >
                        <div className="mb-3">
                          <p
                            className="
                                text-[12px]
                                font-semibold
                                text-[#142970]
                              "
                          >
                            Practical Part
                          </p>

                          <p
                            className="
                                text-[10px]
                                text-slate-400
                                mt-0.5
                              "
                          >
                            Enter practical attendance
                          </p>
                        </div>

                        <div
                          className="
                              grid
                              grid-cols-2
                              gap-3
                            "
                        >
                          <div>
                            <label
                              className="
                                  block
                                  text-[11px]
                                  font-medium
                                  text-slate-600
                                  mb-1.5
                                "
                            >
                              Classes Held
                            </label>

                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={subject.practicalClassesHeld}
                              onChange={(event) =>
                                updateSubject(
                                  subject.id,
                                  "practicalClassesHeld",
                                  event.target.value,
                                )
                              }
                              placeholder="0"
                              className="
                                  w-full
                                  h-10
                                  px-3
                                  rounded-lg
                                  border
                                  border-slate-300
                                  bg-white
                                  text-[13px]
                                  outline-none
                                  focus:border-blue-500
                                "
                            />
                          </div>

                          <div>
                            <label
                              className="
                                  block
                                  text-[11px]
                                  font-medium
                                  text-slate-600
                                  mb-1.5
                                "
                            >
                              Classes Attended
                            </label>

                            <input
                              type="number"
                              min="0"
                              max={subject.practicalClassesHeld || undefined}
                              step="1"
                              value={subject.practicalClassesAttended}
                              onChange={(event) =>
                                updateSubject(
                                  subject.id,
                                  "practicalClassesAttended",
                                  event.target.value,
                                )
                              }
                              placeholder="0"
                              className="
                                  w-full
                                  h-10
                                  px-3
                                  rounded-lg
                                  border
                                  border-slate-300
                                  bg-white
                                  text-[13px]
                                  outline-none
                                  focus:border-blue-500
                                "
                            />
                          </div>
                        </div>

                        {/* PRACTICAL PERCENTAGE */}

                        <div
                          className="
                              mt-3
                              text-right
                            "
                        >
                          <span
                            className="
                                text-[11px]
                                text-slate-400
                              "
                          >
                            Practical Attendance:{" "}
                          </span>

                          <span
                            className="
                                text-[11px]
                                font-semibold
                                text-blue-600
                              "
                          >
                            {totals.practicalPercentage.toFixed(2)}%
                          </span>
                        </div>
                      </div>

                      {/* ======================================
                            COMBINED RESULT
                        ====================================== */}

                      <div
                        className="
                            mt-3
                            rounded-xl
                            border
                            border-blue-100
                            bg-blue-50/50
                            px-4
                            py-3
                          "
                      >
                        <div
                          className="
                              flex
                              items-center
                              justify-between
                              mb-3
                            "
                        >
                          <div>
                            <p
                              className="
                                  text-[12px]
                                  font-semibold
                                  text-[#142970]
                                "
                            >
                              Combined Attendance
                            </p>

                            <p
                              className="
                                  text-[10px]
                                  text-slate-400
                                  mt-0.5
                                "
                            >
                              Theory + Practical
                            </p>
                          </div>

                          <span
                            className="
                                text-[15px]
                                font-bold
                                text-blue-600
                              "
                          >
                            {totals.combinedPercentage.toFixed(2)}%
                          </span>
                        </div>

                        <div
                          className="
                              grid
                              grid-cols-2
                              gap-3
                            "
                        >
                          <div>
                            <p
                              className="
                                  text-[10px]
                                  text-slate-400
                                "
                            >
                              Total Classes Held
                            </p>

                            <p
                              className="
                                  text-[13px]
                                  font-semibold
                                  text-[#142970]
                                  mt-1
                                "
                            >
                              {totals.totalHeld}
                            </p>
                          </div>

                          <div>
                            <p
                              className="
                                  text-[10px]
                                  text-slate-400
                                "
                            >
                              Total Classes Attended
                            </p>

                            <p
                              className="
                                  text-[13px]
                                  font-semibold
                                  text-[#142970]
                                  mt-1
                                "
                            >
                              {totals.totalAttended}
                            </p>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* ========================================
                        THEORY FINAL PERCENTAGE
                    ======================================== */}

                  {subject.category === "THEORY" && (
                    <div
                      className="
                          mt-3
                          text-right
                        "
                    >
                      <span
                        className="
                            text-[11px]
                            text-slate-400
                          "
                      >
                        Attendance:{" "}
                      </span>

                      <span
                        className="
                            text-[11px]
                            font-semibold
                            text-blue-600
                          "
                      >
                        {totals.combinedPercentage.toFixed(2)}%
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ==================================================
              ADD SUBJECT
          ================================================== */}

          <button
            type="button"
            disabled={saving}
            onClick={addSubject}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-blue-300 text-xs font-medium text-blue-600 transition hover:bg-blue-50 disabled:opacity-50"
          >
            <Plus size={15} />
            Add Subject
          </button>
        </div>

        {/* ====================================================
            FOOTER
        ==================================================== */}

        <div
          className="shrink-0 border-t border-slate-200 bg-white px-4 py-4 sm:px-6"
        >
          <div
            className="mb-4 grid grid-cols-3 gap-2 sm:gap-4"
          >
            <div>
              <p className="text-[10px] leading-relaxed text-slate-400 sm:text-xs">Classes Held</p>

              <p
                className="mt-1 text-sm font-semibold text-[#142970] sm:text-base"
              >
                {summary.classesHeld}
              </p>
            </div>

            <div>
              <p className="text-[10px] leading-relaxed text-slate-400 sm:text-xs">Classes Attended</p>

              <p
                className="mt-1 text-sm font-semibold text-[#142970] sm:text-base"
              >
                {summary.classesAttended}
              </p>
            </div>

            <div>
              <p className="text-[10px] leading-relaxed text-slate-400 sm:text-xs">Overall Attendance</p>

              <p
                className="mt-1 text-sm font-semibold text-blue-600 sm:text-base"
              >
                {summary.percentage.toFixed(2)}%
              </p>
            </div>
          </div>

          {/* BUTTONS */}

          <div
            className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
          >
            <button aria-label="Close dialog"
              type="button"
              disabled={saving}
              onClick={onClose}
              className="min-h-11 w-full rounded-lg border border-slate-300 px-4 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <Save size={15} />

              {saving ? "Saving..." : "Save Attendance"}
            </button>
          </div>
        </div>
      </div>

      {/* PDF picker dialog */}
      {showPdfDialog && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close PDF upload dialog"
            className="absolute inset-0 bg-slate-900/40"
            onClick={() => setShowPdfDialog(false)}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="attendance-pdf-title"
            className="relative z-10 w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3
                  id="attendance-pdf-title"
                  className="text-base font-semibold text-[#142970]"
                >
                  Upload PDF
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Choose a PDF file from your device.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPdfDialog(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                setPdfError("");
                setSelectedPdf(null);

                if (!file) return;

                const isPdf =
                  file.type === "application/pdf" ||
                  file.name.toLowerCase().endsWith(".pdf");

                if (!isPdf) {
                  setPdfError("Please select a PDF file.");
                  event.target.value = "";
                  return;
                }

                setSelectedPdf(file);
              }}
              className="block w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-medium file:text-blue-700 hover:file:bg-blue-100"
            />

            {selectedPdf && (
              <p className="mt-2 break-all text-xs text-slate-600">
                Selected: {selectedPdf.name}
              </p>
            )}

            {pdfError && (
              <p role="alert" className="mt-2 text-xs text-red-600">
                {pdfError}
              </p>
            )}

            {uploadedPdfName && !selectedPdf && (
              <p className="mt-2 text-xs text-emerald-700">
                Selected PDF: {uploadedPdfName}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPdfDialog(false);
                  setSelectedPdf(null);
                  setPdfError("");
                }}
                className="h-9 rounded-lg border border-slate-300 px-4 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedPdf || uploadingPdf}
                onClick={async () => {
                  if (!selectedPdf) {
                    setPdfError("Choose a PDF file before clicking Upload.");
                    return;
                  }

                  try {
                    setUploadingPdf(true);
                    setPdfError("");
                    const result = await importAttendancePdf(semester, selectedPdf);
                    const importedSubjects = result?.data?.subjects || result?.subjects;
                    if (!Array.isArray(importedSubjects) || importedSubjects.length === 0) {
                      throw new Error("No attendance subjects were found in this PDF.");
                    }
                    const sanitizedSubjects = importedSubjects.map((subject) => {
                      const held = Number(subject.classesHeld);
                      const attended = Number(subject.classesAttended);

                      if (
                        !Number.isFinite(held) ||
                        !Number.isFinite(attended) ||
                        held < 0 ||
                        attended < 0 ||
                        attended > held
                      ) {
                        throw new Error(
                          `Invalid attendance values found for ${subject.subjectName || "a subject"} in the PDF.`,
                        );
                      }

                      return {
                        subjectName: subject.subjectName,
                        courseCode: subject.courseCode || "",
                        credits: 0,
                        category: "THEORY",
                        classesHeld: held,
                        classesAttended: attended,
                      };
                    });

                    // Reuse the existing save callback so the established
                    // persistence and refresh workflow remains unchanged.
                    await onSave(sanitizedSubjects);
                    setUploadedPdfName(selectedPdf.name);
                    setShowPdfDialog(false);
                    setSelectedPdf(null);
                  } catch (err) {
                    setPdfError(err?.response?.data?.message || err?.message || "Failed to import attendance PDF.");
                  } finally {
                    setUploadingPdf(false);
                  }
                }}
                className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploadingPdf ? "Uploading..." : "Upload"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceEntryModal;
