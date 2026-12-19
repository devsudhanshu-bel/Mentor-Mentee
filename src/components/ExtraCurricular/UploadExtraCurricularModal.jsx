import React, {
  useRef,
  useState,
} from "react";

import {
  X,
  UploadCloud,
  Star,
  FileText,
} from "lucide-react";

import {
  uploadDocument,
} from "../../api/document.api";
import { MAX_DOCUMENT_UPLOAD_BYTES } from "../../utils/uploadLimits";

const UploadExtraCurricularModal = ({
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

    // Automatically use filename if name is empty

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
          "EXTRA_CURRICULAR",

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
        "UploadExtraCurricularModal.handleUpload error:",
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
    <div data-student-dialog className="fixed inset-0 z-[200] flex items-center justify-center overflow-y-auto bg-black/40 px-2 py-2 backdrop-blur-sm sm:px-4 sm:py-4">

      <div role="dialog" aria-modal="true" aria-label="Upload extra-curricular activity" className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl sm:max-h-[90dvh]">

        {/* ==================================================
            HEADER
        ================================================== */}

        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">

          <div>

            <h2 className="break-words text-base font-semibold text-slate-800 sm:text-lg">
              Upload Extra-Curricular Activity
            </h2>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Upload certificates, achievements,
              hobbies or activity records.
            </p>

          </div>

          <button aria-label="Close dialog"
            type="button"
            onClick={handleClose}
            disabled={loading}
            className="shrink-0 rounded-md p-2 text-slate-500 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={18} />
          </button>

        </div>

        {/* ==================================================
            BODY
        ================================================== */}

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-4 sm:p-6">

          {/* Error */}

          {error && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-600">
              {error}
            </div>
          )}

          {/* Activity Name */}

          <div>

            <label className="mb-1 block text-xs font-medium text-slate-700">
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
              className="h-10 w-full min-w-0 rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 disabled:bg-slate-50"
            />

          </div>

          {/* Category */}

          <div>

            <label className="mb-1 block text-xs font-medium text-slate-700">
              Activity Category
            </label>

            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              disabled={loading}
              required
              className="h-10 w-full min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 disabled:bg-slate-50"
            >
              <option value="">
                Select a category
              </option>

              <option value="Photography">
                Photography
              </option>

              <option value="Music">
                Music
              </option>

              <option value="Dance">
                Dance
              </option>

              <option value="Writing">
                Writing
              </option>

              <option value="Art">
                Art
              </option>

              <option value="Sports">
                Sports
              </option>

              <option value="Gaming">
                Gaming
              </option>

              <option value="Content Creation">
                Content Creation
              </option>

              <option value="Travel">
                Travel
              </option>

              <option value="Public Speaking">
                Public Speaking
              </option>

              <option value="Other">
                Other
              </option>
            </select>

            {category === "Other" && (
              <div className="mt-3">
                <label
                  htmlFor="extra-curricular-other-category"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  Specify category *
                </label>
                <input
                  id="extra-curricular-other-category"
                  type="text"
                  value={otherCategory}
                  onChange={(event) => setOtherCategory(event.target.value)}
                  maxLength={70}
                  required
                  disabled={loading}
                  placeholder="Enter the activity category"
                  className="h-10 w-full min-w-0 rounded-md border border-slate-300 px-3 text-sm outline-none transition focus:border-blue-500 disabled:bg-slate-50"
                />
              </div>
            )}

            <p className="mt-1 text-[11px] leading-4 text-slate-400">
              If you choose Other, its label is saved with the description.
              The document category remains EXTRA_CURRICULAR.
            </p>

          </div>

          {/* Upload */}

          <div>

            <label className="mb-2 block text-xs font-medium text-slate-700">
              Upload Certificate / Proof
            </label>

            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              role="button"
              tabIndex={loading ? -1 : 0}
              aria-label="Select activity proof file"
              aria-disabled={loading}
              onClick={() => !loading && fileInputRef.current?.click()}
              onKeyDown={(event) => {
                if (!loading && (event.key === "Enter" || event.key === " ")) {
                  event.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className="flex min-w-0 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 px-3 py-6 text-center transition hover:border-blue-500 hover:bg-slate-50 sm:px-5 sm:py-7"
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
                Drop a file here or click this area to select one.
              </p>

              <input
                ref={fileInputRef}
                type="file"
                hidden
                required
                disabled={loading}
                accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png"
                onChange={
                  handleFileChange
                }
              />

              <p className="mt-3 break-words text-[11px] leading-5 text-slate-400">
              PDF, DOC, DOCX, PPT, PPTX, JPG, PNG • Max 10 MB
              </p>

            </div>

            {/* Selected File */}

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

            <label htmlFor="extra-curricular-description" className="mb-1 block text-xs font-medium text-slate-700">
              Description *
            </label>

            <textarea
              id="extra-curricular-description"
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
              placeholder="Describe your activity, achievements and highlights..."
              className="w-full min-w-0 resize-none rounded-md border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-blue-500 disabled:bg-slate-50"
            />
            <p className="mt-1 text-right text-[11px] text-slate-400">
              {description.trim().length}/400 characters (minimum 20).
            </p>

          </div>

        </div>

        {/* ==================================================
            FOOTER
        ================================================== */}

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-white px-4 py-4 sm:flex-row sm:justify-end sm:gap-3 sm:px-6">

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

            <Star size={16} />

            {loading
              ? "Uploading..."
              : "Upload Activity"}

          </button>

        </div>

      </div>

    </div>
  );
};

export default UploadExtraCurricularModal;
