/*
  Warnings:

  - You are about to drop the column `assignedSubAgentId` on the `DonorRequest` table. All the data in the column will be lost.
  - You are about to drop the column `subAgentAssignedAt` on the `DonorRequest` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "DonorRequest" DROP CONSTRAINT "DonorRequest_assignedSubAgentId_fkey";

-- DropIndex
DROP INDEX "DonorRequest_assignedSubAgentId_idx";

-- AlterTable
ALTER TABLE "DonorRequest" DROP COLUMN "assignedSubAgentId",
DROP COLUMN "subAgentAssignedAt";

-- CreateTable
CREATE TABLE "DonorRequestSubAgent" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "subAgentId" TEXT NOT NULL,
    "assignedById" TEXT,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DonorRequestSubAgent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DonorRequestSubAgent_requestId_idx" ON "DonorRequestSubAgent"("requestId");

-- CreateIndex
CREATE INDEX "DonorRequestSubAgent_subAgentId_idx" ON "DonorRequestSubAgent"("subAgentId");

-- CreateIndex
CREATE UNIQUE INDEX "DonorRequestSubAgent_requestId_subAgentId_key" ON "DonorRequestSubAgent"("requestId", "subAgentId");

-- AddForeignKey
ALTER TABLE "DonorRequestSubAgent" ADD CONSTRAINT "DonorRequestSubAgent_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "DonorRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorRequestSubAgent" ADD CONSTRAINT "DonorRequestSubAgent_subAgentId_fkey" FOREIGN KEY ("subAgentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
