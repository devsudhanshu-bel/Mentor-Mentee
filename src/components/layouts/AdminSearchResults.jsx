const AdminSearchResults = ({ query, groups, loading, error, onSelect }) => {
  let message = "";
  if (query.length < 2) message = "Type at least 2 characters to search.";
  else if (error) message = error;
  else if (loading) message = "Searching…";
  else if (groups.length === 0) message = `No mentors, students or meetings match “${query}”.`;

  return (
    <div className="absolute left-0 top-full z-50 mt-3 max-h-[70vh] w-full min-w-[260px] max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
      {message ? (
        <p role="status" className={`px-3 py-3 text-sm ${error ? "text-red-600" : "text-slate-500"}`}>
          {message}
        </p>
      ) : (
        groups.map(({ label, icon: Icon, items }) => (
          <section key={label} aria-label={label} className="py-1">
            <h3 className="px-3 pb-1 pt-2 text-xs font-semibold text-slate-500">{label}</h3>
            {items.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelect(item.to)}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-blue-50 focus:bg-blue-50 focus:outline-none"
              >
                <Icon size={17} className="shrink-0 text-blue-600" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-slate-800">{item.title}</span>
                  <span className="block truncate text-xs text-slate-500">{item.detail}</span>
                </span>
              </button>
            ))}
          </section>
        ))
      )}
    </div>
  );
};

export default AdminSearchResults;
