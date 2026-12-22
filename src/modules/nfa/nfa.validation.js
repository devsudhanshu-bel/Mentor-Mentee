import { z } from "zod";

import ApiError from "../../utils/ApiError.js";

const run = z.object({
  text: z.string().max(20000),
  b: z.boolean().optional(),
  i: z.boolean().optional(),
  u: z.boolean().optional(),
});

const cell = z
  .array(run)
  .max(50)
  .refine(
    (runs) => {
      const text = runs.map((r) => r.text).join("");
      return text.length <= 400 && text.split("\n").length <= 20;
    },
    { message: "A table cell is too long (400 characters maximum)." }
  );

const block = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("p"),
    align: z.enum(["left", "center", "justify"]).optional(),
    runs: z.array(run).max(500),
  }),
  z.object({
    type: z.literal("table"),
    rows: z
      .array(z.array(cell).min(1).max(8, "A table can have at most 8 columns."))
      .min(1)
      .max(200),
  }),
]);

const title = z.string().trim().min(1, "Title is required.").max(200);
const refNo = z.string().trim().max(120).optional().default("");
const nfaDate = z.iso.date("A valid date is required.");

const contentSchema = z.object({
  title,
  refNo,
  nfaDate,
  body: z.array(block).max(300),
  annexure: z.array(block).max(300).optional().default([]),
});

const scanSchema = z.object({ title, refNo, nfaDate });

const decisionSchema = z
  .object({
    version: z.number().int().positive(),
    decision: z.enum(["APPROVE", "REJECT"]),
    comment: z.string().trim().max(2000).optional().default(""),
  })
  .refine((d) => d.decision === "APPROVE" || d.comment, {
    message: "Please give a reason for rejecting.",
  });

const withdrawSchema = z.object({
  version: z.number().int().positive(),
  comment: z.string().trim().max(2000).optional().default(""),
});

const signatureSchema = z.object({
  fullName: z.string().trim().max(120).optional().default(""),
  designation: z.string().trim().min(1, "Designation is required.").max(200),
});

const parse = (schema) => (data) => {
  const result = schema.safeParse(data ?? {});
  if (!result.success) throw new ApiError(400, result.error.issues[0].message);
  return result.data;
};

export const parseContent = parse(contentSchema);
export const parseScan = parse(scanSchema);
export const parseDecision = parse(decisionSchema);
export const parseWithdraw = parse(withdrawSchema);
export const parseSignature = parse(signatureSchema);
