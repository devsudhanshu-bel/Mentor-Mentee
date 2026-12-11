import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const StudentPagination = ({
  currentPage = 1,
  totalStudents = 0,
  rowsPerPage = 8,
  onPageChange,
  onRowsPerPageChange,
  rowsPerPageOptions = [8, 12, 16, 24],
  showRowsPerPage = true,
}) => {
  const totalPages = Math.max(
    1,
    Math.ceil(totalStudents / rowsPerPage),
  );

  const safeCurrentPage = Math.min(
    Math.max(1, Number(currentPage) || 1),
    totalPages,
  );

  const startIndex =
    totalStudents === 0
      ? 0
      : (safeCurrentPage - 1) * rowsPerPage + 1;

  const endIndex = Math.min(
    safeCurrentPage * rowsPerPage,
    totalStudents,
  );

  const handlePageChange = (page) => {
    if (page < 1 || page > totalPages) return;
    onPageChange?.(page);
  };

  const handleRowsPerPageChange = (event) => {
    onRowsPerPageChange?.(Number(event.target.value));
  };

  const pageNumbers = Array.from(
    { length: totalPages },
    (_, index) => index + 1,
  );

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm md:flex-row md:items-center md:justify-between">
      <p className="text-[12px] text-slate-500">
        Showing{" "}
        <span className="font-semibold text-slate-700">
          {startIndex}
        </span>{" "}
        to{" "}
        <span className="font-semibold text-slate-700">
          {endIndex}
        </span>{" "}
        of{" "}
        <span className="font-semibold text-blue-600">
          {totalStudents}
        </span>{" "}
        students
      </p>

      <nav
        aria-label="Student pagination"
        className="flex items-center justify-center gap-1"
      >
        <button
          type="button"
          onClick={() => handlePageChange(safeCurrentPage - 1)}
          disabled={safeCurrentPage === 1}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-slate-500 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300"
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>

        {pageNumbers.map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => handlePageChange(page)}
            aria-label={`Go to page ${page}`}
            aria-current={safeCurrentPage === page ? "page" : undefined}
            className={`h-8 w-8 rounded-lg text-[12px] font-medium transition ${safeCurrentPage === page
                ? "bg-blue-600 font-semibold text-white"
                : "border border-slate-300 text-slate-600 hover:bg-slate-100"
              }`}
          >
            {page}
          </button>
        ))}

        <button
          type="button"
          onClick={() => handlePageChange(safeCurrentPage + 1)}
          disabled={safeCurrentPage === totalPages}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-slate-500 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300"
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>
      </nav>

      {showRowsPerPage ? (
        <div className="flex items-center gap-2">
          <label
            htmlFor="student-rows-per-page"
            className="text-[12px] text-slate-500"
          >
            Rows per page
          </label>

          <select
            id="student-rows-per-page"
            value={rowsPerPage}
            onChange={handleRowsPerPageChange}
            className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-[12px] text-slate-700 outline-none transition focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
          >
            {rowsPerPageOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <span className="text-center text-[12px] text-slate-500 md:text-right">
          {rowsPerPage} per page
        </span>
      )}
    </div>
  );
};

export default StudentPagination;