-- AlterTable
ALTER TABLE "Donor" ADD COLUMN     "bankId" TEXT;

-- CreateIndex
CREATE INDEX "Donor_bankId_idx" ON "Donor"("bankId");

-- AddForeignKey
ALTER TABLE "Donor" ADD CONSTRAINT "Donor_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
