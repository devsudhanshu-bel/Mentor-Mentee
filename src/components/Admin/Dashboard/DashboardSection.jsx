import { Link } from "react-router-dom";

// A titled group of dashboard cards, with an optional link on the right.
const DashboardSection = ({ id, title, linkTo, linkText, children }) => (
  <section aria-labelledby={id} className="space-y-3">
    <div className="flex items-center justify-between gap-3 px-1">
      <h2 id={id} className="text-base font-bold text-slate-900 sm:text-lg">{title}</h2>
      {linkTo && (
        <Link to={linkTo} className="shrink-0 text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline">
          {linkText}
        </Link>
      )}
    </div>
    {children}
  </section>
);

export default DashboardSection;
