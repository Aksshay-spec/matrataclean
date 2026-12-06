-- AlterTable
ALTER TABLE "DonorRequest" ADD COLUMN     "bankId" TEXT;

-- CreateIndex
CREATE INDEX "DonorRequest_bankId_idx" ON "DonorRequest"("bankId");

-- AddForeignKey
ALTER TABLE "DonorRequest" ADD CONSTRAINT "DonorRequest_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
