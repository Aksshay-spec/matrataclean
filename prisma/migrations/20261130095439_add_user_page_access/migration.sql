-- CreateTable
CREATE TABLE "UserPageAccess" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserPageAccess_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UserPageAccess_userId_idx" ON "UserPageAccess"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserPageAccess_userId_page_key" ON "UserPageAccess"("userId", "page");

-- AddForeignKey
ALTER TABLE "UserPageAccess" ADD CONSTRAINT "UserPageAccess_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
