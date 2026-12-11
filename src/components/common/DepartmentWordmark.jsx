// Self-hosted (no Google Fonts request): Playfair Display, variable weight.
// Only the Latin subset is downloaded by the browser (unicode-range).
import "@fontsource-variable/playfair-display";

/**
 * Department name shown next to the logo in every sidebar
 * (mentor, admin and student), so the three stay identical.
 */
const DepartmentWordmark = ({ className = "" }) => (
  <div
    className={`flex min-w-0 flex-col leading-none ${className}`}
    aria-label="Department of Artificial Intelligence and Data Science Engineering"
  >
    <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-amber-700">
      Department of
    </span>

    <span
      className="mt-1.5 text-[15px] font-bold leading-[1.15] tracking-[0.005em] text-[#13294b]"
      style={{ fontFamily: '"Playfair Display Variable", Georgia, "Times New Roman", serif' }}
    >
      AI &amp; Data Science
      <br />
      Engineering
    </span>

    <span aria-hidden="true" className="mt-2 h-[2px] w-8 rounded-full bg-gradient-to-r from-amber-500 to-amber-300" />
  </div>
);

export default DepartmentWordmark;
