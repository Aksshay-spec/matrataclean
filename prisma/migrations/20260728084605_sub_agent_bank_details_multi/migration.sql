-- DropIndex
DROP INDEX "SubAgentBankDetails_subAgentId_key";

-- AlterTable
ALTER TABLE "SubAgentBankDetails" ADD COLUMN     "isSelected" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "SubAgentBankDetails_subAgentId_idx" ON "SubAgentBankDetails"("subAgentId");
