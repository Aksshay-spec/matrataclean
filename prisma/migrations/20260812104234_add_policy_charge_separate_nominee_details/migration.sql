-- AlterTable
ALTER TABLE "DocumentRequest" ADD COLUMN     "policyChargePaidAt" TIMESTAMP(3),
ADD COLUMN     "policyChargePaidById" TEXT,
ADD COLUMN     "policyChargeStatus" "DocumentRequestStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "policyNomineeDob" TEXT,
ADD COLUMN     "policyNomineeGender" TEXT,
ADD COLUMN     "policyNomineeName" TEXT,
ADD COLUMN     "policyNomineePinCode" TEXT,
ADD COLUMN     "policyNomineeRelation" TEXT;

-- CreateIndex
CREATE INDEX "DocumentRequest_policyChargeStatus_idx" ON "DocumentRequest"("policyChargeStatus");
