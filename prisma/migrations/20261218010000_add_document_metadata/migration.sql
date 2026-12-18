-- Store the details students enter when uploading awards and certificates (G3-04).
-- Nullable and additive: existing documents keep NULL.
ALTER TABLE "student_documents" ADD COLUMN IF NOT EXISTS "achievementLevel" TEXT;
ALTER TABLE "student_documents" ADD COLUMN IF NOT EXISTS "achievementDate" DATE;
ALTER TABLE "student_documents" ADD COLUMN IF NOT EXISTS "organization" TEXT;
ALTER TABLE "student_documents" ADD COLUMN IF NOT EXISTS "certificateType" TEXT;
ALTER TABLE "student_documents" ADD COLUMN IF NOT EXISTS "issueDate" DATE;
ALTER TABLE "student_documents" ADD COLUMN IF NOT EXISTS "issuedBy" TEXT;
