import React, { createContext, useContext, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import SearchableSelect from "../../../common/SearchableSelect";

// Shared by the Meetings tab and its pop-ups: the current mentor and the
// list of teachers with completed meetings (fetched once in MeetingsTab).
export const MentorSwitchContext = createContext({ mentorId: "", mentorOptions: [] });

// Open state for a pop-up that survives switching teacher:
// switching navigates to /admin/mentor/<id>?tab=meetings&open=<key>, and the pop-up
// with that key opens again on the new mentor's page.
export const useReopenableModal = (key) => {
  const [params, setParams] = useSearchParams();
  const [open, setOpenState] = useState(() => params.get("open") === key);

  const setOpen = (value) => {
    setOpenState(value);
    if (!value && params.get("open")) {
      const next = new URLSearchParams(params);
      next.delete("open");
      setParams(next, { replace: true });
    }
  };

  return [open, setOpen];
};

// Teacher dropdown. reopen = key of the pop-up to reopen after switching.
export const MentorSwitchSelect = ({ reopen = "", className = "", inputClassName }) => {
  const { mentorId, mentorOptions } = useContext(MentorSwitchContext);
  const navigate = useNavigate();

  if (!mentorOptions.length) return null;

  return (
    <SearchableSelect
      value={mentorId ?? ""}
      onChange={(id) => {
        if (!id || id === mentorId) return;
        navigate(`/admin/mentor/${id}?tab=meetings${reopen ? `&open=${reopen}` : ""}`);
      }}
      options={mentorOptions}
      placeholder="Select teacher"
      ariaLabel="Switch to another teacher with completed meetings"
      className={className}
      inputClassName={inputClassName}
    />
  );
};

// Students in a meetings list (optionally only those with completed meetings).
export const buildStudentOptions = (meetings, getStudentName, onlyStatuses = null, getStatus = null) => {
  const counts = new Map();
  (meetings || []).forEach((meeting) => {
    if (onlyStatuses && getStatus && !onlyStatuses.includes(getStatus(meeting))) return;
    const name = getStudentName(meeting);
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  });
  return [...counts.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ value: name, label: name, count: counts.get(name) }));
};
