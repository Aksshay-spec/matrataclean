/*
  Warnings:

  - A unique constraint covering the columns `[donorRequestId]` on the table `DocumentRequest` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "DocumentRequest" ADD COLUMN     "donorRequestId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRequest_donorRequestId_key" ON "DocumentRequest"("donorRequestId");

-- CreateIndex
CREATE INDEX "DocumentRequest_donorRequestId_idx" ON "DocumentRequest"("donorRequestId");

-- AddForeignKey
ALTER TABLE "DocumentRequest" ADD CONSTRAINT "DocumentRequest_donorRequestId_fkey" FOREIGN KEY ("donorRequestId") REFERENCES "DonorRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
