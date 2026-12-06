-- AlterTable
ALTER TABLE "DocumentRequest" ADD COLUMN     "platformCfOrderId" TEXT,
ADD COLUMN     "platformPaymentSessionId" TEXT,
ADD COLUMN     "policyCfOrderId" TEXT,
ADD COLUMN     "policyPaymentSessionId" TEXT;

-- CreateIndex
CREATE INDEX "DocumentRequest_platformCfOrderId_idx" ON "DocumentRequest"("platformCfOrderId");

-- CreateIndex
CREATE INDEX "DocumentRequest_policyCfOrderId_idx" ON "DocumentRequest"("policyCfOrderId");
