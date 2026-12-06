-- AlterTable
ALTER TABLE "User" ADD COLUMN     "assignedAgentId" TEXT;

-- CreateIndex
CREATE INDEX "User_assignedAgentId_idx" ON "User"("assignedAgentId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_assignedAgentId_fkey" FOREIGN KEY ("assignedAgentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
