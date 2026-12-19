import React, { useMemo } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
} from "recharts";

const semesterNames = [
  "Sem I",
  "Sem II",
  "Sem III",
  "Sem IV",
  "Sem V",
  "Sem VI",
  "Sem VII",
  "Sem VIII",
];

const getSemesterNumber = (semester) =>
  Number(
    semester?.semesterNumber ?? semester?.semester ?? semester?.number ?? 0
  ) || 0;

const getSubjects = (semester) =>
  semester?.subjects || semester?.courses || [];

const calculateSGPA = (semester) => {
  const backendSGPA =
    semester?.sgpa ?? semester?.SGPA ?? semester?.gpa;

  if (
    backendSGPA !== null &&
    backendSGPA !== undefined &&
    backendSGPA !== ""
  ) {
    return Number(backendSGPA);
  }

  const subjects = getSubjects(semester);

  if (!Array.isArray(subjects) || !subjects.length) return null;

  let totalCredits = 0;
  let weightedPoints = 0;

  subjects.forEach((subject) => {
    const credits = Number(subject?.credits || 0);
    const gradePoint = Number(subject?.gradePoint || 0);

    if (credits > 0) {
      totalCredits += credits;
      weightedPoints += credits * gradePoint;
    }
  });

  if (totalCredits === 0) return null;

  return weightedPoints / totalCredits;
};

const SGPATrend = ({ academicData = null }) => {
  const semesters =
    academicData?.semesters || academicData?.data?.semesters || [];

  const data = useMemo(() => {
    if (!Array.isArray(semesters)) return [];

    return semesters
      .map((semester) => {
        const semesterNumber = getSemesterNumber(semester);

        if (semesterNumber < 1 || semesterNumber > 8) return null;
        if (semester?.hasRecord === false) return null;

        const sgpa = calculateSGPA(semester);
        if (sgpa === null || !Number.isFinite(sgpa)) return null;

        return {
          semester: semesterNames[semesterNumber - 1],
          semesterNumber,
          sgpa: Number(Number(sgpa).toFixed(2)),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.semesterNumber - b.semesterNumber);
  }, [semesters]);

  return (
    <div className="h-full min-h-0 min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <h3 className="mb-1 text-[14px] font-semibold text-[#0B3B8F]">
        SGPA Trend
      </h3>

      {data.length === 0 ? (
        <div className="flex h-[155px] items-center justify-center">
          <p className="text-[11px] text-slate-400">
            No SGPA data available yet.
          </p>
        </div>
      ) : (
        <div className="h-[155px] w-full min-w-0">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{
                top: 20,
                right: 12,
                left: -20,
                bottom: 0,
              }}
            >
              <CartesianGrid
                vertical={false}
                stroke="#EEF2F7"
              />

              <XAxis
                dataKey="semester"
                tick={{
                  fontSize: 10,
                  fill: "#64748B",
                }}
                tickLine={false}
                axisLine={false}
                interval={0}
              />

              <YAxis
                domain={[0, 4]} allowDataOverflow
                ticks={[0, 1, 2, 3, 4]}
                tick={{
                  fontSize: 9,
                  fill: "#94A3B8",
                }}
                tickLine={false}
                axisLine={false}
                width={28}
              />

              <Line
                type="monotone"
                dataKey="sgpa"
                stroke="#0B63F6"
                strokeWidth={2}
                dot={{
                  r: 3.5,
                  fill: "#0B63F6",
                  strokeWidth: 0,
                }}
                activeDot={{ r: 5 }}
              >
                <LabelList
                  dataKey="sgpa"
                  position="top"
                  offset={8}
                  formatter={(value) => Number(value).toFixed(2)}
                  style={{
                    fontSize: 10,
                    fill: "#0F172A",
                    fontWeight: 500,
                  }}
                />
              </Line>
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default SGPATrend;
