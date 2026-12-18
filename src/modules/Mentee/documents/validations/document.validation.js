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
