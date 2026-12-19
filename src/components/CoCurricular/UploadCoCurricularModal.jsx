import React, {
  useRef,
  useState,
} from "react";

import {
  X,
  UploadCloud,
  Award,
  FileText,
} from "lucide-react";

import {
  uploadDocument,
} from "../../api/document.api";
import { MAX_DOCUMENT_UPLOAD_BYTES } from "../../utils/uploadLimits";

const UploadCoCurricularModal = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const fileInputRef =
    useRef(null);

  const [documentName, setDocumentName] =
    useState("");

  const [description, setDescription] =
    useState("");

  const [category, setCategory] =
    useState("");

  const [otherCategory, setOtherCategory] =
    useState("");

  const [file, setFile] =
    useState(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  // ==========================================================
  // RESET
  // ==========================================================

  const resetForm = () => {
    setDocumentName("");
    setDescription("");
    setCategory("");
    setOtherCategory("");
    setFile(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // ==========================================================
  // CLOSE
  // ==========================================================

  const handleClose = () => {
    if (loading) {
      return;
    }

    resetForm();
    onClose?.();
  };

  // ==========================================================
  // FILE SELECT
  // ==========================================================

  const handleFileChange = (
    event
  ) => {
    const selectedFile =
      event.target.files?.[0];

    if (!selectedFile) {
      return;
    }

    setError("");

    const maxSize = MAX_DOCUMENT_UPLOAD_BYTES;

    if (
      selectedFile.size >
      maxSize
    ) {
      setError(
        "File size must not exceed 10 MB."
      );

      event.target.value = "";

      return;
    }

    setFile(selectedFile);

    // Automatically use filename if name empty

    if (!documentName) {
      const nameWithoutExtension =
        selectedFile.name.replace(
          /\.[^/.]+$/,
          ""
        );

      setDocumentName(
        nameWithoutExtension
      );
    }
  };

  // ==========================================================
  // DRAG & DROP
  // ==========================================================

  const handleDragOver = (
    event
  ) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDrop = (
    event
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const droppedFile =
      event.dataTransfer.files?.[0];

    if (!droppedFile) {
      return;
    }

    const maxSize = MAX_DOCUMENT_UPLOAD_BYTES;

    if (
      droppedFile.size >
      maxSize
    ) {
      setError(
        "File size must not exceed 10 MB."
      );

      return;
    }

    setError("");
    setFile(droppedFile);

    if (!documentName) {
      const nameWithoutExtension =
        droppedFile.name.replace(
          /\.[^/.]+$/,
          ""
        );

      setDocumentName(
        nameWithoutExtension
      );
    }
  };

  // ==========================================================
  // UPLOAD
  // ==========================================================

  const handleUpload = async () => {
    setError("");

    if (!documentName.trim()) {
      setError(
        "Please enter an activity name."
      );

      return;
    }

    if (!category) {
      setError("Please select an activity category.");
      return;
    }

    if (category === "Other" && !otherCategory.trim()) {
      setError("Please specify the activity category.");
      return;
    }

    const normalizedDescription = description.trim();
    const meaningfulDescriptionCharacters =
      normalizedDescription.match(/[\p{L}\p{N}]/gu) || [];

    if (
      normalizedDescription.length < 20 ||
      normalizedDescription.length > 400 ||
      meaningfulDescriptionCharacters.length < 10
    ) {
      setError("Description must be meaningful and between 20 and 400 characters.");
      return;
    }

    if (!file) {
      setError(
        "Please select a certificate or activity document."
      );

      return;
    }

    try {
      setLoading(true);

      await uploadDocument({
        documentName:
          documentName.trim(),

        category:
          "CO_CURRICULAR",

        description:
          category === "Other"
            ? `Other category: ${otherCategory.trim()}\n\n${normalizedDescription}`
            : normalizedDescription,

        file,
      });

      resetForm();

      onSuccess?.();

      onClose?.();
    } catch (error) {
      console.error(
        "UploadCoCurricularModal.handleUpload error:",
        error
      );

      setError(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to upload the activity."
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================================
  // NOT OPEN
  // ==========================================================

  if (!isOpen) {
    return null;
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div data-student-dialog className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-black/40 px-2 py-3 backdrop-blur-sm sm:px-4 sm:py-5">

      <div role="dialog" aria-modal="true" aria-label="Upload co-curricular activity" className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:max-h-[90dvh]">

        {/* ==================================================
            HEADER
        ================================================== */}

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-6 sm:py-4">

          <div>

            <h2 className="break-words text-base font-semibold text-slate-800 sm:text-lg">
              Upload Co-Curricular Activity
            </h2>

            <p className="mt-1 break-words text-xs leading-relaxed text-slate-500 sm:text-sm">
              Upload certificates, event
              participation or activity records.
            </p>

          </div>

          <button aria-label="Close dialog"
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="shrink-0 rounded-md p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <X size={18} />
          </button>

        </div>

        {/* ==================================================
            BODY
        ================================================== */}

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">

          {/* Error */}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">
              {error}
            </div>
          )}

          {/* Activity Name */}

          <div>

            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Activity Name
            </label>

            <input
              type="text"
              value={documentName}
              onChange={(event) =>
                setDocumentName(
                  event.target.value
                )
              }
              placeholder="Enter activity name"
              disabled={loading}
              className="h-10 w-full min-w-0 rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />

          </div>

          {/* Category */}

          <div>

            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Activity Category
            </label>

            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              disabled={loading}
              required
              className="h-10 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            >
              <option value="">
                Select a category
              </option>

              <option value="Event Participation">
                Event Participation
              </option>

              <option value="Workshop">
                Workshop
              </option>

              <option value="Seminar">
                Seminar
              </option>

              <option value="Conference">
                Conference
              </option>

              <option value="Competition">
                Competition
              </option>

              <option value="Hackathon">
                Hackathon
              </option>

              <option value="Volunteer Service">
                Volunteer Service
              </option>

              <option value="Community Service">
                Community Service
              </option>

              <option value="Sports">
                Sports
              </option>

              <option value="Cultural Activity">
                Cultural Activity
              </option>

              <option value="Club Activity">
                Club Activity
              </option>

              <option value="Other">
                Other
              </option>
            </select>

            {category === "Other" && (
              <div className="mt-3">
                <label
                  htmlFor="co-curricular-other-category"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Specify category *
                </label>
                <input
                  id="co-curricular-other-category"
                  type="text"
                  value={otherCategory}
                  onChange={(event) => setOtherCategory(event.target.value)}
                  maxLength={70}
                  required
                  disabled={loading}
                  placeholder="Enter the activity category"
                  className="h-10 w-full min-w-0 rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
                />
              </div>
            )}

            <p className="mt-1 break-words text-[11px] leading-relaxed text-slate-400">
              If you choose Other, its label is saved with the description.
              The document category remains CO_CURRICULAR.
            </p>

          </div>

          {/* Upload */}

          <div>

            <label className="mb-2 block text-xs font-medium text-slate-700">
              Upload Certificate / Document
            </label>

            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() =>
                fileInputRef.current?.click()
              }
              className={`flex min-w-0 flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 px-3 py-6 text-center transition hover:border-blue-500 hover:bg-slate-50 sm:px-6 sm:py-8 ${
                loading
                  ? "cursor-not-allowed opacity-60"
                  : "cursor-pointer"
              }`}
            >

              <div className="mb-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 sm:h-12 sm:w-12">

                <UploadCloud
                  size={24}
                  className="text-blue-600"
                />

              </div>

              <p className="break-words text-sm font-medium text-slate-700">
                Drag & Drop your file here
              </p>

              <p className="mt-1 text-xs text-slate-500">
                or click to browse
              </p>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();

                  fileInputRef.current?.click();
                }}
                disabled={loading}
                className="mt-3 flex h-9 w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-xs font-medium transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                Browse Files
              </button>

              <input
                ref={fileInputRef}
                type="file"
                hidden
                accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
                onChange={
                  handleFileChange
                }
              />

              <p className="mt-3 break-words text-[11px] leading-relaxed text-slate-400">
                PDF, DOC, DOCX, PPT, PPTX,
                      JPG, PNG • Max 10 MB
              </p>

            </div>

            {/* Selected file */}

            {file && (
              <div className="mt-3 flex items-center gap-3 rounded-md bg-slate-50 border border-slate-200 px-3 py-2">

                <FileText
                  size={18}
                  className="text-blue-600 shrink-0"
                />

                <div className="min-w-0">

                  <p className="text-xs font-medium text-slate-700 truncate">
                    {file.name}
                  </p>

                  <p className="text-[11px] text-slate-400">
                    {(
                      file.size /
                      (1024 * 1024)
                    ).toFixed(2)}{" "}
                    MB
                  </p>

                </div>

              </div>
            )}

          </div>

          {/* Description */}

          <div>

            <label
              htmlFor="co-curricular-description"
              className="mb-1.5 block text-xs font-medium text-slate-700"
            >
              Description *
            </label>

            <textarea
              id="co-curricular-description"
              rows={4}
              value={description}
              onChange={(event) =>
                setDescription(
                  event.target.value
                )
              }
              disabled={loading}
              required
              minLength={20}
              maxLength={400}
              placeholder="Briefly describe your participation or role..."
              className="w-full min-w-0 resize-none rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50"
            />
            <p className="mt-1 text-right text-[11px] text-slate-400">
              {description.trim().length}/400 characters (minimum 20).
            </p>

          </div>

        </div>

        {/* ==================================================
            FOOTER
        ================================================== */}

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 px-4 py-3 sm:flex-row sm:justify-end sm:gap-3 sm:px-6 sm:py-4">

          <button aria-label="Close dialog"
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="h-10 w-full rounded-md border border-slate-300 px-4 text-sm font-medium transition hover:bg-slate-50 disabled:opacity-50 sm:w-auto"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleUpload}
            disabled={loading}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >

            <Award size={16} />

            {loading
              ? "Uploading..."
              : "Upload Activity"}

          </button>

        </div>

      </div>

    </div>
  );
};

export default UploadCoCurricularModal;
