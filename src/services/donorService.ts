// frontend/src/services/donorService.ts
import { api } from "@/lib/api";

export type DonorMedical = {
  hivStatus?: string | null;
  hbsAgStatus?: string | null;
  hcvStatus?: string | null;
  vdrlStatus?: string | null;
  bloodGroup?: string | null;
  hemoglobin?: string | null;
  medicalHistory?: string | null;
  familyMedicalHistory?: string | null;
  pulse?: number | null;
  bloodPressure?: string | null;
  temperature?: number | null;

  // NEW — Form-M1 medical questionnaire (history)
  childAbnormalityHistory?: string | null;
  bloodTransfusionHistory?: string | null;
  substanceAbuseHistory?: string | null;
  geneticAbnormalityHistory?: string | null;

  // NEW — Form-M1 lab investigations — "report attached" checkboxes
  totalRBCCountDone?: boolean | null;
  totalWBCCountDone?: boolean | null;
  differentialWBCCountDone?: boolean | null;
  plateletCountDone?: boolean | null;
  peripheralSmearDone?: boolean | null;
  randomBloodSugarDone?: boolean | null;
  bloodUreaDone?: boolean | null;
  serumCreatinineDone?: boolean | null;
  sgptDone?: boolean | null;
  urineExaminationDone?: boolean | null;
  hemoglobinA2ThalassemiaDone?: boolean | null;
  stdTestDone?: boolean | null;
  otherSpecificTestsDone?: boolean | null;

  // NEW — Form-M1 detailed physical examination — same pattern
  respiratorySystemDone?: boolean | null;
  cardiovascularSystemDone?: boolean | null;
  perAbdominalExaminationDone?: boolean | null;
  otherSystemExaminationDone?: boolean | null;
};

export type DonorDocument = {
  consentFormNumber?: string | null;
  consentGiven?: boolean | null;
  declarationSigned?: boolean | null;
  aadhaarAttached?: boolean | null;
  medicalReportsAttached?: boolean | null;
  healthReports?: string | null;
  remarks?: string | null;
};

export type DonorCreatedBy = {
  id: string;
  name: string;
  role: "ADMIN" | "AGENT" | "SUB_AGENT" | "CENTER";
  displayCode: string;
} | null;

// NEW — the Bank a donor belongs to (null = Matrata's own donor).
export type DonorBank = {
  id: string;
  name: string;
  displayCode?: string;
} | null;

// The bank the ADMIN applied in the top bar is persisted by
// SelectedBankContext under this key ("MATRATA" is never stored).
const SELECTED_BANK_STORAGE_KEY = "matrata-selected-bank";

function getAppliedBankId(): string | undefined {
  try {
    return localStorage.getItem(SELECTED_BANK_STORAGE_KEY) || undefined;
  } catch {
    return undefined;
  }
}

export type Donor = {
  id: string;
  displayCode?: string;

  aadhaarNumber: string;
  fullName: string;

  dob?: string | null;

  photoUrl?: string | null;

  spouseName?: string | null;
  maritalStatus?: string | null;
  religion?: string | null;
  qualification?: string | null;
  occupation?: string | null;
  monthlyIncome?: number | null;

  mobileNumber?: string | null;
  email?: string | null;

  state?: string | null;
  city?: string | null;
  address?: string | null;

  status?: string;

  // physical characteristics
  height?: string | null;
  weight?: string | null;
  bodyBuilt?: string | null;
  hairColour?: string | null;
  eyeColour?: string | null;
  skinTone?: string | null;
  numberOfChildren?: string | null; // total (boys + girls)
  numberOfBoys?: number | null;
  numberOfGirls?: number | null;

  // clinic / recruitment context
  doctorName?: string | null;
  counsellorName?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
  clinicRegistrationNo?: string | null;
  consultationDate?: string | null;
  recruitmentDate?: string | null;
  supplyDate?: string | null;
  formFiledBy?: string | null;

  // NEW — Form-M1 "Basic Information"
  placeOfBirth?: string | null;
  spouseEducation?: string | null;
  spouseOccupation?: string | null;
  isSpouseNominee?: boolean | null;
  // NEW — nominee details (pre-fill the admin "Pay Policy Charge" form)
  nomineeName?: string | null;
  nomineeRelation?: string | null;
  nomineeDob?: string | null; // "YYYY-MM-DD"
  nomineeGender?: string | null;
  nomineePinCode?: string | null;

  // NEW — Form-M1 "History" — obstetric & reproductive history
  numberOfDeliveries?: number | null;
  numberOfAbortions?: number | null;
  menstrualHistory?: string | null;
  contraceptiveHistory?: string | null;

  // NEW — Form-14A fields
  recruiterName?: string | null;
  artClinicRegistrationNo?: string | null;
  receiptNumber?: string | null;

  medicalDetails?: DonorMedical | null;
  documentDetails?: DonorDocument | null;
  bloodGroup?: string | null;
  createdBy?: DonorCreatedBy; // NEW
  bank?: DonorBank; // NEW — bank this donor belongs to
};

function toDateInput(v: any): string | null {
  return v ? new Date(v).toISOString().slice(0, 10) : null;
}

function mapDonor(donor: any): Donor {
  return {
    id: donor.id,
    displayCode: donor.displayCode,
    aadhaarNumber: donor.aadhaarNumber,
    fullName: donor.fullName,
    dob: toDateInput(donor.dateOfBirth),
    photoUrl: donor.photoUrl ?? null,
    spouseName: donor.spouseName ?? null,
    maritalStatus: donor.maritalStatus ?? null,
    religion: donor.religion ?? null,
    qualification: donor.qualification ?? null,
    occupation: donor.occupation ?? null,
    monthlyIncome: donor.monthlyIncome ?? null,
    mobileNumber: donor.mobileNumber ?? null,
    email: donor.email ?? null,
    state: donor.state ?? null,
    city: donor.city ?? null,
    address: donor.address ?? null,
    status: donor.status,

    height: donor.height ?? null,
    weight: donor.weight ?? null,
    bodyBuilt: donor.bodyBuilt ?? null,
    hairColour: donor.hairColour ?? null,
    eyeColour: donor.eyeColour ?? null,
    skinTone: donor.skinTone ?? null,
    numberOfChildren: donor.numberOfChildren ?? null,
    numberOfBoys: donor.numberOfBoys ?? null,
    numberOfGirls: donor.numberOfGirls ?? null,

    doctorName: donor.doctorName ?? null,
    counsellorName: donor.counsellorName ?? null,
    clinicName: donor.clinicName ?? null,
    clinicAddress: donor.clinicAddress ?? null,
    clinicRegistrationNo: donor.clinicRegistrationNo ?? null,
    consultationDate: toDateInput(donor.consultationDate),
    recruitmentDate: toDateInput(donor.recruitmentDate),
    supplyDate: toDateInput(donor.supplyDate),
    formFiledBy: donor.formFiledBy ?? null,

    placeOfBirth: donor.placeOfBirth ?? null,
    spouseEducation: donor.spouseEducation ?? null,
    spouseOccupation: donor.spouseOccupation ?? null,
    isSpouseNominee: donor.isSpouseNominee ?? false,
    nomineeName: donor.nomineeName ?? null,
    nomineeRelation: donor.nomineeRelation ?? null,
    nomineeDob: donor.nomineeDob ?? null,
    nomineeGender: donor.nomineeGender ?? null,
    nomineePinCode: donor.nomineePinCode ?? null,

    numberOfDeliveries: donor.numberOfDeliveries ?? null,
    numberOfAbortions: donor.numberOfAbortions ?? null,
    menstrualHistory: donor.menstrualHistory ?? null,
    contraceptiveHistory: donor.contraceptiveHistory ?? null,

    recruiterName: donor.recruiterName ?? null,
    artClinicRegistrationNo: donor.artClinicRegistrationNo ?? null,
    receiptNumber: donor.receiptNumber ?? null,

    medicalDetails: donor.medicalDetails ?? null,
    documentDetails: donor.documentDetails ?? null,
    bloodGroup: donor.medicalDetails?.bloodGroup ?? null,

    // NEW — backend returns `creator` (the Prisma relation name); map it
    // to the friendlier `createdBy` on the frontend type.
    createdBy: donor.creator
      ? {
          id: donor.creator.id,
          name: donor.creator.name,
          role: donor.creator.role,
          displayCode: donor.creator.displayCode,
        }
      : null,

    // NEW — bank the donor belongs to (shown as "Super Admin (Bank)").
    bank: donor.bank
      ? {
          id: donor.bank.id,
          name: donor.bank.name,
          displayCode: donor.bank.displayCode,
        }
      : null,
  };
}

// the fixed set of health-report document slots, in display order.
// Must match server/modules/donor/types/donor.types.ts::HEALTH_REPORT_DOCUMENT_KEYS.
const HEALTH_REPORT_DOCUMENT_KEYS = [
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

export type HealthReportDocumentEntry = {
  key: string;
  label: string;
  url: string;
};

export function parseHealthReports(
  raw?: string | null,
): HealthReportDocumentEntry[] {
  if (!raw) return [];

  const map: Record<string, string> = {};
  const pattern = /(\w+)="([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    const [, key, value] = match;
    if (value) map[key] = value;
  }

  return HEALTH_REPORT_DOCUMENT_KEYS.filter((key) => map[key]).map((key) => ({
    key,
    label: `Document ${key.replace("document", "")}`,
    url: map[key],
  }));
}

// ── Donor Create/Edit form data shape ────────────────────────────────────
// Shared by donorService.create() and donorService.update() (used by
// DonorCreate.tsx and DonorEdit.tsx respectively).
export type DonorFormData = {
  // Step 1 — Donor fields
  aadhaar: string;
  name: string;
  dob: string;
  mobileNumber: string;
  email: string;
  spouseName: string;
  maritalStatus: string;
  religion: string;
  qualification: string;
  occupation: string;
  monthlyIncome: string;
  state: string;
  city: string;
  address: string;

  // physical characteristics
  height: string;
  weight: string;
  bodyBuilt: string;
  hairColour: string;
  eyeColour: string;
  skinTone: string;
  numberOfChildren: string;
  // NEW — children split by gender (numberOfChildren = total)
  numberOfBoys?: string;
  numberOfGirls?: string;

  // clinic / recruitment context
  doctorName: string;
  counsellorName: string;
  clinicName: string;
  clinicAddress: string;
  clinicRegistrationNo: string;
  consultationDate: string;
  recruitmentDate: string;
  supplyDate: string;
  formFiledBy: string;

  // Form-M1 "Basic Information"
  placeOfBirth: string;
  spouseEducation: string;
  spouseOccupation: string;
  // NEW — checkbox on Step 1: mark the spouse as the policy-charge nominee.
  isSpouseNominee?: boolean;
  // NEW — nominee details (mirror the admin "Pay Policy Charge" form)
  nomineeName?: string;
  nomineeRelation?: string;
  nomineeDob?: string; // "YYYY-MM-DD"
  nomineeGender?: string;
  nomineePinCode?: string;

  // Form-14A fields
  recruiterName: string;
  artClinicRegistrationNo: string;
  receiptNumber: string;

  // Step 2 — Obstetric & reproductive history (Donor-level)
  numberOfDeliveries: string;
  numberOfAbortions: string;
  menstrualHistory: string;
  contraceptiveHistory: string;

  // Step 2 — DonorMedical fields
  hivStatus: string;
  hbsAgStatus: string;
  hcvStatus: string;
  vdrlStatus: string;
  bloodGroup: string;
  hemoglobin: string;
  medicalHistory: string;
  familyMedicalHistory: string;
  pulse: string;
  bloodPressure: string;
  temperature: string;

  // Form-M1 medical questionnaire (history)
  childAbnormalityHistory: string;
  bloodTransfusionHistory: string;
  substanceAbuseHistory: string;
  geneticAbnormalityHistory: string;

  // Form-M1 lab investigations ("report attached" checkboxes)
  totalRBCCountDone: boolean;
  totalWBCCountDone: boolean;
  differentialWBCCountDone: boolean;
  plateletCountDone: boolean;
  peripheralSmearDone: boolean;
  randomBloodSugarDone: boolean;
  bloodUreaDone: boolean;
  serumCreatinineDone: boolean;
  sgptDone: boolean;
  urineExaminationDone: boolean;
  hemoglobinA2ThalassemiaDone: boolean;
  stdTestDone: boolean;
  otherSpecificTestsDone: boolean;

  // Form-M1 detailed physical examination
  respiratorySystemDone: boolean;
  cardiovascularSystemDone: boolean;
  perAbdominalExaminationDone: boolean;
  otherSystemExaminationDone: boolean;

  // Step 3 — DonorDocument fields
  consentFormNumber: string;
  consentGiven: boolean;
  declarationSigned: boolean;
  aadhaarAttached: boolean;
  medicalReportsAttached: boolean;
  remarks: string;
};

// Builds the API payload (Donor + medicalDetails + documentDetails) from
// the flat form data shape above. Used by both create (POST) and update
// (PUT) so the mapping logic only has to live in one place.
function buildDonorPayload(data: DonorFormData): Record<string, any> {
  const hasMedical =
    data.hivStatus ||
    data.hbsAgStatus ||
    data.hcvStatus ||
    data.vdrlStatus ||
    data.bloodGroup ||
    data.hemoglobin ||
    data.medicalHistory ||
    data.familyMedicalHistory ||
    data.pulse ||
    data.bloodPressure ||
    data.temperature ||
    data.childAbnormalityHistory ||
    data.bloodTransfusionHistory ||
    data.substanceAbuseHistory ||
    data.geneticAbnormalityHistory ||
    data.totalRBCCountDone ||
    data.totalWBCCountDone ||
    data.differentialWBCCountDone ||
    data.plateletCountDone ||
    data.peripheralSmearDone ||
    data.randomBloodSugarDone ||
    data.bloodUreaDone ||
    data.serumCreatinineDone ||
    data.sgptDone ||
    data.urineExaminationDone ||
    data.hemoglobinA2ThalassemiaDone ||
    data.stdTestDone ||
    data.otherSpecificTestsDone ||
    data.respiratorySystemDone ||
    data.cardiovascularSystemDone ||
    data.perAbdominalExaminationDone ||
    data.otherSystemExaminationDone;

  const hasDocument =
    data.consentFormNumber ||
    data.consentGiven ||
    data.declarationSigned ||
    data.aadhaarAttached ||
    data.medicalReportsAttached ||
    data.remarks;

  const payload: Record<string, any> = {
    fullName: data.name,
    aadhaarNumber: data.aadhaar,
    dateOfBirth: data.dob || undefined,
    mobileNumber: data.mobileNumber || undefined,
    email: data.email || undefined,
    spouseName: data.spouseName || undefined,
    maritalStatus: data.maritalStatus || undefined,
    religion: data.religion || undefined,
    qualification: data.qualification || undefined,
    occupation: data.occupation || undefined,
    monthlyIncome: data.monthlyIncome
      ? parseInt(data.monthlyIncome, 10)
      : undefined,
    state: data.state || undefined,
    city: data.city || undefined,
    address: data.address || undefined,

    height: data.height || undefined,
    weight: data.weight || undefined,
    bodyBuilt: data.bodyBuilt || undefined,
    hairColour: data.hairColour || undefined,
    eyeColour: data.eyeColour || undefined,
    skinTone: data.skinTone || undefined,
    numberOfChildren: data.numberOfChildren || undefined,
    numberOfBoys:
      data.numberOfBoys !== undefined && data.numberOfBoys !== ""
        ? parseInt(data.numberOfBoys, 10)
        : undefined,
    numberOfGirls:
      data.numberOfGirls !== undefined && data.numberOfGirls !== ""
        ? parseInt(data.numberOfGirls, 10)
        : undefined,

    doctorName: data.doctorName || undefined,
    counsellorName: data.counsellorName || undefined,
    clinicName: data.clinicName || undefined,
    clinicAddress: data.clinicAddress || undefined,
    clinicRegistrationNo: data.clinicRegistrationNo || undefined,
    consultationDate: data.consultationDate || undefined,
    recruitmentDate: data.recruitmentDate || undefined,
    supplyDate: data.supplyDate || undefined,
    formFiledBy: data.formFiledBy || undefined,

    placeOfBirth: data.placeOfBirth || undefined,
    spouseEducation: data.spouseEducation || undefined,
    spouseOccupation: data.spouseOccupation || undefined,
    isSpouseNominee: data.isSpouseNominee,
    // undefined = leave as is; blank string = clear the saved value (null)
    nomineeName:
      data.nomineeName === undefined ? undefined : data.nomineeName.trim() || null,
    nomineeRelation:
      data.nomineeRelation === undefined
        ? undefined
        : data.nomineeRelation.trim() || null,
    nomineeDob:
      data.nomineeDob === undefined ? undefined : data.nomineeDob || null,
    nomineeGender:
      data.nomineeGender === undefined ? undefined : data.nomineeGender || null,
    nomineePinCode:
      data.nomineePinCode === undefined
        ? undefined
        : data.nomineePinCode.trim() || null,

    numberOfDeliveries: data.numberOfDeliveries
      ? parseInt(data.numberOfDeliveries, 10)
      : undefined,
    numberOfAbortions: data.numberOfAbortions
      ? parseInt(data.numberOfAbortions, 10)
      : undefined,
    menstrualHistory: data.menstrualHistory || undefined,
    contraceptiveHistory: data.contraceptiveHistory || undefined,

    recruiterName: data.recruiterName || undefined,
    artClinicRegistrationNo: data.artClinicRegistrationNo || undefined,
    receiptNumber: data.receiptNumber || undefined,
  };

  if (hasMedical) {
    payload.medicalDetails = {
      hivStatus: data.hivStatus || undefined,
      hbsAgStatus: data.hbsAgStatus || undefined,
      hcvStatus: data.hcvStatus || undefined,
      vdrlStatus: data.vdrlStatus || undefined,
      bloodGroup: data.bloodGroup || undefined,
      hemoglobin: data.hemoglobin || undefined,
      medicalHistory: data.medicalHistory || undefined,
      familyMedicalHistory: data.familyMedicalHistory || undefined,
      pulse: data.pulse ? parseInt(data.pulse, 10) : undefined,
      bloodPressure: data.bloodPressure || undefined,
      temperature: data.temperature ? parseFloat(data.temperature) : undefined,

      childAbnormalityHistory: data.childAbnormalityHistory || undefined,
      bloodTransfusionHistory: data.bloodTransfusionHistory || undefined,
      substanceAbuseHistory: data.substanceAbuseHistory || undefined,
      geneticAbnormalityHistory: data.geneticAbnormalityHistory || undefined,

      totalRBCCountDone: data.totalRBCCountDone,
      totalWBCCountDone: data.totalWBCCountDone,
      differentialWBCCountDone: data.differentialWBCCountDone,
      plateletCountDone: data.plateletCountDone,
      peripheralSmearDone: data.peripheralSmearDone,
      randomBloodSugarDone: data.randomBloodSugarDone,
      bloodUreaDone: data.bloodUreaDone,
      serumCreatinineDone: data.serumCreatinineDone,
      sgptDone: data.sgptDone,
      urineExaminationDone: data.urineExaminationDone,
      hemoglobinA2ThalassemiaDone: data.hemoglobinA2ThalassemiaDone,
      stdTestDone: data.stdTestDone,
      otherSpecificTestsDone: data.otherSpecificTestsDone,

      respiratorySystemDone: data.respiratorySystemDone,
      cardiovascularSystemDone: data.cardiovascularSystemDone,
      perAbdominalExaminationDone: data.perAbdominalExaminationDone,
      otherSystemExaminationDone: data.otherSystemExaminationDone,
    };
  }

  if (hasDocument) {
    payload.documentDetails = {
      consentFormNumber: data.consentFormNumber || undefined,
      consentGiven: data.consentGiven,
      declarationSigned: data.declarationSigned,
      aadhaarAttached: data.aadhaarAttached,
      medicalReportsAttached: data.medicalReportsAttached,
      remarks: data.remarks || undefined,
    };
  }

  return payload;
}

export const donorService = {
  // bankId: "MATRATA" or a bank id (ADMIN only — ignored by the server for
  // other roles). Omit it to get every donor.
  async list(opts: { bankId?: string } = {}): Promise<Donor[]> {
    const response = await api.get("/donors", {
      params: { bankId: opts.bankId || undefined },
    });
    const donors: any[] = response.data?.data ?? [];
    return donors.map(mapDonor);
  },

  async search(opts: { aadhaar?: string }): Promise<Donor[]> {
    const response = await api.get("/donors", {
      params: { aadhaar: opts.aadhaar || undefined, page: 1, limit: 1000 },
    });
    const donors: any[] = response.data?.data ?? [];
    return donors.map(mapDonor);
  },

  async findByAadhaar(aadhaar: string): Promise<Donor | null> {
    const response = await api.get("/donors");
    const donors: any[] = response.data.data || [];
    const exact = donors.find((d) => d.aadhaarNumber === aadhaar);
    return exact ? mapDonor(exact) : null;
  },

  // existence-only check, safe for any role.
  async checkAadhaarExists(aadhaar: string): Promise<boolean> {
    const response = await api.get(`/donors/check-aadhaar/${aadhaar}`);
    return Boolean(response.data?.data?.exists);
  },

  async create(data: DonorFormData) {
    const payload = buildDonorPayload(data);
    // NEW — when the admin has a bank applied in the top bar, the donor is
    // created under that bank. The server only honours this for ADMIN users
    // and verifies the id is a real bank.
    const bankId = getAppliedBankId();
    if (bankId) payload.bankId = bankId;
    const response = await api.post("/donors", payload);
    return response.data;
  },

  // NEW — ADMIN: fetch a single donor's full details (used to pre-fill
  // the DonorEdit form).
  async getById(id: string): Promise<Donor | null> {
    const response = await api.get(`/donors/${id}`);
    const donor = response.data?.data;
    return donor ? mapDonor(donor) : null;
  },

  // NEW — ADMIN: update an existing donor's details. Reuses the exact
  // same payload shape/building logic as `create`, just sent as a PUT to
  // the existing donor record instead of a POST creating a new one.
  async update(id: string, data: DonorFormData) {
    const payload = buildDonorPayload(data);
    const response = await api.put(`/donors/${id}`, payload);
    return response.data;
  },

  async stats() {
    const response = await api.get("/donors");
    const donors: any[] = response.data.data;

    const total = donors.length;
    const approved = donors.filter((d) => d.status === "APPROVED").length;
    const pending = donors.filter((d) => d.status === "PENDING").length;
    const assigned = donors.filter((d) => d.status === "ASSIGNED").length;

    return { total, approved, pending, assigned };
  },

  async uploadDonorPhoto(donorId: string, file: File) {
    const formData = new FormData();
    formData.append("photo", file);
    const response = await api.post(`/donors/${donorId}/photo`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return response.data;
  },

  async uploadHealthReports(donorId: string, formData: FormData) {
    const response = await api.post(
      `/donors/${donorId}/health-reports`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
      },
    );
    return response.data;
  },
  // NEW — ADMIN: change a donor's status.
  async updateStatus(
    donorId: string,
    status: string,
    remarks?: string,
  ): Promise<Donor> {
    const response = await api.patch(`/donors/${donorId}/status`, {
      status,
      remarks,
    });
    return mapDonor(response.data.data);
  },
};

export function calculateAge(dob?: string | null): {
  years: number;
  months: number;
  days: number;
} {
  if (!dob) return { years: 0, months: 0, days: 0 };

  const birth = new Date(dob);
  if (isNaN(birth.getTime())) return { years: 0, months: 0, days: 0 };

  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  let months = now.getMonth() - birth.getMonth();
  let days = now.getDate() - birth.getDate();

  if (days < 0) {
    months--;
    const prevMonthDays = new Date(
      now.getFullYear(),
      now.getMonth(),
      0,
    ).getDate();
    days += prevMonthDays;
  }
  if (months < 0) {
    years--;
    months += 12;
  }

  return { years, months, days };
}

export function formatAge(dob?: string | null): string {
  if (!dob) return "N/A";
  const { years, months, days } = calculateAge(dob);
  return `${years} Years ${months} Months ${days} Days`;
}