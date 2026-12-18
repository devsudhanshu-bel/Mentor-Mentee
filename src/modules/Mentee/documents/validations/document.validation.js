import { z } from "zod";

// ==========================================================
// SHARED DOCUMENT FIELDS
// ==========================================================

const documentCategorySchema = z.enum([
  "ACADEMICS",
  "CERTIFICATES",
  "INTERNSHIPS",
  "PROJECTS",
  "RESEARCH",
  "CO_CURRICULAR",
  "EXTRA_CURRICULAR",
  "AWARDS",
  "PERSONAL",
  "OTHER",
]);

// Document IDs are generated with crypto.randomUUID()
// in DocumentService, so validate them as UUIDs, not CUIDs.
const documentIdSchema = z.string().uuid("Invalid document ID.");

// ==========================================================
// AWARDS / CERTIFICATES METADATA (G3-04)
// Optional on the wire; the service keeps only the fields
// that belong to the document's category.
// ==========================================================

export const ACHIEVEMENT_LEVELS = [
  "University Level",
  "Department Level",
  "District Level",
  "State Level",
  "National Level",
  "International Level",
];

const optionalText = (label, max) =>
  z
    .string()
    .trim()
    .max(max, `${label} cannot exceed ${max} characters.`)
    .optional()
    .or(z.literal(""));

// "YYYY-MM-DD", a real calendar date, not in the future.
const optionalPastDate = (label) =>
  z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .refine(
      (value) => {
        if (!value) return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(`${value}T00:00:00Z`);
        return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
      },
      { message: `${label} must be a valid date (YYYY-MM-DD).` },
    )
    .refine(
      // Students pick dates in their local time zone (e.g. IST is ahead of
      // UTC), so allow up to one day ahead of today's UTC date.
      (value) => !value || value <= new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      { message: `${label} cannot be in the future.` },
    );

const documentMetadataFields = {
  achievementLevel: z
    .enum(ACHIEVEMENT_LEVELS, {
      message: `Achievement level must be one of: ${ACHIEVEMENT_LEVELS.join(", ")}.`,
    })
    .optional()
    .or(z.literal("")),
  achievementDate: optionalPastDate("Achievement date"),
  organization: optionalText("Organization", 150),
  certificateType: optionalText("Certificate type", 60),
  issueDate: optionalPastDate("Issue date"),
  issuedBy: optionalText("Issuing organization", 150),
};

// ==========================================================
// UPLOAD DOCUMENT
// ==========================================================

export const uploadDocumentSchema = z.object({
  body: z.object({
    documentName: z
      .string()
      .trim()
      .min(1, "Document name is required.")
      .max(100, "Document name cannot exceed 100 characters."),

    category: documentCategorySchema,

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters.")
      .optional()
      .or(z.literal("")),

    ...documentMetadataFields,
  }),
}).superRefine((payload, context) => {
  const { body } = payload;

  if (
    body.category === "RESEARCH" &&
    body.documentName.trim().length < 5
  ) {
    context.addIssue({
      code: "custom",
      path: ["body", "documentName"],
      message: "Research names must be at least 5 characters long.",
    });
  }

  if (
    !["RESEARCH", "CO_CURRICULAR", "EXTRA_CURRICULAR"].includes(body.category)
  ) {
    return;
  }

  const submittedDescription = body.description?.trim() || "";
  const description = ["CO_CURRICULAR", "EXTRA_CURRICULAR"].includes(
    body.category
  )
    ? submittedDescription
        .replace(/^Other category:[^\n]*(?:\n\n)?/i, "")
        .trim()
    : submittedDescription;
  const meaningfulCharacters = description.match(/[\p{L}\p{N}]/gu) || [];
  const maxDescriptionLength =
    body.category === "RESEARCH" ? 500 : 400;

  if (
    description.length < 20 ||
    description.length > maxDescriptionLength ||
    meaningfulCharacters.length < 10
  ) {
    context.addIssue({
      code: "custom",
      path: ["body", "description"],
      message: `${body.category === "RESEARCH" ? "Research" : body.category === "CO_CURRICULAR" ? "Co-curricular" : "Extra-curricular"} descriptions must be meaningful and between 20 and ${maxDescriptionLength} characters long.`,
    });
  }
});

// ==========================================================
// UPDATE DOCUMENT
// ==========================================================

export const updateDocumentSchema = z.object({
  body: z.object({
    documentName: z
      .string()
      .trim()
      .min(1, "Document name is required.")
      .max(100, "Document name cannot exceed 100 characters.")
      .optional(),

    category: documentCategorySchema.optional(),

    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters.")
      .optional()
      .or(z.literal("")),

    ...documentMetadataFields,
  }),

  params: z.object({
    documentId: documentIdSchema,
  }),
});

// ==========================================================
// GET SINGLE DOCUMENT
// ==========================================================

export const getDocumentSchema = z.object({
  params: z.object({
    documentId: documentIdSchema,
  }),
});

// ==========================================================
// DELETE DOCUMENT
// ==========================================================

export const deleteDocumentSchema = z.object({
  params: z.object({
    documentId: documentIdSchema,
  }),
});
