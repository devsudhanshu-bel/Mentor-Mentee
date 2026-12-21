import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import ErrorBoundary from "./components/common/ErrorBoundary";
import ConfirmDialogHost from "./components/common/ConfirmDialogHost";
import { Toaster } from "react-hot-toast";
import "./index.css";
import "./student.css";

// A profile photo whose file is missing renders as a broken image and prints
// its alt text (usually the person's name) across the avatar circle. Hide such
// images so the avatar's own background or initials show instead.
document.addEventListener(
  "error",
  (event) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.src.includes("/uploads/")) {
      target.style.visibility = "hidden";
    }
  },
  true
);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      <ConfirmDialogHost />
    </ErrorBoundary>
  </React.StrictMode>
);