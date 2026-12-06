-- AlterTable
ALTER TABLE "User" ADD COLUMN     "bankId" TEXT;

-- CreateIndex
CREATE INDEX "User_bankId_idx" ON "User"("bankId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_bankId_fkey" FOREIGN KEY ("bankId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
