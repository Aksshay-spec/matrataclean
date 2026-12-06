-- CreateEnum
CREATE TYPE "PolicySource" AS ENUM ('PLATFORM', 'SELF_UPLOADED');

-- CreateEnum
CREATE TYPE "PolicyDocumentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
ALTER TYPE "DocumentRequestStatus" ADD VALUE 'POLICY_DOCUMENT_SUBMITTED';

-- AlterTable
ALTER TABLE "DocumentRequest" ADD COLUMN     "policyDocumentFileId" TEXT,
ADD COLUMN     "policyDocumentRemarks" TEXT,
ADD COLUMN     "policyDocumentReviewedAt" TIMESTAMP(3),
ADD COLUMN     "policyDocumentReviewedById" TEXT,
ADD COLUMN     "policyDocumentStatus" "PolicyDocumentStatus",
ADD COLUMN     "policyDocumentUploadedAt" TIMESTAMP(3),
ADD COLUMN     "policyDocumentUrl" TEXT,
ADD COLUMN     "policySource" "PolicySource";

-- CreateIndex
CREATE INDEX "DocumentRequest_policyDocumentStatus_idx" ON "DocumentRequest"("policyDocumentStatus");
