import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const ROWS = 5;

// Dashboard card with the first few rows of a follow-up list. `load` must be
// a stable function that resolves to { total, rows: [{ id, to, title, detail }] }.
const FollowUpPreview = ({ icon: Icon, tone, title, description, load, linkTo, emptyText }) => {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  return (
    <div className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
          <Icon size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-semibold text-slate-800">{title}</h3>
          <p className="text-xs text-slate-600">{description}</p>
        </div>
        {data && <span className="text-2xl font-bold leading-none text-slate-900">{data.total}</span>}
      </div>

      <div className="mt-3 flex-1">
        {failed ? (
          <p role="alert" className="py-8 text-center text-sm text-red-700">Unable to load this list.</p>
        ) : !data ? (
          <div aria-label={`Loading ${title}`} className="h-56 animate-pulse rounded-xl bg-slate-100" />
        ) : data.rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-600">{emptyText}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.rows.slice(0, ROWS).map((row) => (
              <li key={row.id} className="py-2">
                <Link to={row.to} className="block truncate text-sm font-semibold text-slate-800 hover:text-blue-700 hover:underline">
                  {row.title}
                </Link>
                <p className="truncate text-xs text-slate-600">{row.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link
        to={linkTo}
        className="mt-3 rounded-lg border border-slate-200 px-4 py-2 text-center text-sm font-semibold text-blue-600 hover:bg-blue-50"
      >
        Open full list
      </Link>
    </div>
  );
};

export default FollowUpPreview;
