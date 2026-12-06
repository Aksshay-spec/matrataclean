-- AlterTable
ALTER TABLE "DonorRequest" ADD COLUMN     "assignedSubAgentId" TEXT,
ADD COLUMN     "subAgentAssignedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "DonorRequest_assignedSubAgentId_idx" ON "DonorRequest"("assignedSubAgentId");

-- AddForeignKey
ALTER TABLE "DonorRequest" ADD CONSTRAINT "DonorRequest_assignedSubAgentId_fkey" FOREIGN KEY ("assignedSubAgentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
