import React from "react";
import { UploadCloud } from "lucide-react";

const UploadPanel = ({
  title,
  prompt,
  description,
  buttonLabel = "Browse Files",
  formats,
  maxSize,
  onUploadClick,
  disabled = false,
  onDrop,
}) => {
  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    onDrop?.(event);
  };

  return (
    <section className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="mb-3 break-words text-base font-semibold text-slate-800 sm:mb-4 sm:text-lg">
        {title}
      </h2>
      <div
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className="flex min-h-[250px] min-w-0 flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 px-3 py-6 text-center transition hover:border-blue-400 hover:bg-slate-50 sm:min-h-[280px] sm:px-5 sm:py-8"
      >
        <div className="mb-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 sm:h-12 sm:w-12">
          <UploadCloud size={24} className="text-blue-600" strokeWidth={2} />
        </div>
        <h3 className="max-w-full break-words text-sm font-medium text-slate-700">
          {prompt}
        </h3>
        {description && (
          <p className="mt-1 max-w-full break-words text-xs leading-relaxed text-slate-500 sm:text-sm">
            {description}
          </p>
        )}
        <button
          type="button"
          onClick={onUploadClick}
          disabled={disabled}
          className="mt-4 flex h-10 w-full max-w-[180px] items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-blue-600 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
        >
          {buttonLabel}
        </button>
        <div className="mt-4 w-full space-y-1 text-center">
          {formats && <p className="break-words text-xs leading-relaxed text-slate-500">Supported formats: <span className="font-medium text-slate-600">{formats}</span></p>}
          {maxSize && <p className="text-xs text-slate-500">Maximum file size: <span className="font-medium text-slate-600">{maxSize}</span></p>}
        </div>
      </div>
    </section>
  );
};

export default UploadPanel;
