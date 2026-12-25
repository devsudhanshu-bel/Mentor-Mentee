import { useSearchParams } from "react-router-dom";

import MentorFollowUpPanel from "../../components/Admin/Insights/MentorFollowUpPanel";
import AdminPage from "../../components/layouts/AdminPage";

const WEEKS = 8;

const weekLabel = (week) =>
  week === 0 ? "This week" : week === 1 ? "Last week" : `${week} weeks ago`;

const MentorFollowUp = () => {
  const [params, setParams] = useSearchParams();
  const requested = Number(params.get("week"));
  const week = Number.isInteger(requested) && requested >= 0 && requested < WEEKS ? requested : 0;

  return (
    <AdminPage
      title="Mentor Follow-up"
      description="Mentors who haven't held a meeting in the chosen week. Select them to send a reminder."
      actions={
        <select
          aria-label="Week"
          value={week}
          onChange={(event) => setParams({ week: event.target.value }, { replace: true })}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          {Array.from({ length: WEEKS }, (_, i) => (
            <option key={i} value={i}>{weekLabel(i)}</option>
          ))}
        </select>
      }
    >
      <MentorFollowUpPanel key={week} week={week} />
    </AdminPage>
  );
};

export default MentorFollowUp;
