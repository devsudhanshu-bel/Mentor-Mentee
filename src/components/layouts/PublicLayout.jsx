import { Link } from "react-router-dom";

import logo from "../../assets/ai-department-logo.webp";

// Shown on the public pages and used in the Google sign-in settings.
export const CONTACT_EMAIL = "prajwal.s@btech.christuniversity.in";

const link =
  "rounded font-medium text-[#142970] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

/** Header and footer for pages anyone can open without signing in. */
const PublicLayout = ({ children }) => (
  <div className="flex min-h-screen flex-col bg-white text-slate-700">
    <header className="border-b border-slate-200">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
        <Link to="/about" className="flex min-w-0 items-center gap-3">
          <img src={logo} alt="" className="h-12 w-12 shrink-0 object-contain" />
          <span className="min-w-0">
            <span className="block font-bold text-[#142970]">Mentor-Mentee Portal</span>
            <span className="block text-xs text-slate-500">
              Department of AI &amp; Data Science Engineering, CHRIST University
            </span>
          </span>
        </Link>
        <Link
          to="/login"
          className="rounded-lg bg-[#142970] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#0f1f57] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
        >
          Sign in
        </Link>
      </div>
    </header>

    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-10 sm:py-14">{children}</main>

    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-6 gap-y-2 px-5 py-6 text-sm">
        <Link to="/about" className={link}>About</Link>
        <Link to="/privacy" className={link}>Privacy policy</Link>
        <a href={`mailto:${CONTACT_EMAIL}`} className={`${link} break-all`}>{CONTACT_EMAIL}</a>
      </div>
    </footer>
  </div>
);

export default PublicLayout;
