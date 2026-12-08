import React from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

const StudentPagination = ({
  total = 0,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
}) => {
  const start = total === 0 ? 0 : (currentPage - 1) * 10 + 1;
  const end = Math.min(currentPage * 10, total);

  // Display a compact range instead of rendering every page button.
  const getPages = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [1];

    if (currentPage > 3) pages.push("left-ellipsis");

    const first = Math.max(2, currentPage - 1);
    const last = Math.min(totalPages - 1, currentPage + 1);

    for (let page = first; page <= last; page++) {
      pages.push(page);
    }

    if (currentPage < totalPages - 2) pages.push("right-ellipsis");

    pages.push(totalPages);

    return pages;
  };

  const pages = getPages();

  const buttonClass =
    "flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 px-2 text-xs font-semibold transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex min-w-0 flex-col gap-2 border-t border-slate-200 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
      <p className="text-[11px] text-slate-500">
        Showing <strong>{start}–{end}</strong> of{" "}
        <strong>{total}</strong> student{total !== 1 ? "s" : ""}
      </p>

      <div className="flex items-center justify-end gap-1">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={currentPage <= 1}
          aria-label="First page"
          title="First page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronsLeft size={15} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          aria-label="Previous page"
          title="Previous page"
          className={buttonClass}
        >
          <ChevronLeft size={15} />
        </button>

        {pages.map((page) =>
          typeof page === "string" ? (
            <span
              key={page}
              className="flex h-8 min-w-5 shrink-0 items-center justify-center text-xs text-slate-400"
            >
              ...
            </span>
          ) : (
            <button
              key={page}
              type="button"
              onClick={() => onPageChange(page)}
              aria-label={`Page ${page}`}
              aria-current={currentPage === page ? "page" : undefined}
              className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg px-2 text-xs font-semibold transition ${
                currentPage === page
                  ? "bg-blue-600 text-white"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {page}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          aria-label="Next page"
          title="Next page"
          className={buttonClass}
        >
          <ChevronRight size={15} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={currentPage >= totalPages}
          aria-label="Last page"
          title="Last page"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronsRight size={15} />
        </button>
      </div>
    </div>
  );
};

export default StudentPagination;
