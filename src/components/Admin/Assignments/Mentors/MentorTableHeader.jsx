import React from "react";

const MentorTableHeader = () => {
  return (
    <thead className="bg-slate-50">
      <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {/* Mentor */}
        <th className="min-w-[230px] px-5 py-4">
          Mentor
        </th>

        {/* Capacity */}
        <th className="min-w-[150px] px-5 py-4">
          Capacity
        </th>

        {/* Action */}
        <th className="min-w-[130px] px-5 py-4">
          Action
        </th>
      </tr>
    </thead>
  );
};

export default MentorTableHeader;