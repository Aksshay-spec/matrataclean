-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'AGENT', 'SUB_AGENT', 'CENTER');

-- CreateEnum
CREATE TYPE "DonorStatus" AS ENUM ('PENDING', 'UNDER_VERIFICATION', 'APPROVED', 'REJECTED', 'ASSIGNED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "CenterStatus" AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('REQUESTED', 'PENDING', 'APPROVED', 'ASSIGNED', 'IN_PROCESS', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "phoneNumber" TEXT,
    "passwordHash" TEXT,
    "role" "UserRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mustResetPassword" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Center" (
    "id" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "centerName" TEXT NOT NULL,
    "doctorName" TEXT,
    "counsellorName" TEXT,
    "contactPerson" TEXT,
    "mobileNumber" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "status" "CenterStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "Center_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessRule" (
    "id" TEXT NOT NULL,
    "centerId" TEXT NOT NULL,
    "creditLimit" DECIMAL(12,2),
    "tcs" DECIMAL(5,2),
    "costPerDonor" DECIMAL(12,2),
    "costPerDonorDocument" DECIMAL(12,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Donor" (
    "id" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "aadhaarNumber" TEXT NOT NULL,
    "status" "DonorStatus" NOT NULL DEFAULT 'PENDING',
    "spouseName" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "maritalStatus" TEXT,
    "religion" TEXT,
    "qualification" TEXT,
    "occupation" TEXT,
    "monthlyIncome" INTEGER,
    "mobileNumber" TEXT,
    "email" TEXT,
    "address" TEXT,
    "city" TEXT,
    "state" TEXT,
    "createdById" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Donor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonorMedical" (
    "id" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "hivStatus" TEXT,
    "hbsAgStatus" TEXT,
    "hcvStatus" TEXT,
    "vdrlStatus" TEXT,
    "bloodGroup" TEXT,
    "hemoglobin" TEXT,
    "medicalHistory" TEXT,
    "familyMedicalHistory" TEXT,
    "pulse" INTEGER,
    "bloodPressure" TEXT,
    "temperature" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DonorMedical_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonorDocument" (
    "id" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "consentFormNumber" TEXT,
    "consentGiven" BOOLEAN NOT NULL DEFAULT false,
    "declarationSigned" BOOLEAN NOT NULL DEFAULT false,
    "aadhaarAttached" BOOLEAN NOT NULL DEFAULT false,
    "medicalReportsAttached" BOOLEAN NOT NULL DEFAULT false,
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "healthReports" TEXT,

    CONSTRAINT "DonorDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonorStatusHistory" (
    "id" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "oldStatus" "DonorStatus",
    "newStatus" "DonorStatus" NOT NULL,
    "remarks" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DonorStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonorRequest" (
    "id" TEXT NOT NULL,
    "displayCode" TEXT NOT NULL,
    "centerId" TEXT NOT NULL,
    "requestedById" TEXT,
    "donorId" TEXT,
    "status" "RequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "remarks" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DonorRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DonorAssignment" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "assignedById" TEXT,
    "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DonorAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequestHistory" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "oldStatus" "RequestStatus",
    "newStatus" "RequestStatus" NOT NULL,
    "remarks" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequestHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_displayCode_key" ON "User"("displayCode");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_phoneNumber_key" ON "User"("phoneNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Center_displayCode_key" ON "Center"("displayCode");

-- CreateIndex
CREATE UNIQUE INDEX "Center_userId_key" ON "Center"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessRule_centerId_key" ON "BusinessRule"("centerId");

-- CreateIndex
CREATE UNIQUE INDEX "Donor_displayCode_key" ON "Donor"("displayCode");

-- CreateIndex
CREATE UNIQUE INDEX "Donor_aadhaarNumber_key" ON "Donor"("aadhaarNumber");

-- CreateIndex
CREATE UNIQUE INDEX "DonorMedical_donorId_key" ON "DonorMedical"("donorId");

-- CreateIndex
CREATE UNIQUE INDEX "DonorDocument_donorId_key" ON "DonorDocument"("donorId");

-- CreateIndex
CREATE UNIQUE INDEX "DonorRequest_displayCode_key" ON "DonorRequest"("displayCode");

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Center" ADD CONSTRAINT "Center_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessRule" ADD CONSTRAINT "BusinessRule_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "Center"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorMedical" ADD CONSTRAINT "DonorMedical_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "Donor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorDocument" ADD CONSTRAINT "DonorDocument_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "Donor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorStatusHistory" ADD CONSTRAINT "DonorStatusHistory_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "Donor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorRequest" ADD CONSTRAINT "DonorRequest_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "Center"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorAssignment" ADD CONSTRAINT "DonorAssignment_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "Donor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DonorAssignment" ADD CONSTRAINT "DonorAssignment_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "DonorRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RequestHistory" ADD CONSTRAINT "RequestHistory_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "DonorRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
