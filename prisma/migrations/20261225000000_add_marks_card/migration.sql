-- Marks card: Theory/Practical rows, the CIA split-up and supplementary results.
-- Additions only: two empty columns and two new tables. No existing marks change.
ALTER TABLE "academic_subjects"
    ADD COLUMN IF NOT EXISTS "courseCategory" TEXT,
    ADD COLUMN IF NOT EXISTS "minimumMarks" DOUBLE PRECISION;

-- One Theory or Practical row of a subject.
CREATE TABLE IF NOT EXISTS "academic_subject_components" (
    "id" TEXT NOT NULL,
    "academicSubjectId" TEXT NOT NULL,
    "componentType" TEXT NOT NULL,
    "ciaMaximum" DOUBLE PRECISION,
    "ciaMinimum" DOUBLE PRECISION,
    "ciaMarks" DOUBLE PRECISION,
    "attendanceMaximum" DOUBLE PRECISION,
    "attendanceMarks" DOUBLE PRECISION,
    "eseMaximum" DOUBLE PRECISION,
    "eseMinimum" DOUBLE PRECISION,
    "eseMarks" DOUBLE PRECISION,
    "cia1" DOUBLE PRECISION,
    "cia1Maximum" DOUBLE PRECISION,
    "cia2" DOUBLE PRECISION,
    "cia2Maximum" DOUBLE PRECISION,
    "cia3" DOUBLE PRECISION,
    "cia3Maximum" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_subject_components_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_subject_components_componentType_check"
        CHECK ("componentType" IN ('THEORY', 'PRACTICAL')),
    CONSTRAINT "academic_subject_components_academicSubjectId_fkey"
        FOREIGN KEY ("academicSubjectId") REFERENCES "academic_subjects"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "academic_subject_components_academicSubjectId_componentType_key"
    ON "academic_subject_components" ("academicSubjectId", "componentType");

-- Every exam result of a subject. The failed one stays as history.
CREATE TABLE IF NOT EXISTS "academic_subject_attempts" (
    "id" TEXT NOT NULL,
    "academicSubjectId" TEXT NOT NULL,
    "examType" TEXT NOT NULL,
    "examMonth" DATE,
    "theoryEseMarks" DOUBLE PRECISION,
    "practicalEseMarks" DOUBLE PRECISION,
    "totalMarksObtained" DOUBLE PRECISION,
    "grade" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_subject_attempts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_subject_attempts_examType_check"
        CHECK ("examType" IN ('REGULAR', 'SUPPLEMENTARY')),
    CONSTRAINT "academic_subject_attempts_examMonth_check"
        CHECK ("examType" = 'REGULAR' OR "examMonth" IS NOT NULL),
    CONSTRAINT "academic_subject_attempts_academicSubjectId_fkey"
        FOREIGN KEY ("academicSubjectId") REFERENCES "academic_subjects"("id")
        ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "academic_subject_attempts_academicSubjectId_examType_examMo_key"
    ON "academic_subject_attempts" ("academicSubjectId", "examType", "examMonth");

-- Only one regular exam result per subject (it has no exam month).
CREATE UNIQUE INDEX IF NOT EXISTS "academic_subject_attempts_one_regular_key"
    ON "academic_subject_attempts" ("academicSubjectId") WHERE "examType" = 'REGULAR';

-- Same as the other tables: no access except for the owner.
ALTER TABLE "academic_subject_components" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_subject_attempts" ENABLE ROW LEVEL SECURITY;
