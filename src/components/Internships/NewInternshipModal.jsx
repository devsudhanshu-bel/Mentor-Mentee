
import React, { useState } from "react";
import { X, BriefcaseBusiness, LoaderCircle } from "lucide-react";
import internshipService from "../../services/internshipService";
import { MAX_DOCUMENT_UPLOAD_BYTES } from "../../utils/uploadLimits";

const initialForm = {
  internshipType: "ONGOING",
  companyName: "",
  internshipTitle: "",
  role: "",
  startDate: "",
  endDate: "",
  location: "",
  mode: "ONSITE",
  projectName: "",
  description: "",
};

const MIN_DESCRIPTION_LENGTH = 30;
const MAX_OFFER_LETTER_SIZE = MAX_DOCUMENT_UPLOAD_BYTES;
const REQUIRED_DOCUMENTS = [
  { type: "OFFER_LETTER", label: "Offer Letter" },
  { type: "COMPLETION_CERTIFICATE", label: "Completion Certificate" },
  { type: "COMPLETION_LETTER", label: "Completion Letter" },
  { type: "FINAL_REPORT", label: "Final Report" },
];

const hasMeaningfulDescription = (value) => {
  const normalized = value.trim();
  const meaningfulCharacters = normalized.match(/[\p{L}\p{N}]/gu) || [];

  return (
    normalized.length >= MIN_DESCRIPTION_LENGTH &&
    meaningfulCharacters.length >= 10
  );
};

const NewInternshipModal = ({ onClose, onCreated }) => {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [documents, setDocuments] = useState({});
  const [uploadedDocumentTypes, setUploadedDocumentTypes] = useState([]);
  const [createdInternshipId, setCreatedInternshipId] = useState(null);

  const isAlreadyCompleted = form.internshipType === "ALREADY_COMPLETED";
  const requiredDocuments = isAlreadyCompleted
    ? REQUIRED_DOCUMENTS
    : REQUIRED_DOCUMENTS.slice(0, 1);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const handleDocumentChange = (event, documentType) => {
    const file = event.target.files?.[0] || null;

    if (file && file.size > MAX_OFFER_LETTER_SIZE) {
      setDocuments((current) => ({ ...current, [documentType]: null }));
      event.target.value = "";
      setError("Each required document must be 10 MB or smaller.");
      return;
    }

    setDocuments((current) => ({ ...current, [documentType]: file }));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (!hasMeaningfulDescription(form.description)) {
      setError(
        `Enter a meaningful description with at least ${MIN_DESCRIPTION_LENGTH} characters.`
      );
      return;
    }

    const missingDocuments = requiredDocuments.filter(
      ({ type }) => !documents[type] && !uploadedDocumentTypes.includes(type)
    );

    if (missingDocuments.length > 0) {
      setError(
        `Attach the required document${missingDocuments.length === 1 ? "" : "s"}: ${missingDocuments
          .map(({ label }) => label)
          .join(", ")}.`
      );
      return;
    }

    if (form.endDate && form.endDate < form.startDate) {
      setError("The end date cannot be before the start date.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        ...form,
        endDate: form.endDate || null,
        role: form.role.trim() || null,
        location: form.location.trim() || null,
        mode: form.mode || null,
        projectName: form.projectName.trim() || null,
        description: form.description.trim() || null,
      };

      let internshipId = createdInternshipId;

      if (!internshipId) {
        const response = await internshipService.create(payload);
        internshipId = response?.data?.id || response?.id;

        if (!internshipId) {
          throw new Error(
            "The internship was created, but its ID was not returned. Refresh your internships before trying again."
          );
        }

        setCreatedInternshipId(internshipId);
      }

      for (const { type } of requiredDocuments) {
        if (uploadedDocumentTypes.includes(type)) continue;

        await internshipService.uploadDocument(
          internshipId,
          documents[type],
          type
        );

        setUploadedDocumentTypes((current) => [...current, type]);
      }

      await onCreated?.();
    } catch (err) {
      setError(err.message || "Could not create the internship.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  const labelClass = "text-sm font-medium text-slate-700";

  return (
    <div
      data-student-dialog className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-2 sm:p-4 md:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose?.();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-internship-title"
        className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full min-w-0 max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:max-h-[92dvh]"
      >
        <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-white px-4 py-4 sm:px-6 md:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <div className="shrink-0 rounded-xl bg-blue-50 p-2.5 text-blue-600 sm:p-3">
              <BriefcaseBusiness size={22} />
            </div>
            <div>
              <h2
                id="new-internship-title"
                className="text-base font-bold text-slate-900 sm:text-lg"
              >
                New Internship
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Enter your internship details to get started.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
            className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </header>

        <form onSubmit={submit} className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:space-y-6 sm:p-6 md:p-7">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label className={labelClass} htmlFor="internshipType">
              Internship Type *
            </label>
            <select
              id="internshipType"
              name="internshipType"
              value={form.internshipType}
              onChange={update}
              className={inputClass}
              disabled={saving || Boolean(createdInternshipId)}
              required
            >
              <option value="ONGOING">Ongoing Internship</option>
              <option value="ALREADY_COMPLETED">
                Already Completed Internship
              </option>
            </select>

            <p className="mt-2 text-xs leading-5 text-slate-500">
              {isAlreadyCompleted
                ? "You will need to provide the offer letter and all completion documents."
                : "Start with your offer letter. Completion documents can be submitted later."}
            </p>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-4 sm:grid-cols-2 sm:gap-y-5">
            <div>
              <label className={labelClass} htmlFor="companyName">
                Company Name *
              </label>
              <input
                id="companyName"
                name="companyName"
                value={form.companyName}
                onChange={update}
                className={inputClass}
                placeholder="e.g. Acme Technologies"
                maxLength={150}
                disabled={saving || Boolean(createdInternshipId)}
                required
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="internshipTitle">
                Internship Title *
              </label>
              <input
                id="internshipTitle"
                name="internshipTitle"
                value={form.internshipTitle}
                onChange={update}
                className={inputClass}
                placeholder="e.g. Software Engineering Intern"
                maxLength={150}
                disabled={saving || Boolean(createdInternshipId)}
                required
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="role">
                Role
              </label>
              <input
                id="role"
                name="role"
                value={form.role}
                onChange={update}
                className={inputClass}
                placeholder="e.g. Frontend Developer"
                maxLength={150}
                disabled={saving || Boolean(createdInternshipId)}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="projectName">
                Project Name
              </label>
              <input
                id="projectName"
                name="projectName"
                value={form.projectName}
                onChange={update}
                className={inputClass}
                placeholder="Optional"
                maxLength={200}
                disabled={saving || Boolean(createdInternshipId)}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="startDate">
                Start Date *
              </label>
              <input
                id="startDate"
                name="startDate"
                type="date"
                value={form.startDate}
                onChange={update}
                className={inputClass}
                disabled={saving || Boolean(createdInternshipId)}
                required
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="endDate">
                End Date {isAlreadyCompleted ? "*" : ""}
              </label>
              <input
                id="endDate"
                name="endDate"
                type="date"
                value={form.endDate}
                onChange={update}
                min={form.startDate || undefined}
                className={inputClass}
                disabled={saving || Boolean(createdInternshipId)}
                required={isAlreadyCompleted}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="location">
                Location
              </label>
              <input
                id="location"
                name="location"
                value={form.location}
                onChange={update}
                className={inputClass}
                placeholder="e.g. Bengaluru or Remote"
                maxLength={200}
                disabled={saving || Boolean(createdInternshipId)}
              />
            </div>

            <div>
              <label className={labelClass} htmlFor="mode">
                Work Mode
              </label>
              <select
                id="mode"
                name="mode"
                value={form.mode}
                onChange={update}
                className={inputClass}
                disabled={saving || Boolean(createdInternshipId)}
              >
                <option value="ONSITE">On-site</option>
                <option value="REMOTE">Remote</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="description">
              Description *
            </label>
            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={update}
              rows={4}
              minLength={MIN_DESCRIPTION_LENGTH}
              maxLength={3000}
              required
              disabled={saving || Boolean(createdInternshipId)}
              className={`${inputClass} resize-y`}
              placeholder="Describe your responsibilities or internship work (at least 30 characters)."
            />
            <p className="mt-1.5 text-xs text-slate-500">
              {form.description.trim().length}/3000 characters (minimum 30).
            </p>
          </div>

          <fieldset className="space-y-3">
            <legend className={labelClass}>Required Documents *</legend>
            <p className="text-xs leading-5 text-slate-500">
              {isAlreadyCompleted
                ? "Attach the offer letter and all completion documents for mentor verification."
                : "Attach the offer letter for mentor verification."} Maximum file size: 10 MB each.
            </p>

            {requiredDocuments.map(({ type, label }) => (
              <div key={type}>
                <label
                  className="mb-1 block text-sm font-medium text-slate-700"
                  htmlFor={`internship-document-${type}`}
                >
                  {label} *
                </label>
                <input
                  id={`internship-document-${type}`}
                  type="file"
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.txt,.csv,.zip"
                  onChange={(event) => handleDocumentChange(event, type)}
                  disabled={saving}
                  required={!uploadedDocumentTypes.includes(type)}
                  className={`${inputClass} file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-blue-700`}
                />
                {documents[type] && (
                  <p className="mt-1 text-xs font-medium text-slate-700">
                    Selected: {documents[type].name}
                  </p>
                )}
                {uploadedDocumentTypes.includes(type) && (
                  <p className="mt-1 text-xs font-medium text-green-700">
                    Uploaded successfully
                  </p>
                )}
              </div>
            ))}
          </fieldset>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
            <button aria-label="Close dialog"
              type="button"
              onClick={onClose}
              disabled={saving}
              className="w-full rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving && <LoaderCircle size={17} className="animate-spin" />}
              {saving
                ? createdInternshipId
                  ? "Uploading required documents..."
                  : "Creating..."
                : createdInternshipId
                  ? "Retry Required Document Uploads"
                  : "Create Internship"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default NewInternshipModal;
