-- CreateTable
CREATE TABLE "SubAgentBankDetails" (
    "id" TEXT NOT NULL,
    "subAgentId" TEXT NOT NULL,
    "accountHolderName" TEXT,
    "bankName" TEXT,
    "accountNumber" TEXT,
    "ifscCode" TEXT,
    "branchName" TEXT,
    "upiId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubAgentBankDetails_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubAgentBankDetails_subAgentId_key" ON "SubAgentBankDetails"("subAgentId");

-- AddForeignKey
ALTER TABLE "SubAgentBankDetails" ADD CONSTRAINT "SubAgentBankDetails_subAgentId_fkey" FOREIGN KEY ("subAgentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
