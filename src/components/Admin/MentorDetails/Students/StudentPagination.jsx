import React from "react";
import {
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const StudentPagination = ({
  currentPage = 1,
  totalPages = 1,
  onPageChange,
}) => {
  const pageCount = Math.max(1, totalPages);
  const activePage = Math.min(
    pageCount,
    Math.max(1, currentPage)
  );

  const changePage = (page) => {
    if (
      page >= 1 &&
      page <= pageCount &&
      page !== activePage
    ) {
      onPageChange?.(page);
    }
  };

  const pages = Array.from(
    { length: pageCount },
    (_, index) => index + 1
  );

  const arrowClass =
    "flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 transition hover:bg-slate-100";

  return (
    <nav
      aria-label="Assigned student pagination"
      className="flex flex-wrap items-center gap-1"
    >
      <button
        type="button"
        aria-label="Previous page"
        disabled={activePage === 1}
        onClick={() => changePage(activePage - 1)}
        className={arrowClass}
        style={{
          opacity: activePage === 1 ? 0.4 : 1,
          cursor: activePage === 1
            ? "not-allowed"
            : "pointer",
        }}
      >
        <ChevronLeft size={15} />
      </button>

      {pages.map((page) => (
        <button
          key={page}
          type="button"
          aria-label={`Page ${page}`}
          aria-current={
            page === activePage ? "page" : undefined
          }
          onClick={() => changePage(page)}
          className={
            page === activePage
              ? "flex h-8 min-w-[32px] items-center justify-center rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white"
              : "flex h-8 min-w-[32px] items-center justify-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          }
        >
          {page}
        </button>
      ))}

      <button
        type="button"
        aria-label="Next page"
        disabled={activePage === pageCount}
        onClick={() => changePage(activePage + 1)}
        className={arrowClass}
        style={{
          opacity: activePage === pageCount ? 0.4 : 1,
          cursor: activePage === pageCount
            ? "not-allowed"
            : "pointer",
        }}
      >
        <ChevronRight size={15} />
      </button>
    </nav>
  );
};

export default StudentPagination;
