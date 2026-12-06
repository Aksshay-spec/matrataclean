-- AlterTable
ALTER TABLE "Donor" ADD COLUMN     "centerId" TEXT;

-- CreateIndex
CREATE INDEX "Donor_centerId_idx" ON "Donor"("centerId");

-- AddForeignKey
ALTER TABLE "Donor" ADD CONSTRAINT "Donor_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "Center"("id") ON DELETE SET NULL ON UPDATE CASCADE;
