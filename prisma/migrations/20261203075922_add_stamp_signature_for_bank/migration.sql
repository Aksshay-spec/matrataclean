/*
  Warnings:

  - You are about to drop the `UserPageAccess` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "UserPageAccess" DROP CONSTRAINT "UserPageAccess_userId_fkey";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "signatureFileId" TEXT,
ADD COLUMN     "signatureUrl" TEXT,
ADD COLUMN     "stampFileId" TEXT,
ADD COLUMN     "stampUrl" TEXT;

-- DropTable
DROP TABLE "UserPageAccess";
