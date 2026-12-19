import ApiError from "./ApiError.js";

export const METADATA_FIELDS_BY_CATEGORY = {
  AWARDS: ["achievementLevel", "achievementDate", "organization"],
  CERTIFICATES: ["certificateType", "issueDate", "issuedBy"],
};

export const DATE_METADATA_FIELDS = new Set(["achievementDate", "issueDate"]);

const ALL_METADATA_FIELDS = Object.values(METADATA_FIELDS_BY_CATEGORY).flat();

/**
 * Normalizes a text or Date metadata value for stable comparison.
 */
export function normalizeDocumentFieldValue(field, value) {
  if (value === undefined || value === null) return null;

  if (DATE_METADATA_FIELDS.has(field)) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString().slice(0, 10);
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }

  return value;
}

/**
 * Returns null assignments for metadata fields that do not belong
 * to the target document category.
 */
export function getIncompatibleMetadataClearData(targetCategory) {
  const allowed = new Set(METADATA_FIELDS_BY_CATEGORY[targetCategory] || []);
  const data = {};

  for (const field of ALL_METADATA_FIELDS) {
    if (!allowed.has(field)) {
      data[field] = null;
    }
  }

  return data;
}

/**
 * Returns true when proposed document fields, metadata, category, or file
 * differ materially from the persisted student_documents row.
 */
export function hasMaterialDocumentChange(
  existingDocument,
  proposedUpdate,
  { hasReplacementFile = false, nextCategory = existingDocument?.category } = {},
) {
  if (hasReplacementFile) return true;
  if (nextCategory !== existingDocument?.category) return true;

  for (const field of ["documentName", "description"]) {
    if (Object.prototype.hasOwnProperty.call(proposedUpdate, field)) {
      const before = normalizeDocumentFieldValue(field, existingDocument?.[field]);
      const after = normalizeDocumentFieldValue(field, proposedUpdate[field]);
      if (before !== after) return true;
    }
  }

  for (const field of METADATA_FIELDS_BY_CATEGORY[nextCategory] || []) {
    if (Object.prototype.hasOwnProperty.call(proposedUpdate, field)) {
      const before = normalizeDocumentFieldValue(field, existingDocument?.[field]);
      const after = normalizeDocumentFieldValue(field, proposedUpdate[field]);
      if (before !== after) return true;
    }
  }

  return false;
}

const ISO_UTC_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?Z$/;

/**
 * Checks that a string is a strictly valid UTC ISO-8601 calendar timestamp
 * (rejecting rollover dates such as 2026-02-31T00:00:00.000Z).
 */
export function isValidIsoTimestamp(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  const match = trimmed.match(ISO_UTC_REGEX);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const ms = match[7] ? Number(match[7].padEnd(3, "0")) : 0;

  const parsed = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day &&
    parsed.getUTCHours() === hour &&
    parsed.getUTCMinutes() === minute &&
    parsed.getUTCSeconds() === second &&
    parsed.getUTCMilliseconds() === ms
  );
}

/**
 * Parses and strictly validates the required revision timestamp (updatedAt)
 * submitted by a staff reviewer. Never optional on protected review writes.
 */
export function parseExpectedUpdatedAt(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }

  if (typeof value !== "string" || !value.trim()) {
    throw new ApiError(
      400,
      "Document revision (expectedUpdatedAt) is required. Please refresh and try again.",
    );
  }

  const trimmed = value.trim();

  if (!isValidIsoTimestamp(trimmed)) {
    throw new ApiError(
      400,
      "Invalid document revision (expectedUpdatedAt). Please refresh and try again.",
    );
  }

  return new Date(trimmed);
}

/**
 * Enforces category-specific document name and description rules against
 * the merged target document state (used on update/recategorization, RA-04).
 */
export function validateCategoryDocumentContent(
  category,
  documentName,
  description,
) {
  const name = typeof documentName === "string" ? documentName.trim() : "";

  if (category === "RESEARCH" && name.length < 5) {
    throw new ApiError(
      400,
      "Research names must be at least 5 characters long.",
    );
  }

  if (!["RESEARCH", "CO_CURRICULAR", "EXTRA_CURRICULAR"].includes(category)) {
    return;
  }

  const submittedDescription =
    typeof description === "string" ? description.trim() : "";
  const effectiveDescription = ["CO_CURRICULAR", "EXTRA_CURRICULAR"].includes(
    category,
  )
    ? submittedDescription
        .replace(/^Other category:[^\n]*(?:\n\n)?/i, "")
        .trim()
    : submittedDescription;
  const meaningfulCharacters = effectiveDescription.match(/[\p{L}\p{N}]/gu) || [];
  const maxDescriptionLength = category === "RESEARCH" ? 500 : 400;

  if (
    effectiveDescription.length < 20 ||
    effectiveDescription.length > maxDescriptionLength ||
    meaningfulCharacters.length < 10
  ) {
    const label =
      category === "RESEARCH"
        ? "Research"
        : category === "CO_CURRICULAR"
          ? "Co-curricular"
          : "Extra-curricular";
    throw new ApiError(
      400,
      `${label} descriptions must be meaningful and between 20 and ${maxDescriptionLength} characters long.`,
    );
  }
}

/**
 * Produces a strictly advancing timestamp so consecutive writes within the
 * same millisecond always change the TIMESTAMP(3) revision token.
 */
export function nextDocumentUpdatedAt(previousUpdatedAt) {
  const nowMs = Date.now();
  const prevMs = previousUpdatedAt
    ? new Date(previousUpdatedAt).getTime()
    : Number.NEGATIVE_INFINITY;

  return new Date(Number.isFinite(prevMs) ? Math.max(nowMs, prevMs + 1) : nowMs);
}
