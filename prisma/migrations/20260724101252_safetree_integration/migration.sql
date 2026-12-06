-- AlterEnum
ALTER TYPE "DocumentRequestStatus" ADD VALUE 'POLICY_PROPOSAL_CREATED';

-- AlterTable
ALTER TABLE "DocumentRequest" ADD COLUMN     "healthPaymentLink" TEXT,
ADD COLUMN     "healthPolicyEndDate" TEXT,
ADD COLUMN     "healthPolicyNo" TEXT,
ADD COLUMN     "healthPolicyPdfUrl" TEXT,
ADD COLUMN     "healthPolicyPremium" TEXT,
ADD COLUMN     "healthPolicyStartDate" TEXT,
ADD COLUMN     "healthPolicyStatus" TEXT,
ADD COLUMN     "healthPolicySumInsured" TEXT,
ADD COLUMN     "lifePaymentLink" TEXT,
ADD COLUMN     "lifePolicyEndDate" TEXT,
ADD COLUMN     "lifePolicyNo" TEXT,
ADD COLUMN     "lifePolicyPdfUrl" TEXT,
ADD COLUMN     "lifePolicyPremium" TEXT,
ADD COLUMN     "lifePolicyStartDate" TEXT,
ADD COLUMN     "lifePolicyStatus" TEXT,
ADD COLUMN     "lifePolicySumInsured" TEXT,
ADD COLUMN     "safetreeInsuredPersonId" TEXT,
ADD COLUMN     "safetreeLastCheckedAt" TIMESTAMP(3),
ADD COLUMN     "safetreeLastError" TEXT,
ADD COLUMN     "safetreeProposalCreatedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "DocumentRequest_safetreeInsuredPersonId_idx" ON "DocumentRequest"("safetreeInsuredPersonId");
