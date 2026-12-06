-- AlterTable
ALTER TABLE "DocumentRequest" ADD COLUMN     "centerDocumentFileId" TEXT,
ADD COLUMN     "centerDocumentName" TEXT,
ADD COLUMN     "centerDocumentUploadedAt" TIMESTAMP(3),
ADD COLUMN     "centerDocumentUrl" TEXT;
