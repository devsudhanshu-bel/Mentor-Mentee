import { z } from "zod";

const optionalString = z.string().trim().optional().nullable();

const optionalEmail = z.string().trim().email().optional().nullable();

const optionalAddress = z
  .string()
  .trim()
  .max(300, "Address must not exceed 300 characters")
  .optional()
  .nullable();

const parentSchema = z.object({
  body: z.object({
    /* ==========================================================
       Father
    ========================================================== */

    fatherName: optionalString,

    fatherOccupation: optionalString,

    fatherCompany: optionalString,

    fatherAnnualIncome: optionalString,

    fatherQualification: optionalString,

    fatherEmail: optionalEmail,

    fatherPhone: optionalString,

    fatherAddress: optionalAddress,

    fatherWorkAddress: optionalAddress,

    /* ==========================================================
       Mother
    ========================================================== */

    motherName: optionalString,

    motherOccupation: optionalString,

    motherCompany: optionalString,

    motherAnnualIncome: optionalString,

    motherQualification: optionalString,

    motherEmail: optionalEmail,

    motherPhone: optionalString,

    motherAddress: optionalAddress,

    motherWorkAddress: optionalAddress,

    /* ==========================================================
       Guardian
    ========================================================== */

    guardianName: optionalString,

    guardianRelationship: optionalString,

    guardianPhone: optionalString,

    guardianAlternatePhone: optionalString,
  }),
});

export default parentSchema;
