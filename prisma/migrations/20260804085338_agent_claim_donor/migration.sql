-- AlterTable
ALTER TABLE "Donor" ADD COLUMN     "claimedAt" TIMESTAMP(3),
ADD COLUMN     "claimedByAgentId" TEXT;

-- CreateIndex
CREATE INDEX "Donor_claimedByAgentId_idx" ON "Donor"("claimedByAgentId");

-- AddForeignKey
ALTER TABLE "Donor" ADD CONSTRAINT "Donor_claimedByAgentId_fkey" FOREIGN KEY ("claimedByAgentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
