import React, { useMemo } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { PieChart as PieChartIcon } from "lucide-react";

const GRADE_COLORS = {
  O: "#0B63F6",
  "A+": "#3B82F6",
  A: "#60A5FA",
  "A-": "#93C5FD",
  "B+": "#F59E0B",
  B: "#FBBF24",
  "B-": "#FCD34D",
  C: "#F59E0B",
  P: "#FB923C",
  F: "#EF4444",
};

const GradeDistribution = ({ semesterData = null }) => {
  const semester =
    semesterData?.semester ||
    semesterData?.data?.semester ||
    semesterData?.data ||
    semesterData;

  const subjects = semester?.subjects || semesterData?.subjects || [];

  const data = useMemo(() => {
    const counts = {};

    subjects.forEach((subject) => {
      const grade = String(subject?.grade || "").trim();
      if (!grade) return;
      counts[grade] = (counts[grade] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => ({
      name,
      value,
      color: GRADE_COLORS[name] || "#CBD5E1",
    }));
  }, [subjects]);

  return (
    <div className="h-full min-h-0 min-w-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex items-center gap-2">
        <PieChartIcon size={16} className="shrink-0 text-[#0B63F6]" />
        <h3 className="text-[14px] font-semibold text-[#0B3B8F]">
          Grade Distribution
        </h3>
      </div>

      {!data.length ? (
        <div className="flex h-[150px] items-center justify-center">
          <p className="text-[11px] text-slate-400">
            No grade data available
          </p>
        </div>
      ) : (
        <div className="flex h-[155px] min-w-0 items-center justify-between gap-3">
          <div className="h-[110px] w-[110px] shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  innerRadius={34}
                  outerRadius={52}
                  paddingAngle={1}
                  dataKey="value"
                  stroke="none"
                >
                  {data.map((entry, index) => (
                    <Cell
                      key={`${entry.name}-${index}`}
                      fill={entry.color}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {data.map((item) => (
              <div
                key={item.name}
                className="flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="truncate text-slate-600">
                    {item.name}
                  </span>
                </div>
                <span className="shrink-0 font-medium text-slate-700">
                  ({item.value})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default GradeDistribution;
