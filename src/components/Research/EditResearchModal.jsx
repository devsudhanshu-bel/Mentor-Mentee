import React, { useEffect, useRef, useState } from "react";

import {
  X,
  UploadCloud,
  Loader2,
  AlertCircle,
  RotateCcw,
  FileCheck2,
} from "lucide-react";

import { MAX_DOCUMENT_UPLOAD_BYTES } from "../../utils/uploadLimits";

const MAX_FILE_SIZE = MAX_DOCUMENT_UPLOAD_BYTES;
const MIN_RESEARCH_NAME_LENGTH = 5;
const MAX_RESEARCH_NAME_LENGTH = 100;
const MIN_RESEARCH_DESCRIPTION_LENGTH = 20;
const MAX_RESEARCH_DESCRIPTION_LENGTH = 500;

const ALLOWED_EXTENSIONS = [".pdf", ".doc", ".docx", ".ppt", ".pptx"];

const getExtension = (fileName = "") => {
  const lastDot = fileName.lastIndexOf(".");
  return lastDot >= 0 ? fileName.substring(lastDot).toLowerCase() : "";
};

const getDocumentName = (research) =>
  research?.documentName ?? research?.fileName ?? research?.title ?? "";

const getBackendError = (error) => {
  const data = error?.response?.data;

  console.error("Research update failed:", {
    status: error?.response?.status,
    response: data,
    message: error?.message,
  });

  if (Array.isArray(data?.errors)) {
    return data.errors
      .map((item) => item.message || item.msg || String(item))
      .join(" ");
  }

  if (Array.isArray(data?.issues)) {
    return data.issues
      .map((item) => {
        const path = Array.isArray(item.path) ? item.path.join(".") : "";
        return path ? `${path}: ${item.message}` : item.message;
      })
      .join(" ");
  }

  if (typeof data?.message === "string") return data.message;
  if (typeof data?.error === "string") return data.error;

  if (typeof error?.message === "string") {
    return error.message;
  }

  return "Unable to resubmit research. Please try again.";
};

const EditResearchModal = ({
  isOpen,
  onClose,
  onSuccess,
  onSave,
  research,
}) => {
  const fileInputRef = useRef(null);

  const [documentName, setDocumentName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // LOAD EXISTING DOCUMENT
  useEffect(() => {
    if (!isOpen || !research) return;

    setDocumentName(getDocumentName(research));
    setDescription(research.description ?? "");
    setSelectedFile(null);
    setErrorMessage("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, [isOpen, research]);

  const handleClose = () => {
    if (isSaving) return;

    setErrorMessage("");
    setSelectedFile(null);
    onClose?.();
  };

  // FILE VALIDATION
  const validateFile = (file) => {
    if (!file) {
      return "Please select the revised research file.";
    }

    if (file.size === 0) {
      return "The selected file is empty.";
    }

    if (file.size > MAX_FILE_SIZE) {
      return "File size must not exceed 10 MB.";
    }

    if (!ALLOWED_EXTENSIONS.includes(getExtension(file.name))) {
      return "Invalid format. Upload PDF, DOC, DOCX, PPT, or PPTX.";
    }

    return "";
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);

    if (validationError) {
      setSelectedFile(null);
      setErrorMessage(validationError);
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setErrorMessage("");
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();

    if (isSaving) return;

    const file = event.dataTransfer.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);

    if (validationError) {
      setSelectedFile(null);
      setErrorMessage(validationError);
      return;
    }

    setSelectedFile(file);
    setErrorMessage("");

    if (fileInputRef.current) {
      try {
        const transfer = new DataTransfer();
        transfer.items.add(file);
        fileInputRef.current.files = transfer.files;
      } catch {
        // File remains available in component state.
      }
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  // SAVE AND RESUBMIT
  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");

    if (!research?.id) {
      setErrorMessage("The existing research record has no valid ID.");
      return;
    }

    const trimmedName = documentName.trim();
    const trimmedDescription = description.trim();

    if (
      trimmedName.length < MIN_RESEARCH_NAME_LENGTH ||
      trimmedName.length > MAX_RESEARCH_NAME_LENGTH
    ) {
      setErrorMessage("Research name must be between 5 and 100 characters.");
      return;
    }

    const meaningfulDescriptionCharacters =
      trimmedDescription.match(/[\p{L}\p{N}]/gu) || [];

    if (
      trimmedDescription.length < MIN_RESEARCH_DESCRIPTION_LENGTH ||
      trimmedDescription.length > MAX_RESEARCH_DESCRIPTION_LENGTH ||
      meaningfulDescriptionCharacters.length < 10
    ) {
      setErrorMessage("Description must be meaningful and between 20 and 500 characters.");
      return;
    }

    const validationError = validateFile(selectedFile);

    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    if (typeof onSave !== "function") {
      setErrorMessage(
        "The research update action is not connected. Check the Research page integration."
      );
      return;
    }

    try {
      setIsSaving(true);

      await onSave({
        id: research.id,
        documentName: trimmedName,
        description: trimmedDescription,
        file: selectedFile,
      });

      // Close only after the update succeeds.
      onSuccess?.();
      onClose?.();
    } catch (error) {
      setErrorMessage(getBackendError(error));
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen || !research) return null;

  const mentorFeedback =
    research.mentorRemark ??
    research.reviewRemark ??
    research.reviewComments ??
    research.feedback;

  return (
    <div
      data-student-dialog className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-black/40 p-2 backdrop-blur-sm sm:p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-research-title"
        className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full min-w-0 max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-2xl sm:max-h-[90dvh]"
      >
        {/* HEADER */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
          <div>
            <h2
              id="edit-research-title"
              className="break-words text-base font-semibold text-slate-800"
            >
              Edit / Replace Research
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Update your document and resubmit it for mentor review.
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={isSaving}
            aria-label="Close edit research modal"
            className="shrink-0 rounded-md p-1.5 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
            {/* MENTOR FEEDBACK */}
            {mentorFeedback && (
              <div className="rounded-lg border border-orange-200 bg-orange-50 p-3">
                <p className="text-xs font-semibold text-orange-800">
                  Mentor&apos;s Feedback
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-5 text-orange-900">
                  {mentorFeedback}
                </p>
              </div>
            )}

            {/* ERROR */}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3"
              >
                <AlertCircle
                  size={17}
                  className="mt-0.5 shrink-0 text-red-600"
                />
                <p className="text-xs leading-5 text-red-600">
                  {errorMessage}
                </p>
              </div>
            )}

            {/* RESEARCH NAME */}
            <div>
              <label
                htmlFor="research-document-name"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Research Name <span className="text-red-500">*</span>
              </label>

              <input
                id="research-document-name"
                type="text"
                value={documentName}
                onChange={(event) => setDocumentName(event.target.value)}
                disabled={isSaving}
                minLength={MIN_RESEARCH_NAME_LENGTH}
                maxLength={MAX_RESEARCH_NAME_LENGTH}
                required
                placeholder="Enter research name"
                className="h-10 w-full min-w-0 rounded-md border border-slate-300 px-3 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
              <p className="mt-1 text-right text-xs text-slate-400">
                {documentName.trim().length}/100 characters (minimum 5).
              </p>
            </div>

            {/* DESCRIPTION */}
            <div>
              <label
                htmlFor="research-description"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Description
              </label>

              <textarea
                id="research-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={isSaving}
                rows={3}
                minLength={MIN_RESEARCH_DESCRIPTION_LENGTH}
                maxLength={MAX_RESEARCH_DESCRIPTION_LENGTH}
                required
                placeholder="Describe the changes made to your research..."
                className="w-full min-w-0 resize-y rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
              />
              <p className="mt-1 text-right text-xs text-slate-400">
                {description.trim().length}/500 characters (minimum 20).
              </p>
            </div>

            {/* REVISED FILE */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Revised Research File <span className="text-red-500">*</span>
              </label>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx"
                onChange={handleFileChange}
                disabled={isSaving}
                className="hidden"
              />

              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onDrop={handleDrop}
                onClick={() => {
                  if (!isSaving) fileInputRef.current?.click();
                }}
                className={`cursor-pointer rounded-lg border-2 border-dashed border-blue-200 px-3 py-5 text-center transition hover:border-blue-400 hover:bg-blue-50/30 sm:px-5 sm:py-6 ${
                  isSaving ? "pointer-events-none opacity-60" : ""
                }`}
              >
                <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-blue-50">
                  {selectedFile ? (
                    <FileCheck2 size={22} className="text-green-600" />
                  ) : (
                    <UploadCloud size={22} className="text-blue-600" />
                  )}
                </div>

                {selectedFile ? (
                  <>
                    <p className="break-all text-sm font-medium text-slate-700">
                      {selectedFile.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {formatFileSize(selectedFile.size)}
                    </p>
                    <p className="mt-2 text-xs text-blue-600">
                      Click to replace with another file
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-medium text-slate-700">
                      Select your revised document
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Click to browse or drag and drop
                    </p>
                    <p className="mt-3 text-[11px] text-slate-400">
                      PDF, DOC, DOCX, PPT, PPTX · Maximum 10 MB
                    </p>
                  </>
                )}
              </div>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Your revised file will replace the existing file on the
                research record once the update succeeds.
              </p>
            </div>
          </div>

          {/* FOOTER */}
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:justify-end sm:px-5 sm:py-4">
            <button aria-label="Close dialog"
              type="button"
              onClick={handleClose}
              disabled={isSaving}
              className="h-10 w-full rounded-md border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 sm:w-auto"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isSaving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Resubmitting...
                </>
              ) : (
                <>
                  <RotateCcw size={14} />
                  Save &amp; Resubmit
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditResearchModal;
