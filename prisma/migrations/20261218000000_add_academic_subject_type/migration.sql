-- Store the subject type students pick in Academics (G2-04).
-- Nullable and additive: existing rows keep NULL.
ALTER TABLE "academic_subjects" ADD COLUMN IF NOT EXISTS "subjectType" TEXT;
