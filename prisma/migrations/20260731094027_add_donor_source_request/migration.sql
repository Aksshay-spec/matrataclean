-- AlterTable
ALTER TABLE "Donor" ADD COLUMN     "sourceRequestId" TEXT;

-- AddForeignKey
ALTER TABLE "Donor" ADD CONSTRAINT "Donor_sourceRequestId_fkey" FOREIGN KEY ("sourceRequestId") REFERENCES "DonorRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
