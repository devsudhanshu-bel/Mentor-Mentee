import { useEffect, useState } from "react";
import { FileDown } from "lucide-react";

import { getMonthlyReport } from "../../../api/adminInsights.api";
import { generateMonthlyReport } from "../../../utils/generateMonthlyReport";

const currentMonth = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);

// The last 12 months, newest first.
const monthOptions = () => {
  const [year, month] = currentMonth().split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const date = new Date(Date.UTC(year, month - 1 - i, 1));
    return {
      value: date.toISOString().slice(0, 7),
      label: date.toLocaleDateString("en-IN", { timeZone: "UTC", month: "long", year: "numeric" }),
    };
  });
};

const MonthlyReportPanel = () => {
  const [options] = useState(monthOptions);
  const [month, setMonth] = useState(options[0].value);
  // Last finished request: { month, report, error }.
  const [result, setResult] = useState(null);
  const [working, setWorking] = useState(false);
  const [pdfError, setPdfError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getMonthlyReport(month)
      .then((report) => {
        if (!cancelled) setResult({ month, report, error: "" });
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            month,
            report: null,
            error: err?.response?.data?.message || "Unable to load this month's figures.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [month]);

  const current = result?.month === month ? result : null;
  const report = current?.report;
  const error = pdfError || current?.error;

  const download = async () => {
    setWorking(true);
    setPdfError("");
    try {
      await generateMonthlyReport(report);
    } catch (err) {
      console.error("Monthly report failed:", err);
      setPdfError("Unable to create the PDF. Please try again.");
    } finally {
      setWorking(false);
    }
  };

  const stats = report && [
    ["Meetings held", report.summary.meetingsHeld],
    ["Students met", report.summary.studentsMet],
    ["Mentors who held meetings", `${report.summary.mentorsWithMeetings} of ${report.summary.totalMentors}`],
    [
      "Student to mentor ratio",
      report.summary.studentsPerMentor === null ? "—" : `${report.summary.studentsPerMentor} : 1`,
    ],
  ];

  return (
    <section
      aria-labelledby="monthly-report-title"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="monthly-report-title" className="text-lg font-semibold text-slate-800">
            Monthly mentoring report
          </h2>
          <p className="text-sm text-slate-600">
            Meetings, mentor activity, workload and students who need attention.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Report month"
            value={month}
            onChange={(event) => {
              setMonth(event.target.value);
              setPdfError("");
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={download}
            disabled={working || !report}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <FileDown size={16} />
            {working ? "Preparing…" : "Download PDF"}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!current && <div aria-label="Loading report figures" className="mt-4 h-20 animate-pulse rounded-xl bg-slate-100" />}
      {stats && (
        <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 px-4 py-3">
              <dt className="text-xs text-slate-600">{label}</dt>
              <dd className="mt-1 text-xl font-bold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
};

export default MonthlyReportPanel;
