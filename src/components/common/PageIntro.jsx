/** Page title and one line of help. Replaces the banner images on student pages. */
const PageIntro = ({ title, children }) => (
  <div className="pb-1 pt-1 sm:pt-2">
    <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-[28px]">{title}</h1>
    <p className="mt-1.5 max-w-[60ch] text-sm leading-6 text-fg-muted">{children}</p>
  </div>
);

export default PageIntro;
