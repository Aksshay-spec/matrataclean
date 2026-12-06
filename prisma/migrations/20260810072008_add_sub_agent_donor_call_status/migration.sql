-- CreateEnum
CREATE TYPE "SubAgentDonorCallStatus" AS ENUM ('CALL_DONE', 'FOLLOW_UP');

-- AlterTable
ALTER TABLE "SubAgentDonor" ADD COLUMN     "callStatus" "SubAgentDonorCallStatus",
ADD COLUMN     "callStatusUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "callStatusUpdatedById" TEXT;

-- CreateIndex
CREATE INDEX "SubAgentDonor_callStatus_idx" ON "SubAgentDonor"("callStatus");
