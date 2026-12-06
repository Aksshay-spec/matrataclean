-- CreateTable
CREATE TABLE "SubAgentBusinessRule" (
    "id" TEXT NOT NULL,
    "subAgentId" TEXT NOT NULL,
    "commissionPerDonor" DECIMAL(12,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubAgentBusinessRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubAgentBusinessRule_subAgentId_key" ON "SubAgentBusinessRule"("subAgentId");

-- AddForeignKey
ALTER TABLE "SubAgentBusinessRule" ADD CONSTRAINT "SubAgentBusinessRule_subAgentId_fkey" FOREIGN KEY ("subAgentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
