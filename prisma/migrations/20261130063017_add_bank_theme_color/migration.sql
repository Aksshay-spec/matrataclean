-- CreateTable
CREATE TABLE "BankTheme" (
    "bankKey" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BankTheme_pkey" PRIMARY KEY ("bankKey")
);
