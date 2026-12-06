-- AlterTable
ALTER TABLE "DocumentRequest" ADD COLUMN     "policyChargeHealthPaymentLink" TEXT,
ADD COLUMN     "policyChargeHealthPolicyEndDate" TEXT,
ADD COLUMN     "policyChargeHealthPolicyNo" TEXT,
ADD COLUMN     "policyChargeHealthPolicyPdfUrl" TEXT,
ADD COLUMN     "policyChargeHealthPolicyPremium" TEXT,
ADD COLUMN     "policyChargeHealthPolicyStartDate" TEXT,
ADD COLUMN     "policyChargeHealthPolicyStatus" TEXT,
ADD COLUMN     "policyChargeHealthPolicySumInsured" TEXT,
ADD COLUMN     "policyChargeLifePaymentLink" TEXT,
ADD COLUMN     "policyChargeLifePolicyEndDate" TEXT,
ADD COLUMN     "policyChargeLifePolicyNo" TEXT,
ADD COLUMN     "policyChargeLifePolicyPdfUrl" TEXT,
ADD COLUMN     "policyChargeLifePolicyPremium" TEXT,
ADD COLUMN     "policyChargeLifePolicyStartDate" TEXT,
ADD COLUMN     "policyChargeLifePolicyStatus" TEXT,
ADD COLUMN     "policyChargeLifePolicySumInsured" TEXT,
ADD COLUMN     "policyChargeSafetreeInsuredPersonId" TEXT,
ADD COLUMN     "policyChargeSafetreeLastCheckedAt" TIMESTAMP(3),
ADD COLUMN     "policyChargeSafetreeLastError" TEXT,
ADD COLUMN     "policyChargeSafetreeProposalCreatedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "DocumentRequest_policyChargeSafetreeInsuredPersonId_idx" ON "DocumentRequest"("policyChargeSafetreeInsuredPersonId");