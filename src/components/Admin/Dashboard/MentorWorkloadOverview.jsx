import React from "react";
import { Link } from "react-router-dom";

import { Users, ClipboardCheck } from "lucide-react";

import profile from "../../../assets/profile.jpg";

const MentorWorkloadOverview = ({ mentors = [] }) => {
  return (
    <div className="h-full rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5">
      {/* ================= Header ================= */}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 sm:mb-5">
        <h2 className="text-[16px] font-semibold text-slate-800 sm:text-[18px]">
          Mentor Workload Overview
        </h2>

        <Link
          to="/admin/mentors"
          className="shrink-0 text-sm font-semibold text-blue-600 transition hover:text-blue-700"
        >
          View All
        </Link>
      </div>

      {/* ================= Mentor List ================= */}

      <div className="divide-y divide-slate-100">
        {mentors.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-400">
            No mentor workload data available.
          </div>
        ) : (
          mentors.map((mentor) => (
            <div
              key={mentor.id}
              className="flex items-center justify-between py-3"
            >
              {/* ================= Left ================= */}

              <div className="flex items-center gap-3 min-w-[240px]">
                <img
                  src={mentor.profileImage || profile}
                  alt={mentor.name}
                  className="w-10 h-10 rounded-full object-cover border border-slate-200"
                  onError={(event) => {
                    event.currentTarget.src = profile;
                  }}
                />

                <div>
                  <h3 className="text-[13px] font-semibold text-slate-800">
                    {mentor.name}
                  </h3>

                  <p className="text-[11px] text-slate-500">
                    {mentor.designation || "Faculty Mentor"}
                  </p>
                </div>
              </div>

              {/* ================= Metrics ================= */}

              <div className="flex items-center gap-8 flex-1 justify-center">
                {/* Students */}

                <div className="flex items-center gap-2">
                  <Users size={16} className="text-blue-600" />

                  <span className="text-[15px] font-bold text-slate-800">
                    {mentor.students}
                  </span>

                  <span className="text-[11px] text-slate-500">Students</span>
                </div>

                {/* Pending transfers */}

                <div className="flex items-center gap-2">
                  <ClipboardCheck size={16} className="text-orange-500" />

                  <span className="text-[15px] font-bold text-slate-800">
                    {mentor.pendingTransfers}
                  </span>

                  <span className="text-[11px] text-slate-500">
                    Pending transfers
                  </span>
                </div>
              </div>

              {/* ================= Status ================= */}

              <div className="min-w-[100px] flex justify-end">
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                    mentor.status === "High"
                      ? "bg-red-100 text-red-700"
                      : mentor.status === "Medium"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {mentor.status}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default MentorWorkloadOverview;
