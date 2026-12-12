import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  FileText,
  Paperclip,
  X,
  XCircle,
} from "lucide-react";

import Sidebar from "../components/layouts/Sidebar";
import Header from "../components/layouts/Header";
import DateRangePicker from "../components/common/DateRangePicker";
import { formatDateRange } from "../utils/dateRange";
import authStorage from "../utils/storage";

const LEAVE_TYPES = [
  "Medical Leave",
  "Co-Curricular / Extra-Curricular Leave",
  "Personal Leave",
];

const MIN_DESCRIPTION_LENGTH = 50;
const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const getStorageKey = () => {
  try {
    const rawUser = authStorage.getItem("user");
    const user = rawUser ? JSON.parse(rawUser) : {};
    const identifier =
      user?.id ||
      user?.studentId ||
      user?.registerNumber ||
      user?.email ||
      "default";
    return `student_leave_intimations_${identifier}`;
  } catch {
    return "student_leave_intimations_default";
  }
};

const statusBadgeStyles = {
  Approved: {
    pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
  Pending: {
    pill: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Clock,
  },
  Rejected: {
    pill: "border-rose-200 bg-rose-50 text-rose-700",
    icon: XCircle,
  },
};

const LeaveIntimation = () => {
  const fileInputRef = useRef(null);

  const [leaveType, setLeaveType] = useState("Medical Leave");
  const [dateRange, setDateRange] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [supportingFile, setSupportingFile] = useState(null);
  const [formError, setFormError] = useState("");
  const [submittedNotice, setSubmittedNotice] = useState("");
  const [history, setHistory] = useState([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(getStorageKey());
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setHistory(parsed);
        }
      }
    } catch (error) {
      console.error("Failed to read leave intimation history:", error);
    }
  }, []);

  const persistHistory = (nextHistory) => {
    setHistory(nextHistory);
    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(nextHistory));
    } catch (error) {
      console.error("Failed to save leave intimation history:", error);
    }
  };

  const handleFileChange = (event) => {
    setFormError("");
    const file = event.target.files?.[0];
    if (!file) return;

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setFormError("Please upload a valid PDF file (.pdf) only.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_PDF_SIZE_BYTES) {
      setFormError("Supporting PDF file must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setSupportingFile(file);
  };

  const clearSupportingFile = () => {
    setSupportingFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormError("");
    setSubmittedNotice("");

    const trimmedSubject = subject.trim();
    const trimmedDescription = description.trim();

    if (!dateRange) {
      setFormError("Please select a date range for your leave.");
      return;
    }

    if (!trimmedSubject) {
      setFormError("Please enter a subject/reason for your leave.");
      return;
    }

    if (trimmedDescription.length < MIN_DESCRIPTION_LENGTH) {
      setFormError(
        `Please write a short paragraph description (at least ${MIN_DESCRIPTION_LENGTH} characters).`,
      );
      return;
    }

    const newEntry = {
      id: `${Date.now()}`,
      leaveType,
      title: trimmedSubject,
      dateRange: formatDateRange(dateRange),
      description: trimmedDescription,
      documentName: supportingFile ? supportingFile.name : "",
      status: "Pending",
      submittedAt: new Date().toISOString(),
    };

    persistHistory([newEntry, ...history]);

    setDateRange("");
    setSubject("");
    setDescription("");
    clearSupportingFile();
    setSubmittedNotice("Your leave intimation has been submitted.");
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-100">
      <Sidebar />

      <div className="ml-0 flex min-h-screen w-full min-w-0 flex-col lg:ml-[290px] lg:w-[calc(100%-290px)]">
        <Header />

        <main className="flex w-full min-w-0 flex-1 flex-col gap-4 px-3 py-4 sm:px-5 lg:px-6 2xl:px-8">
          {/* Card 1: Leave Intimation Form */}
          <section
            aria-labelledby="leave-intimation-heading"
            className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4">
              <h1
                id="leave-intimation-heading"
                className="text-lg font-bold text-slate-900 sm:text-xl">
                Leave Intimation
              </h1>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Apply for Leave
              </p>
            </div>

            {/* Leave Type Toggle Buttons */}
            <div
              role="group"
              aria-label="Select leave type"
              className="mb-5 flex flex-wrap items-center gap-2.5">
              {LEAVE_TYPES.map((type) => {
                const isSelected = leaveType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setLeaveType(type);
                      setFormError("");
                    }}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                      isSelected
                        ? "bg-blue-600 text-white shadow-sm shadow-blue-200"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}>
                    {type}
                  </button>
                );
              })}
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 sm:text-sm">
                {formError}
              </div>
            )}

            {submittedNotice && (
              <div
                role="status"
                className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 sm:text-sm">
                <CheckCircle2 size={16} className="shrink-0" />
                <span>{submittedNotice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Box 1: Date Range */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Select Date Range (From - To)
                </label>
                <div className="[&>div>div:last-child]:left-0 [&>div>div:last-child]:right-auto">
                  <DateRangePicker
                    value={dateRange}
                    onChange={(val) => {
                      setDateRange(val);
                      setFormError("");
                    }}
                    direction="future"
                    ariaLabel="Select Date Range"
                  />
                </div>
              </div>

              {/* Box 2: Subject / Reason (Single Line) */}
              <div>
                <label
                  htmlFor="leave-subject-input"
                  className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Subject / Reason
                </label>
                <input
                  id="leave-subject-input"
                  type="text"
                  value={subject}
                  onChange={(event) => {
                    setSubject(event.target.value);
                    setFormError("");
                  }}
                  placeholder="Enter Subject/Reasons"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Box 3: Detailed Description (Short Paragraph) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="leave-description-textarea"
                    className="block text-xs font-semibold text-slate-700">
                    Detailed Description
                  </label>
                  <span className="text-[11px] text-slate-400">
                    {description.trim().length} / {MIN_DESCRIPTION_LENGTH} min
                    characters
                  </span>
                </div>
                <textarea
                  id="leave-description-textarea"
                  rows={4}
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    setFormError("");
                  }}
                  placeholder="Write a short paragraph describing the reason and details of your leave..."
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {/* Supporting Document Upload (Optional PDF) + Submit Button */}
              <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <input
                    ref={fileInputRef}
                    id="leave-supporting-pdf"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleFileChange}
                    className="sr-only"
                  />

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600 transition hover:border-slate-300 sm:text-sm">
                    <label
                      htmlFor="leave-supporting-pdf"
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                      <Paperclip
                        size={16}
                        className="shrink-0 text-slate-500"
                      />
                      <span className="truncate">
                        {supportingFile
                          ? supportingFile.name
                          : "Upload SUPPORTING DOCUMENT (PDF) - Optional"}
                      </span>
                    </label>

                    {supportingFile && (
                      <button
                        type="button"
                        onClick={clearSupportingFile}
                        aria-label="Remove uploaded PDF"
                        className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700">
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.99]">
                  <span>Submit the Leave Intimation</span>
                </button>
              </div>
            </form>
          </section>

          {/* Card 2: Leave Intimation History */}
          <section
            aria-labelledby="leave-history-heading"
            className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2
                  id="leave-history-heading"
                  className="text-lg font-bold text-slate-900 sm:text-xl">
                  Leave Intimation History
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                  Track status of applied leave requests
                </p>
              </div>

              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                Total Leaves: {history.length}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="w-16 px-4 py-3">S.No</th>
                    <th className="w-60 px-4 py-3">Leave Type</th>
                    <th className="px-4 py-3">Title (Subject)</th>
                    <th className="w-52 px-4 py-3">Date Range</th>
                    <th className="w-32 px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {history.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-slate-500 sm:text-sm">
                        No leave intimations submitted yet.
                      </td>
                    </tr>
                  ) : (
                    history.map((item, index) => {
                      const badge =
                        statusBadgeStyles[item.status] ||
                        statusBadgeStyles.Pending;
                      const StatusIcon = badge.icon;

                      return (
                        <tr
                          key={item.id}
                          className="transition hover:bg-slate-50/80">
                          <td className="px-4 py-3.5 font-medium text-slate-600">
                            {index + 1}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                              <FileText size={13} />
                              {item.leaveType}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 font-medium text-slate-900">
                            <div>{item.title}</div>
                            {item.documentName && (
                              <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-normal text-slate-500">
                                <Paperclip size={11} />
                                {item.documentName}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-600">
                            {item.dateRange}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.pill}`}>
                              <StatusIcon size={12} />
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};

export default LeaveIntimation;
