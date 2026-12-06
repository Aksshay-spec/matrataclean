-- AlterTable
ALTER TABLE "Donor" ADD COLUMN     "createdByRole" "UserRole";

-- CreateIndex
CREATE INDEX "Donor_createdById_idx" ON "Donor"("createdById");

-- AddForeignKey
ALTER TABLE "Donor" ADD CONSTRAINT "Donor_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
