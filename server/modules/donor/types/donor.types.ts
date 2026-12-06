// server/modules/donor/types/donor.types.ts
import type { UserRole } from "@prisma/client";

export interface MedicalDetailsInput {
  hivStatus?: string;
  hbsAgStatus?: string;
  hcvStatus?: string;
  vdrlStatus?: string;
  bloodGroup?: string;
  hemoglobin?: string;
  medicalHistory?: string;
  familyMedicalHistory?: string;
  pulse?: number;
  bloodPressure?: string;
  temperature?: number;

  childAbnormalityHistory?: string;
  bloodTransfusionHistory?: string;
  substanceAbuseHistory?: string;
  geneticAbnormalityHistory?: string;

  totalRBCCountDone?: boolean;
  totalWBCCountDone?: boolean;
  differentialWBCCountDone?: boolean;
  plateletCountDone?: boolean;
  peripheralSmearDone?: boolean;
  randomBloodSugarDone?: boolean;
  bloodUreaDone?: boolean;
  serumCreatinineDone?: boolean;
  sgptDone?: boolean;
  urineExaminationDone?: boolean;
  hemoglobinA2ThalassemiaDone?: boolean;
  stdTestDone?: boolean;
  otherSpecificTestsDone?: boolean;

  respiratorySystemDone?: boolean;
  cardiovascularSystemDone?: boolean;
  perAbdominalExaminationDone?: boolean;
  otherSystemExaminationDone?: boolean;
}

export interface DocumentDetailsInput {
  consentFormNumber?: string;
  consentGiven?: boolean;
  declarationSigned?: boolean;
  aadhaarAttached?: boolean;
  medicalReportsAttached?: boolean;
  healthReports?: string;
  remarks?: string;
}

export interface CreateDonorInput {
  fullName: string;
  aadhaarNumber: string;
  spouseName?: string;
  dateOfBirth?: Date;
  maritalStatus?: string;
  religion?: string;
  qualification?: string;
  occupation?: string;
  monthlyIncome?: number;
  mobileNumber?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;

  height?: string;
  weight?: string;
  bodyBuilt?: string;
  hairColour?: string;
  eyeColour?: string;
  skinTone?: string;
  numberOfChildren?: string;
  // NEW — children split by gender. `numberOfChildren` is kept as the total.
  numberOfBoys?: number;
  numberOfGirls?: number;

  doctorName?: string;
  counsellorName?: string;
  clinicName?: string;
  clinicAddress?: string;
  clinicRegistrationNo?: string;
  consultationDate?: Date;
  recruitmentDate?: Date;
  supplyDate?: Date;
  formFiledBy?: string;

  placeOfBirth?: string;
  spouseEducation?: string;
  spouseOccupation?: string;
  isSpouseNominee?: boolean;

  // NEW — nominee details (pre-fill the admin "Pay Policy Charge" form).
  // `null` = clear the saved value, `undefined` = leave it as it is.
  nomineeName?: string | null;
  nomineeRelation?: string | null;
  nomineeDob?: string | null; // "YYYY-MM-DD"
  nomineeGender?: "Male" | "Female" | "Other" | null;
  nomineePinCode?: string | null;

  numberOfDeliveries?: number;
  numberOfAbortions?: number;
  menstrualHistory?: string;
  contraceptiveHistory?: string;

  recruiterName?: string;
  artClinicRegistrationNo?: string;
  receiptNumber?: string;

  requestId?: string;

  medicalDetails?: MedicalDetailsInput;
  documentDetails?: DocumentDetailsInput;
}

export type UpdateDonorInput = Partial<Omit<CreateDonorInput, "aadhaarNumber">>;

/**
 * NEW — who is attributing this donor at creation time. Filled in by the
 * controller from `req.user` (set by `authenticate` middleware), never by
 * the request body — a client can't spoof who "created" a donor.
 *
 * `centerId` stays optional/separate: only CENTER-role creators resolve a
 * centerId (via their Center row); SUB_AGENT, AGENT, and ADMIN creators
 * leave it undefined. This is the seam that makes the same createDonor()
 * work for every role without a role-specific branch inside the service.
 */
export interface DonorAttribution {
  centerId?: string;
  createdById?: string;
  createdByRole?: UserRole;
  // NEW — the Bank this donor belongs to. Only ever set for an ADMIN who has
  // a bank applied in the top bar (resolved in the controller, never taken
  // blindly from the client). undefined = Matrata's own donor.
  bankId?: string;
}

export const HEALTH_REPORT_DOCUMENT_KEYS = [
  "document1",
  "document2",
  "document3",
  "document4",
  "document5",
  "document6",
  "document7",
  "document8",
  "document9",
  "document10",
] as const;

export type HealthReportDocumentKey =
  (typeof HEALTH_REPORT_DOCUMENT_KEYS)[number];

// NEW — the set of statuses an ADMIN can move a donor to, and the shape
// used to carry the update.
export const DONOR_STATUS_VALUES = [
  "PENDING",
  "UNDER_VERIFICATION",
  "APPROVED",
  "REJECTED",
  "ASSIGNED",
  "COMPLETED",
  "PICKED_UP",
] as const;

export type DonorStatusValue = (typeof DONOR_STATUS_VALUES)[number];

export interface UpdateDonorStatusInput {
  status: DonorStatusValue;
  remarks?: string;
}