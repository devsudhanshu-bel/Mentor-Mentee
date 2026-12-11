import toast from "react-hot-toast";

/**
 * Non-blocking replacements for window.alert / window.confirm.
 * <Toaster/> and <ConfirmDialogHost/> are mounted once in main.jsx.
 */

export const notifySuccess = (message) => toast.success(String(message));

export const notifyError = (message) => toast.error(String(message));

export const notifyInfo = (message) => toast(String(message));

// ---------------------------------------------------------
// Promise-based confirm dialog
// ---------------------------------------------------------

let confirmListener = null;

export const registerConfirmListener = (listener) => {
  confirmListener = listener;
  return () => {
    if (confirmListener === listener) confirmListener = null;
  };
};

/**
 * Resolves true when the user confirms, false otherwise.
 * Falls back to window.confirm if the host is not mounted.
 */
export const confirmDialog = (message, options = {}) => {
  if (!confirmListener) {
    return Promise.resolve(window.confirm(message));
  }

  return new Promise((resolve) => {
    confirmListener({ message, ...options, resolve });
  });
};
