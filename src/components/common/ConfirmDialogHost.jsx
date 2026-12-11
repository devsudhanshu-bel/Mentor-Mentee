import { useEffect, useRef, useState } from "react";
import { registerConfirmListener } from "../../utils/notify";

/**
 * Renders the dialog requested through confirmDialog().
 * Mounted once in main.jsx.
 */
const ConfirmDialogHost = () => {
  const [request, setRequest] = useState(null);
  const confirmButtonRef = useRef(null);

  useEffect(() => registerConfirmListener(setRequest), []);

  useEffect(() => {
    if (!request) return undefined;

    confirmButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") close(false);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  if (!request) return null;

  function close(result) {
    request.resolve(result);
    setRequest(null);
  }

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/40 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close(false);
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2
          id="confirm-dialog-title"
          className="text-base font-semibold text-slate-900"
        >
          {request.title || "Please confirm"}
        </h2>

        <p
          id="confirm-dialog-message"
          className="mt-2 whitespace-pre-line text-sm text-slate-600"
        >
          {request.message}
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => close(false)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {request.cancelLabel || "Cancel"}
          </button>

          <button
            ref={confirmButtonRef}
            type="button"
            onClick={() => close(true)}
            className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            {request.confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialogHost;
