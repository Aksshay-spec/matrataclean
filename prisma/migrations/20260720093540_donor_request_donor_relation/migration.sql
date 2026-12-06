-- CreateIndex
CREATE INDEX "DonorRequest_donorId_idx" ON "DonorRequest"("donorId");

-- AddForeignKey
ALTER TABLE "DonorRequest" ADD CONSTRAINT "DonorRequest_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "Donor"("id") ON DELETE SET NULL ON UPDATE CASCADE;
