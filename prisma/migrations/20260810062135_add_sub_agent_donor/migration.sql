-- CreateTable
CREATE TABLE "SubAgentDonor" (
    "id" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "aadhaarNumber" TEXT NOT NULL,
    "mobileNumber" TEXT,
    "requestId" TEXT NOT NULL,
    "centerId" TEXT,
    "bloodGroup" TEXT,
    "subAgentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubAgentDonor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubAgentDonor_displayCode_key" ON "SubAgentDonor"("displayCode");

-- CreateIndex
CREATE INDEX "SubAgentDonor_requestId_idx" ON "SubAgentDonor"("requestId");

-- CreateIndex
CREATE INDEX "SubAgentDonor_centerId_idx" ON "SubAgentDonor"("centerId");

-- CreateIndex
CREATE INDEX "SubAgentDonor_subAgentId_idx" ON "SubAgentDonor"("subAgentId");

-- CreateIndex
CREATE INDEX "SubAgentDonor_aadhaarNumber_idx" ON "SubAgentDonor"("aadhaarNumber");

-- AddForeignKey
ALTER TABLE "SubAgentDonor" ADD CONSTRAINT "SubAgentDonor_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "DonorRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubAgentDonor" ADD CONSTRAINT "SubAgentDonor_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "Center"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubAgentDonor" ADD CONSTRAINT "SubAgentDonor_subAgentId_fkey" FOREIGN KEY ("subAgentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
