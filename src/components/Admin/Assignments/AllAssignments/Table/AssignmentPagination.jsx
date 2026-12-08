import React from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

const AssignmentPagination = ({
  total = 0,
  currentPage = 1,
  page = 1,
  totalPages,
  pageSize,
  itemsPerPage,
  onPageChange,
}) => {
  const activePage = currentPage || page || 1;
  const limit = pageSize || itemsPerPage || 10;
  const pagesCount = Math.max(
    1,
    totalPages || Math.ceil(total / limit)
  );

  const start = total === 0 ? 0 : (activePage - 1) * limit + 1;
  const end = Math.min(activePage * limit, total);

  const getPages = () => {
    if (pagesCount <= 7) {
      return Array.from({ length: pagesCount }, (_, i) => i + 1);
    }

    const pages = [1];

    if (activePage > 3) {
      pages.push("left-ellipsis");
    }

    const first = Math.max(2, activePage - 1);
    const last = Math.min(pagesCount - 1, activePage + 1);

    for (let i = first; i <= last; i++) {
      pages.push(i);
    }

    if (activePage < pagesCount - 2) {
      pages.push("right-ellipsis");
    }

    pages.push(pagesCount);
    return pages;
  };

  const buttonClass =
    "flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 px-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-4">
      <p className="text-sm text-slate-600">
        Showing{" "}
        <strong className="font-semibold text-slate-700">
          {start}–{end}
        </strong>{" "}
        of{" "}
        <strong className="font-semibold text-slate-700">
          {total}
        </strong>{" "}
        assignments
      </p>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={activePage <= 1}
          aria-label="First page"
          title="First page"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-50"
        >
          <ChevronsLeft size={15} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(activePage - 1)}
          disabled={activePage <= 1}
          aria-label="Previous page"
          title="Previous page"
          className="flex h-9 min-w-[36px] items-center justify-center rounded-lg bg-blue-600 px-3 text-white"
        >
          <ChevronLeft size={15} />
        </button>

        {getPages().map((item) =>
          typeof item === "string" ? (
            <span
              key={item}
              className="flex h-8 min-w-5 shrink-0 items-center justify-center text-xs text-slate-400"
            >
              ...
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-label={`Page ${item}`}
              aria-current={activePage === item ? "page" : undefined}
              className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg px-2 text-xs font-semibold transition ${
                activePage === item
                  ? "bg-blue-600 text-white"
                  : "border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(activePage + 1)}
          disabled={activePage >= pagesCount}
          aria-label="Next page"
          title="Next page"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 disabled:opacity-50"
        >
          <ChevronRight size={15} />
        </button>

        <button
          type="button"
          onClick={() => onPageChange(pagesCount)}
          disabled={activePage >= pagesCount}
          aria-label="Last page"
          title="Last page"
          className={buttonClass}
        >
          <ChevronsRight size={15} />
        </button>
      </div>
    </div>
  );
};

export default AssignmentPagination;
