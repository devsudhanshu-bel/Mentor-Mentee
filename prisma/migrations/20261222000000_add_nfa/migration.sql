-- CreateEnum
CREATE TYPE "NfaStatus" AS ENUM ('DRAFT', 'PENDING', 'REJECTED', 'WITHDRAWN', 'APPROVED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "NfaStage" AS ENUM ('TEACHER', 'HOD', 'DEAN', 'ASSISTANT_DIRECTOR', 'DIRECTOR');

-- CreateEnum
CREATE TYPE "NfaActionType" AS ENUM ('SUBMITTED', 'APPROVED', 'REJECTED', 'WITHDRAWN');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserRole" ADD VALUE 'DEAN';
ALTER TYPE "UserRole" ADD VALUE 'ASSISTANT_DIRECTOR';
ALTER TYPE "UserRole" ADD VALUE 'DIRECTOR';

-- CreateTable
CREATE TABLE "nfa_requests" (
    "id" TEXT NOT NULL,
    "creatorId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "refNo" TEXT,
    "nfaDate" DATE NOT NULL,
    "body" JSONB NOT NULL,
    "annexure" JSONB NOT NULL,
    "status" "NfaStatus" NOT NULL DEFAULT 'DRAFT',
    "stage" "NfaStage",
    "version" INTEGER NOT NULL DEFAULT 0,
    "scanKey" TEXT,
    "scanName" TEXT,
    "scanMime" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nfa_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nfa_actions" (
    "id" TEXT NOT NULL,
    "nfaId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "stage" "NfaStage" NOT NULL,
    "action" "NfaActionType" NOT NULL,
    "actorId" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "actorDesignation" TEXT NOT NULL,
    "signatureKey" TEXT,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nfa_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "nfa_signatures" (
    "userAccountId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "storageKey" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nfa_signatures_pkey" PRIMARY KEY ("userAccountId")
);

-- CreateTable
CREATE TABLE "nfa_reads" (
    "nfaId" TEXT NOT NULL,
    "userAccountId" TEXT NOT NULL,
    "readAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "nfa_reads_pkey" PRIMARY KEY ("nfaId","userAccountId")
);

-- CreateIndex
CREATE INDEX "nfa_requests_creatorId_idx" ON "nfa_requests"("creatorId");

-- CreateIndex
CREATE INDEX "nfa_requests_status_stage_idx" ON "nfa_requests"("status", "stage");

-- CreateIndex
CREATE UNIQUE INDEX "nfa_actions_nfaId_version_stage_action_key" ON "nfa_actions"("nfaId", "version", "stage", "action");

-- AddForeignKey
ALTER TABLE "nfa_requests" ADD CONSTRAINT "nfa_requests_creatorId_fkey" FOREIGN KEY ("creatorId") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfa_actions" ADD CONSTRAINT "nfa_actions_nfaId_fkey" FOREIGN KEY ("nfaId") REFERENCES "nfa_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfa_actions" ADD CONSTRAINT "nfa_actions_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "user_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfa_signatures" ADD CONSTRAINT "nfa_signatures_userAccountId_fkey" FOREIGN KEY ("userAccountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfa_reads" ADD CONSTRAINT "nfa_reads_nfaId_fkey" FOREIGN KEY ("nfaId") REFERENCES "nfa_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "nfa_reads" ADD CONSTRAINT "nfa_reads_userAccountId_fkey" FOREIGN KEY ("userAccountId") REFERENCES "user_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

