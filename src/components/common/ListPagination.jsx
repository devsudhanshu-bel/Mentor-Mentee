import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// Compact client-side pagination for long admin lists.
// Shows "Showing a–b of n", prev/next and a short window of page numbers.

const getPageWindow = (current, total) => {
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const result = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) result.push("gap-" + page);
    result.push(page);
  });
  return result;
};

const ListPagination = ({
  totalItems = 0,
  currentPage = 1,
  pageSize = 24,
  onPageChange,
  label = "items",
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(Math.max(1, currentPage), totalPages);
  const start = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  const go = (target) => {
    if (target >= 1 && target <= totalPages && target !== page) {
      onPageChange?.(target);
    }
  };

  const arrowClass =
    "flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
      <span>
        Showing <strong>{start}</strong>–<strong>{end}</strong> of{" "}
        <strong>{totalItems}</strong> {label}
      </span>

      {totalPages > 1 && (
        <nav aria-label={`${label} pagination`} className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => go(page - 1)}
            className={arrowClass}
          >
            <ChevronLeft size={16} />
          </button>

          {getPageWindow(page, totalPages).map((item) =>
            typeof item === "string" ? (
              <span key={item} className="px-1 text-slate-400">
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-label={`Page ${item}`}
                aria-current={item === page ? "page" : undefined}
                onClick={() => go(item)}
                className={`h-9 min-w-9 rounded-lg border px-2 text-sm font-medium transition ${
                  item === page
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item}
              </button>
            ),
          )}

          <button
            type="button"
            aria-label="Next page"
            disabled={page === totalPages}
            onClick={() => go(page + 1)}
            className={arrowClass}
          >
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
};

export default ListPagination;
