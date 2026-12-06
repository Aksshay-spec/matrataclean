/*
  Warnings:

  - You are about to drop the column `maritalStatus` on the `DonorRequest` table. All the data in the column will be lost.
  - You are about to drop the column `religion` on the `DonorRequest` table. All the data in the column will be lost.

*/
-- CreateEnum
CREATE TYPE "DocumentRequestStatus" AS ENUM ('PENDING', 'PLATFORM_CHARGE_PAID', 'POLICY_CHARGE_PAID', 'COMPLETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "DonorRequest" DROP COLUMN "maritalStatus",
DROP COLUMN "religion";

-- CreateTable
CREATE TABLE "DocumentRequest" (
    "id" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "centerId" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "requestedById" TEXT,
    "platformChargeAmount" DECIMAL(12,2),
    "policyChargeAmount" DECIMAL(12,2),
    "platformChargePaid" BOOLEAN NOT NULL DEFAULT false,
    "policyChargePaid" BOOLEAN NOT NULL DEFAULT false,
    "status" "DocumentRequestStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRequest_displayCode_key" ON "DocumentRequest"("displayCode");

-- CreateIndex
CREATE INDEX "DocumentRequest_centerId_idx" ON "DocumentRequest"("centerId");

-- CreateIndex
CREATE INDEX "DocumentRequest_donorId_idx" ON "DocumentRequest"("donorId");

-- AddForeignKey
ALTER TABLE "DocumentRequest" ADD CONSTRAINT "DocumentRequest_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "Center"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRequest" ADD CONSTRAINT "DocumentRequest_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "Donor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
