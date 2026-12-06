// server/modules/donor/validators/donor.validator.ts

import { z } from "zod";
import { DONOR_STATUS_VALUES } from "../types/donor.types";
const donorMedicalSchema = z.object({
  hivStatus: z.string().optional(),
  hbsAgStatus: z.string().optional(),
  hcvStatus: z.string().optional(),
  vdrlStatus: z.string().optional(),
  bloodGroup: z.string().optional(),
  hemoglobin: z.string().optional(),
  medicalHistory: z.string().optional(),
  familyMedicalHistory: z.string().optional(),
  pulse: z.number().optional(),
  bloodPressure: z.string().optional(),
  temperature: z.number().optional(),

  // NEW — Form-M1 medical questionnaire (history)
  childAbnormalityHistory: z.string().optional(),
  bloodTransfusionHistory: z.string().optional(),
  substanceAbuseHistory: z.string().optional(),
  geneticAbnormalityHistory: z.string().optional(),

  // NEW — Form-M1 lab investigations — "report attached" checkboxes
  totalRBCCountDone: z.boolean().optional(),
  totalWBCCountDone: z.boolean().optional(),
  differentialWBCCountDone: z.boolean().optional(),
  plateletCountDone: z.boolean().optional(),
  peripheralSmearDone: z.boolean().optional(),
  randomBloodSugarDone: z.boolean().optional(),
  bloodUreaDone: z.boolean().optional(),
  serumCreatinineDone: z.boolean().optional(),
  sgptDone: z.boolean().optional(),
  urineExaminationDone: z.boolean().optional(),
  hemoglobinA2ThalassemiaDone: z.boolean().optional(),
  stdTestDone: z.boolean().optional(),
  otherSpecificTestsDone: z.boolean().optional(),

  // NEW — Form-M1 detailed physical examination — same pattern
  respiratorySystemDone: z.boolean().optional(),
  cardiovascularSystemDone: z.boolean().optional(),
  perAbdominalExaminationDone: z.boolean().optional(),
  otherSystemExaminationDone: z.boolean().optional(),
});

const donorDocumentSchema = z.object({
  consentFormNumber: z.string().optional(),
  consentGiven: z.boolean().optional(),
  declarationSigned: z.boolean().optional(),
  aadhaarAttached: z.boolean().optional(),
  medicalReportsAttached: z.boolean().optional(),
  remarks: z.string().optional(),
});

const donorBaseSchema = z.object({
  fullName: z.string().trim().min(2),

  aadhaarNumber: z.string().trim().length(12),

  spouseName: z.string().optional(),
  dateOfBirth: z.coerce.date().optional(),
  maritalStatus: z.string().optional(),
  religion: z.string().optional(),
  qualification: z.string().optional(),
  occupation: z.string().optional(),
  monthlyIncome: z.number().optional(),
  mobileNumber: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),

  height: z.string().optional(),
  weight: z.string().optional(),
  bodyBuilt: z.string().optional(),
  hairColour: z.string().optional(),
  eyeColour: z.string().optional(),
  skinTone: z.string().optional(),
  numberOfChildren: z.string().optional(),
  // NEW — children split by gender (numberOfChildren stays the total).
  numberOfBoys: z.number().int().min(0).optional(),
  numberOfGirls: z.number().int().min(0).optional(),

  doctorName: z.string().optional(),
  counsellorName: z.string().optional(),
  clinicName: z.string().optional(),
  clinicAddress: z.string().optional(),
  clinicRegistrationNo: z.string().optional(),
  consultationDate: z.coerce.date().optional(),
  recruitmentDate: z.coerce.date().optional(),
  supplyDate: z.coerce.date().optional(),
  formFiledBy: z.string().optional(),

  placeOfBirth: z.string().optional(),
  spouseEducation: z.string().optional(),
  spouseOccupation: z.string().optional(),
  // NEW — admin marks the spouse as the nominee for the policy-charge flow.
  isSpouseNominee: z.boolean().optional(),

  // NEW — nominee details. Same rules as the admin "Pay Policy Charge"
  // form (policyCharge.validator.ts) so whatever is saved here is always
  // accepted there.
  // `null` clears a previously saved value (used by the Edit Donor page);
  // omitting the field leaves it untouched.
  nomineeName: z.string().trim().nullish(),
  nomineeRelation: z.string().trim().nullish(),
  nomineeDob: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Nominee DOB must be in YYYY-MM-DD format.")
    .nullish(),
  nomineeGender: z.enum(["Male", "Female", "Other"]).nullish(),
  nomineePinCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "PIN code must be 6 digits.")
    .nullish(),

  numberOfDeliveries: z.number().optional(),
  numberOfAbortions: z.number().optional(),
  menstrualHistory: z.string().optional(),
  contraceptiveHistory: z.string().optional(),

  recruiterName: z.string().optional(),
  artClinicRegistrationNo: z.string().optional(),
  receiptNumber: z.string().optional(),

  // NEW — which request (if any) this donor is being added for.
  requestId: z.string().uuid().optional(),

  medicalDetails: donorMedicalSchema.optional(),
  documentDetails: donorDocumentSchema.optional(),
});

export const updateDonorStatusSchema = z.object({
  status: z.enum(DONOR_STATUS_VALUES, {
    message: "Invalid donor status",
  }),
  remarks: z.string().trim().optional(),
});

// NEW — when the spouse is marked as the nominee, every nominee detail is
// mandatory (mirrors the donor forms). Runs on create AND update; on an
// update it only applies if the request itself sets `isSpouseNominee: true`,
// so partial updates that don't touch the nominee keep working.
const NOMINEE_REQUIRED_FIELDS = [
  "nomineeName",
  "nomineeRelation",
  "nomineeDob",
  "nomineeGender",
  "nomineePinCode",
] as const;

function requireNomineeWhenSpouse(
  data: Partial<Record<(typeof NOMINEE_REQUIRED_FIELDS)[number], unknown>> & {
    isSpouseNominee?: boolean;
  },
  ctx: z.RefinementCtx,
) {
  if (data.isSpouseNominee !== true) return;
  for (const field of NOMINEE_REQUIRED_FIELDS) {
    const value = data[field];
    if (value === undefined || value === null || String(value).trim() === "") {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: "Required when spouse is marked as nominee.",
      });
    }
  }
}

export const createDonorSchema = donorBaseSchema.superRefine(
  requireNomineeWhenSpouse,
);
export const updateDonorSchema = donorBaseSchema
  .partial()
  .superRefine(requireNomineeWhenSpouse);
export type UpdateDonorStatusRequest = z.infer<typeof updateDonorStatusSchema>;
export type CreateDonorRequest = z.infer<typeof createDonorSchema>;
export type UpdateDonorRequest = z.infer<typeof updateDonorSchema>;