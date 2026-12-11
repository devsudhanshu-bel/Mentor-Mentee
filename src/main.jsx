import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import ErrorBoundary from "./components/common/ErrorBoundary";
import ConfirmDialogHost from "./components/common/ConfirmDialogHost";
import { Toaster } from "react-hot-toast";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
      <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
      <ConfirmDialogHost />
    </ErrorBoundary>
  </React.StrictMode>
);