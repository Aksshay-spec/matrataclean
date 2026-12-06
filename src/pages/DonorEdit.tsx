// frontend/src/pages/DonorEdit.tsx
// Admin-only "Edit Donor" page. Same UI/form as DonorCreate.tsx, but:
//  - loads the existing donor's details on mount and pre-fills the form
//  - submits an update (PUT /donors/:id) instead of a create (POST /donors)
//  - shows existing photo / health-report documents, with the option to
//    replace them (leaving them untouched if the admin doesn't pick a
//    new file)
//  - includes the boys / girls split and the Nominee Details section
//    (all five nominee fields are mandatory once "Mark spouse as nominee"
//    is ticked), same as the add-donor pages
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Controller, useForm, type SubmitHandler } from "react-hook-form";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  ImagePlus,
  Loader2,
  Save,
  Upload,
  X,
} from "lucide-react";
import { HeightSelectField } from "@/components/HeightSelectField";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  INDIA_STATES,
  INDIA_STATES_CITIES,
  getAllCities,
} from "@/data/indiaStatesCities";
import {
  QUALIFICATION_OPTIONS,
  OCCUPATION_OPTIONS,
} from "@/data/qualificationOccupation";
import {
  donorService,
  calculateAge,
  formatAge,
  parseHealthReports,
} from "@/services/donorService";
import { centerService, type Center } from "@/services/centerService";
import { CenterComboboxField } from "@/components/CenterComboboxField";
import { toast } from "sonner";
import { ReligionSelectField } from "@/components/ReligionSelectField";
import {
  DOCUMENT_ACCEPT_ATTR,
  NOMINEE_GENDER_OPTIONS,
  NOMINEE_REQUIRED_MSG,
  PIN_CODE_ERROR,
  PIN_CODE_LEN,
  PIN_CODE_REGEX,
  isSupportedDocument,
  normalizeDocumentFile,
  sanitizeChildCount,
  toCount,
} from "@/lib/donorFormHelpers";
import { useSpouseNominee } from "@/hooks/useSpouseNominee";

const AADHAAR_LEN = 12;
// Health-report documents can be an image (JPEG / PNG / WEBP) or a PDF —
// the accepted types + validation live in "@/lib/donorFormHelpers".
const MAX_MB = 10;

// Donor photo — images only, single file.
const PHOTO_ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_MB = 5;

// ── Shared validation rules ──────────────────────────────────────────────
// Name fields (person names) — letters and spaces only, no digits/symbols.
const NAME_REGEX = /^[A-Za-z\s]+$/;
const NAME_ERROR = "Name can only contain letters and spaces";

// Indian mobile numbers: 10 digits, first digit 6-9.
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const MOBILE_ERROR = "Enter a valid 10-digit Indian mobile number";

// Health reports are 5 fixed single-document slots instead of a free
// multi-file dropzone. Each slot maps 1:1 to a form field (document1..document5)
// that the backend stores under that key in DonorDocument.healthReports.
const DOCUMENT_SLOT_KEYS = [
  "document1",
  "document2",
  "document3",
  "document4",
  "document5",
] as const;
type DocumentSlotKey = (typeof DOCUMENT_SLOT_KEYS)[number];

const DOCUMENT_SLOT_LABELS: Record<DocumentSlotKey, string> = {
  document1: "Document 1",
  document2: "Document 2",
  document3: "Document 3",
  document4: "Document 4",
  document5: "Document 5",
};

// ── Form field types (all steps share one react-hook-form instance) ─────────
type Step1Fields = {
  aadhaarNumber: string;
  fullName: string;
  mobileNumber: string;
  email: string;
  dateOfBirth: string;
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
  // children, split by gender (the total is worked out on save)
  numberOfBoys: string;
  numberOfGirls: string;

  // nominee (same inputs as the admin "Pay Policy Charge" page)
  isSpouseNominee: boolean;
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string;
  nomineeGender: string; // "" | "Male" | "Female" | "Other"
  nomineePinCode: string;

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

  // NEW — Form-M1 "Basic Information" fields
  placeOfBirth: string;
  spouseEducation: string;
  spouseOccupation: string;

  // NEW — Form-14A fields
  recruiterName: string;
  artClinicRegistrationNo: string;
  receiptNumber: string;
};

type Step2Fields = {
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

  // NEW — Form-M1 "History" — obstetric & reproductive history
  numberOfDeliveries: string;
  numberOfAbortions: string;
  menstrualHistory: string;
  contraceptiveHistory: string;

  // NEW — Form-M1 medical questionnaire (history)
  childAbnormalityHistory: string;
  bloodTransfusionHistory: string;
  substanceAbuseHistory: string;
  geneticAbnormalityHistory: string;

  // NEW — Form-M1 lab investigations. Reports themselves are uploaded as
  // documents in Step 3, so these are just "report attached" checkboxes.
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

  // NEW — Form-M1 detailed physical examination — same checkbox pattern
  respiratorySystemDone: boolean;
  cardiovascularSystemDone: boolean;
  perAbdominalExaminationDone: boolean;
  otherSystemExaminationDone: boolean;
};

type Step3Fields = {
  consentFormNumber: string;
  consentGiven: boolean;
  declarationSigned: boolean;
  aadhaarAttached: boolean;
  medicalReportsAttached: boolean;
  remarks: string;
};

type FormValues = Step1Fields & Step2Fields & Step3Fields;

// Field names in Step 1 that carry validation rules — these are what we
// re-check before allowing the user to move to Step 2.
const STEP1_VALIDATED_FIELDS: (keyof Step1Fields)[] = [
  "aadhaarNumber",
  "fullName",
  "mobileNumber",
  "email",
  "dateOfBirth",
  "monthlyIncome",
  "spouseName",
  "doctorName",
  "counsellorName",
  "formFiledBy",
  "recruiterName",
  "nomineeName",
  "nomineeRelation",
  "nomineeDob",
  "nomineeGender",
  "nomineePinCode",
];

const BODY_BUILT_OPTIONS = ["Slim", "Medium", "Athletic", "Heavy"];
const HAIR_COLOUR_OPTIONS = ["Black", "Brown", "Dark Brown", "Grey", "Other"];
const EYE_COLOUR_OPTIONS = ["Black", "Brown", "Hazel", "Grey", "Blue", "Other"];
const SKIN_TONE_OPTIONS = ["Fair", "Wheatish", "Dusky", "Dark"];

// Place of Birth: every city across every state, plus a catch-all "Others"
// for donors born outside the listed cities.
const PLACE_OF_BIRTH_OPTIONS = [...getAllCities(), "Others"];

// A single document slot's selected file preview.
type DocumentPreview = {
  file: File;
  objectUrl: string; // for images; empty for PDFs
  isPdf: boolean;
};

// Donor photo preview — always an image.
type PhotoPreview = {
  file: File;
  objectUrl: string;
};

const defaultValues: FormValues = {
  aadhaarNumber: "",
  fullName: "",
  mobileNumber: "",
  email: "",
  dateOfBirth: "",
  spouseName: "",
  maritalStatus: "",
  religion: "",
  qualification: "",
  occupation: "",
  monthlyIncome: "",
  state: "",
  city: "",
  address: "",

  height: "",
  weight: "",
  bodyBuilt: "",
  hairColour: "",
  eyeColour: "",
  skinTone: "",
  numberOfBoys: "0",
  numberOfGirls: "0",

  isSpouseNominee: false,
  nomineeName: "",
  nomineeRelation: "",
  nomineeDob: "",
  nomineeGender: "",
  nomineePinCode: "",

  doctorName: "",
  counsellorName: "",
  clinicName: "",
  clinicAddress: "",
  clinicRegistrationNo: "",
  consultationDate: "",
  recruitmentDate: "",
  supplyDate: "",
  formFiledBy: "",

  placeOfBirth: "",
  spouseEducation: "",
  spouseOccupation: "",

  recruiterName: "",
  artClinicRegistrationNo: "",
  receiptNumber: "",

  hivStatus: "",
  hbsAgStatus: "",
  hcvStatus: "",
  vdrlStatus: "",
  bloodGroup: "",
  hemoglobin: "",
  medicalHistory: "",
  familyMedicalHistory: "",
  pulse: "",
  bloodPressure: "",
  temperature: "",

  numberOfDeliveries: "",
  numberOfAbortions: "",
  menstrualHistory: "",
  contraceptiveHistory: "",

  childAbnormalityHistory: "",
  bloodTransfusionHistory: "",
  substanceAbuseHistory: "",
  geneticAbnormalityHistory: "",

  totalRBCCountDone: false,
  totalWBCCountDone: false,
  differentialWBCCountDone: false,
  plateletCountDone: false,
  peripheralSmearDone: false,
  randomBloodSugarDone: false,
  bloodUreaDone: false,
  serumCreatinineDone: false,
  sgptDone: false,
  urineExaminationDone: false,
  hemoglobinA2ThalassemiaDone: false,
  stdTestDone: false,
  otherSpecificTestsDone: false,

  respiratorySystemDone: false,
  cardiovascularSystemDone: false,
  perAbdominalExaminationDone: false,
  otherSystemExaminationDone: false,

  consentFormNumber: "",
  consentGiven: false,
  declarationSigned: false,
  aadhaarAttached: false,
  medicalReportsAttached: false,
  remarks: "",
};

const emptyDocumentSlots: Record<DocumentSlotKey, DocumentPreview | null> = {
  document1: null,
  document2: null,
  document3: null,
  document4: null,
  document5: null,
};

const MARITAL_STATUS_OPTIONS = [
  "Single",
  "Married",
  "Divorced",
  "Widowed",
  "Separated",
];
const BLOOD_GROUP_OPTIONS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const LAB_RESULT_OPTIONS = ["Positive", "Negative", "Not Tested"];
const STEP_TITLES = [
  "Personal Information",
  "Medical Details",
  "Document Details",
];

// Lab investigation checkboxes (Form-M1 items 22-33). Reports themselves
// are uploaded in Step 3; here we just confirm the test/report exists.
const LAB_INVESTIGATION_CHECKS: {
  name: keyof Step2Fields;
  label: string;
}[] = [
  { name: "totalRBCCountDone", label: "Total RBC Count" },
  { name: "totalWBCCountDone", label: "Total WBC Count" },
  { name: "differentialWBCCountDone", label: "Differential WBC Count" },
  { name: "plateletCountDone", label: "Platelet Count" },
  { name: "peripheralSmearDone", label: "Peripheral Smear" },
  { name: "randomBloodSugarDone", label: "Random Blood Sugar" },
  { name: "bloodUreaDone", label: "Blood Urea / Serum Creatinine" },
  { name: "serumCreatinineDone", label: "Serum Creatinine" },
  { name: "sgptDone", label: "SGPT" },
  { name: "urineExaminationDone", label: "Routine Urine Examination" },
  {
    name: "hemoglobinA2ThalassemiaDone",
    label: "Hemoglobin A2 (Thalassemia)",
  },
  { name: "stdTestDone", label: "Sexually Transmitted Diseases" },
  { name: "otherSpecificTestsDone", label: "Any Other Specific Test" },
];

// Detailed physical examination checkboxes (Form-M1 items 42-44 + Other
// Systems). Same "report attached" pattern as the lab investigations above.
const PHYSICAL_EXAM_CHECKS: {
  name: keyof Step2Fields;
  label: string;
}[] = [
  { name: "respiratorySystemDone", label: "Respiratory System" },
  { name: "cardiovascularSystemDone", label: "Cardiovascular System" },
  { name: "perAbdominalExaminationDone", label: "Per Abdominal Examination" },
  { name: "otherSystemExaminationDone", label: "Other System Examination" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ── Step indicator ────────────────────────────────────────────────────────────
function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2 mb-6">
      {STEP_TITLES.map((title, i) => {
        const step = i + 1;
        const active = step === current;
        const done = step < current;
        return (
          <div key={step} className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div
                className={[
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold border",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : done
                      ? "bg-primary/20 text-primary border-primary/30"
                      : "bg-muted text-muted-foreground border-border",
                ].join(" ")}
              >
                {step}
              </div>
              <span
                className={[
                  "text-sm hidden sm:inline",
                  active
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground",
                ].join(" ")}
              >
                {title}
              </span>
            </div>
            {i < STEP_TITLES.length - 1 && (
              <div className="h-px w-6 bg-border" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Field wrapper ─────────────────────────────────────────────────────────────
function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

// ── Donor photo upload (single image) ────────────────────────────────────────
function PhotoUploadField({
  preview,
  existingUrl,
  onSelect,
  onRemove,
  disabled,
}: {
  preview: PhotoPreview | null;
  // NEW — DonorEdit only: URL of the donor's currently saved photo (if any).
  // Shown until the admin picks a new file; picking a new file overrides it.
  existingUrl?: string | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
  disabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const validateAndSelect = (file: File) => {
    if (!PHOTO_ACCEPTED_TYPES.includes(file.type)) {
      toast.error(`"${file.name}" is not a supported image format.`);
      return;
    }
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      toast.error(`"${file.name}" exceeds ${MAX_PHOTO_MB} MB.`);
      return;
    }
    onSelect(file);
  };

  if (preview) {
    return (
      <div className="flex items-center gap-3 rounded-lg border bg-muted/30 p-2">
        <img
          src={preview.objectUrl}
          alt="Donor"
          className="h-20 w-20 rounded-md border object-cover"
        />
        <div className="min-w-0 flex-1">
          <p
            className="truncate text-xs font-medium text-foreground"
            title={preview.file.name}
          >
            {preview.file.name}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {formatBytes(preview.file.size)}
          </p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          title="Remove photo"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  // NEW — DonorEdit: no new file picked yet, but donor already has a photo
  // saved. Show it with a "Replace Photo" action instead of the dropzone.
  if (existingUrl) {
    return (
      <div className="flex items-center gap-3 rounded-lg border bg-muted/30 p-2">
        <img
          src={existingUrl}
          alt="Donor"
          className="h-20 w-20 rounded-md border object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-foreground">
            Current donor photo
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            Upload a new image to replace it.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 text-xs"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          Replace
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept={PHOTO_ACCEPTED_TYPES.join(",")}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.[0]) {
              validateAndSelect(e.target.files[0]);
              e.target.value = "";
            }
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files[0])
            validateAndSelect(e.dataTransfer.files[0]);
        }}
        className={[
          "flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-6 text-center transition-colors",
          dragging
            ? "border-primary bg-primary/5"
            : "cursor-pointer border-border bg-muted/20 hover:border-primary/60 hover:bg-primary/5",
        ].join(" ")}
      >
        <ImagePlus
          className={[
            "h-6 w-6",
            dragging ? "text-primary" : "text-muted-foreground",
          ].join(" ")}
        />
        <div>
          <p className="text-sm font-medium text-foreground">
            Click to browse or drag & drop
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            JPEG, PNG, WEBP · up to {MAX_PHOTO_MB} MB
          </p>
        </div>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={PHOTO_ACCEPTED_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            validateAndSelect(e.target.files[0]);
            e.target.value = "";
          }
        }}
      />
    </div>
  );
}

// ── A single health-report document slot (one file each) ────────────────────
function DocumentSlotField({
  label,
  preview,
  existingUrl,
  onSelect,
  onRemove,
  disabled,
}: {
  label: string;
  preview: DocumentPreview | null;
  // NEW — DonorEdit only: URL of the document already saved in this slot.
  existingUrl?: string | null;
  onSelect: (file: File) => void;
  onRemove: () => void;
  disabled: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const validateAndSelect = (rawFile: File) => {
    // Some browsers leave file.type empty for perfectly valid JPEG / PNG /
    // PDF files — work it out from the extension so they aren't rejected
    // (here, or by the server's MIME check).
    const file = normalizeDocumentFile(rawFile);
    if (!isSupportedDocument(file)) {
      toast.error(
        `"${file.name}" isn't supported. Upload an image (JPG, PNG, WEBP) or a PDF.`,
      );
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(`"${file.name}" exceeds ${MAX_MB} MB.`);
      return;
    }
    onSelect(file);
  };

  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}</Label>

      {preview ? (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/30 p-2">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/50">
            {preview.isPdf ? (
              <FileText className="h-6 w-6 text-red-400" />
            ) : (
              <img
                src={preview.objectUrl}
                alt={preview.file.name}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p
              className="truncate text-xs font-medium text-foreground"
              title={preview.file.name}
            >
              {preview.file.name}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              {formatBytes(preview.file.size)}
            </p>
          </div>
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            className="shrink-0 rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            title="Remove document"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : existingUrl ? (
        // NEW — DonorEdit: no new file picked yet, but this slot already has
        // a document saved. Show it with a "Replace" action.
        <div className="flex items-center gap-3 rounded-lg border bg-muted/30 p-2">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/50">
            <FileText className="h-6 w-6 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              Document already uploaded
            </p>
            <a
              href={existingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] text-primary underline"
            >
              View current file
            </a>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 text-xs"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            Replace
          </Button>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files[0])
              validateAndSelect(e.dataTransfer.files[0]);
          }}
          className={[
            "flex w-full items-center justify-center gap-2 rounded-lg border-2 border-dashed px-3 py-4 text-center transition-colors",
            dragging
              ? "border-primary bg-primary/5"
              : "cursor-pointer border-border bg-muted/20 hover:border-primary/60 hover:bg-primary/5",
          ].join(" ")}
        >
          <Upload
            className={[
              "h-4 w-4",
              dragging ? "text-primary" : "text-muted-foreground",
            ].join(" ")}
          />
          <span className="text-xs font-medium text-foreground">
            Click or drag an image / PDF here
          </span>
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={DOCUMENT_ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) {
            validateAndSelect(e.target.files[0]);
            e.target.value = "";
          }
        }}
      />
    </div>
  );
}

// ── A single "report attached" checkbox (lab investigations / physical exam) ─
function ReportCheckItem({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2 rounded-md border bg-muted/20 px-3 py-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(Boolean(v))}
      />
      <label htmlFor={id} className="text-sm cursor-pointer select-none">
        {label}
      </label>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DonorEdit() {
  const navigate = useNavigate();
  const { id: donorId } = useParams<{ id: string }>();

  const [step, setStep] = useState(1);
  // Old records only have a total children count (no boys / girls split).
  // Kept here so saving without entering the split doesn't wipe that total.
  const [legacyChildTotal, setLegacyChildTotal] = useState(0);
  const [saving, setSaving] = useState(false);

  // NEW — donor fetch state. The form only renders once the donor has
  // loaded, so react-hook-form's defaultValues can be seeded correctly.
  const [fetching, setFetching] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // 5 fixed health-report document slots (document1..document5) instead of
  // a variable-length file array. These only ever hold a *newly selected*
  // replacement file — the currently saved document (if any) is tracked
  // separately in `existingDocuments` below and shown until replaced.
  const [documentSlots, setDocumentSlots] =
    useState<Record<DocumentSlotKey, DocumentPreview | null>>(
      emptyDocumentSlots,
    );

  // Donor photo (single image) — same "new file only" pattern as above.
  const [photoPreview, setPhotoPreview] = useState<PhotoPreview | null>(null);

  // NEW — URLs of the donor's currently saved photo / health-report
  // documents, populated once the donor loads. Used purely for display
  // (pre-fill) until the admin picks a replacement file.
  const [existingPhotoUrl, setExistingPhotoUrl] = useState<string | null>(
    null,
  );
  const [existingDocuments, setExistingDocuments] = useState<
    Record<DocumentSlotKey, string | null>
  >({
    document1: null,
    document2: null,
    document3: null,
    document4: null,
    document5: null,
  });

  // NEW — remembers the donor's Aadhaar as loaded, so handleNext only
  // re-checks uniqueness if the admin actually changes it.
  const originalAadhaarRef = useRef<string>("");

  // ── react-hook-form ─────────────────────────────────────────────────────
  // mode: "onBlur" is what makes errors appear the moment a field loses
  // focus, instead of only when the Next / Save button is clicked.
  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    getValues,
    setValue,
    reset,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues>({
    mode: "onBlur",
    reValidateMode: "onBlur",
    defaultValues,
  });

  // NEW — load the donor's existing details and pre-fill the form.
  useEffect(() => {
    if (!donorId) {
      setFetchError("Missing donor id.");
      setFetching(false);
      return;
    }

    let cancelled = false;

    const loadDonor = async () => {
      setFetching(true);
      setFetchError(null);
      try {
        const donor = await donorService.getById(donorId);
        if (!donor || cancelled) return;

        const med = donor.medicalDetails ?? {};
        const doc = donor.documentDetails ?? {};

        // Records saved before the boys / girls split existed only carry a
        // total. Show the split blank for those (see legacyChildTotal).
        const legacyTotal = toCount(donor.numberOfChildren);
        const legacyChildOnly =
          donor.numberOfBoys == null &&
          donor.numberOfGirls == null &&
          legacyTotal > 0;
        setLegacyChildTotal(legacyChildOnly ? legacyTotal : 0);

        reset({
          ...defaultValues,
          aadhaarNumber: donor.aadhaarNumber ?? "",
          fullName: donor.fullName ?? "",
          mobileNumber: donor.mobileNumber ?? "",
          email: donor.email ?? "",
          dateOfBirth: donor.dob ?? "",
          spouseName: donor.spouseName ?? "",
          maritalStatus: donor.maritalStatus ?? "",
          religion: donor.religion ?? "",
          qualification: donor.qualification ?? "",
          occupation: donor.occupation ?? "",
          monthlyIncome:
            donor.monthlyIncome != null ? String(donor.monthlyIncome) : "",
          state: donor.state ?? "",
          city: donor.city ?? "",
          address: donor.address ?? "",

          height: donor.height ?? "",
          weight: donor.weight ?? "",
          bodyBuilt: donor.bodyBuilt ?? "",
          hairColour: donor.hairColour ?? "",
          eyeColour: donor.eyeColour ?? "",
          skinTone: donor.skinTone ?? "",
          numberOfBoys: legacyChildOnly ? "" : String(donor.numberOfBoys ?? 0),
          numberOfGirls: legacyChildOnly ? "" : String(donor.numberOfGirls ?? 0),

          isSpouseNominee: Boolean(donor.isSpouseNominee),
          nomineeName: donor.nomineeName ?? "",
          nomineeRelation: donor.nomineeRelation ?? "",
          nomineeDob: donor.nomineeDob ?? "",
          nomineeGender: donor.nomineeGender ?? "",
          nomineePinCode: donor.nomineePinCode ?? "",

          doctorName: donor.doctorName ?? "",
          counsellorName: donor.counsellorName ?? "",
          clinicName: donor.clinicName ?? "",
          clinicAddress: donor.clinicAddress ?? "",
          clinicRegistrationNo: donor.clinicRegistrationNo ?? "",
          consultationDate: donor.consultationDate ?? "",
          recruitmentDate: donor.recruitmentDate ?? "",
          supplyDate: donor.supplyDate ?? "",
          formFiledBy: donor.formFiledBy ?? "",

          placeOfBirth: donor.placeOfBirth ?? "",
          spouseEducation: donor.spouseEducation ?? "",
          spouseOccupation: donor.spouseOccupation ?? "",

          recruiterName: donor.recruiterName ?? "",
          artClinicRegistrationNo: donor.artClinicRegistrationNo ?? "",
          receiptNumber: donor.receiptNumber ?? "",

          numberOfDeliveries:
            donor.numberOfDeliveries != null
              ? String(donor.numberOfDeliveries)
              : "",
          numberOfAbortions:
            donor.numberOfAbortions != null
              ? String(donor.numberOfAbortions)
              : "",
          menstrualHistory: donor.menstrualHistory ?? "",
          contraceptiveHistory: donor.contraceptiveHistory ?? "",

          hivStatus: med.hivStatus ?? "",
          hbsAgStatus: med.hbsAgStatus ?? "",
          hcvStatus: med.hcvStatus ?? "",
          vdrlStatus: med.vdrlStatus ?? "",
          bloodGroup: med.bloodGroup ?? "",
          hemoglobin: med.hemoglobin ?? "",
          medicalHistory: med.medicalHistory ?? "",
          familyMedicalHistory: med.familyMedicalHistory ?? "",
          pulse: med.pulse != null ? String(med.pulse) : "",
          bloodPressure: med.bloodPressure ?? "",
          temperature: med.temperature != null ? String(med.temperature) : "",

          childAbnormalityHistory: med.childAbnormalityHistory ?? "",
          bloodTransfusionHistory: med.bloodTransfusionHistory ?? "",
          substanceAbuseHistory: med.substanceAbuseHistory ?? "",
          geneticAbnormalityHistory: med.geneticAbnormalityHistory ?? "",

          totalRBCCountDone: Boolean(med.totalRBCCountDone),
          totalWBCCountDone: Boolean(med.totalWBCCountDone),
          differentialWBCCountDone: Boolean(med.differentialWBCCountDone),
          plateletCountDone: Boolean(med.plateletCountDone),
          peripheralSmearDone: Boolean(med.peripheralSmearDone),
          randomBloodSugarDone: Boolean(med.randomBloodSugarDone),
          bloodUreaDone: Boolean(med.bloodUreaDone),
          serumCreatinineDone: Boolean(med.serumCreatinineDone),
          sgptDone: Boolean(med.sgptDone),
          urineExaminationDone: Boolean(med.urineExaminationDone),
          hemoglobinA2ThalassemiaDone: Boolean(
            med.hemoglobinA2ThalassemiaDone,
          ),
          stdTestDone: Boolean(med.stdTestDone),
          otherSpecificTestsDone: Boolean(med.otherSpecificTestsDone),

          respiratorySystemDone: Boolean(med.respiratorySystemDone),
          cardiovascularSystemDone: Boolean(med.cardiovascularSystemDone),
          perAbdominalExaminationDone: Boolean(
            med.perAbdominalExaminationDone,
          ),
          otherSystemExaminationDone: Boolean(med.otherSystemExaminationDone),

          consentFormNumber: doc.consentFormNumber ?? "",
          consentGiven: Boolean(doc.consentGiven),
          declarationSigned: Boolean(doc.declarationSigned),
          aadhaarAttached: Boolean(doc.aadhaarAttached),
          medicalReportsAttached: Boolean(doc.medicalReportsAttached),
          remarks: doc.remarks ?? "",
        });

        originalAadhaarRef.current = donor.aadhaarNumber ?? "";
        setExistingPhotoUrl(donor.photoUrl ?? null);

        const docs = parseHealthReports(doc.healthReports);
        const docMap: Record<DocumentSlotKey, string | null> = {
          document1: null,
          document2: null,
          document3: null,
          document4: null,
          document5: null,
        };
        docs.forEach((d) => {
          docMap[d.key as DocumentSlotKey] = d.url;
        });
        setExistingDocuments(docMap);
      } catch (err) {
        if (!cancelled) {
          setFetchError(
            (err as Error).message || "Failed to load donor details.",
          );
        }
      } finally {
        if (!cancelled) setFetching(false);
      }
    };

    loadDonor();
    return () => {
      cancelled = true;
    };
  }, [donorId, reset]);

  // Clean up object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      Object.values(documentSlots).forEach((p) => {
        if (p?.objectUrl) URL.revokeObjectURL(p.objectUrl);
      });
      if (photoPreview?.objectUrl) URL.revokeObjectURL(photoPreview.objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedState = watch("state");
  const dateOfBirth = watch("dateOfBirth");

  const cities = useMemo(
    () => (selectedState ? (INDIA_STATES_CITIES[selectedState] ?? []) : []),
    [selectedState],
  );

  // ── Clinic / Center picker ───────────────────────────────────────────────
  // Doctor / counsellor / clinic name / clinic address are no longer typed
  // in manually — they're pulled from an existing Center record once the
  // user picks one, and stay locked (disabled) even after autofill.
  const [centers, setCenters] = useState<Center[]>([]);
  const [centersLoading, setCentersLoading] = useState(true);
  const [selectedCenterCity, setSelectedCenterCity] = useState("");
  const [selectedCenterId, setSelectedCenterId] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await centerService.list();
        if (active) setCenters(data);
      } catch {
        if (active) toast.error("Failed to load centers");
      } finally {
        if (active) setCentersLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // NEW — DonorEdit only: once both the donor and the centers list have
  // loaded, try to pre-select the City / Center dropdowns by matching the
  // donor's already-saved Clinic Name against a center's name. This is a
  // best-effort match (older donors may not map to any current center) —
  // if nothing matches, the dropdowns stay empty and the previously saved
  // doctor/counsellor/clinic name/address values are simply left as-is
  // (still shown, still disabled) until the admin picks a center.
  useEffect(() => {
    if (fetching || centersLoading || centers.length === 0) return;
    if (selectedCenterId) return;
    const savedClinicName = watch("clinicName");
    if (!savedClinicName) return;
    const match = centers.find((c) => c.centerName === savedClinicName);
    if (match) {
      setSelectedCenterId(match.id);
      if (match.city) setSelectedCenterCity(match.city);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetching, centersLoading, centers]);

  const centerCities = useMemo(() => {
    const set = new Set<string>();
    centers.forEach((c) => {
      if (c.city) set.add(c.city);
    });
    return Array.from(set).sort();
  }, [centers]);

  const filteredCenters = useMemo(
    () =>
      selectedCenterCity
        ? centers.filter((c) => c.city === selectedCenterCity)
        : centers,
    [centers, selectedCenterCity],
  );

  const clearClinicFields = () => {
    setValue("doctorName", "", { shouldDirty: true });
    setValue("counsellorName", "", { shouldDirty: true });
    setValue("clinicName", "", { shouldDirty: true });
    setValue("clinicAddress", "", { shouldDirty: true });
  };

  const handleSelectCenterCity = (city: string) => {
    setSelectedCenterCity(city === "__ALL__" ? "" : city);
    setSelectedCenterId("");
    clearClinicFields();
  };

  const handleSelectCenter = (centerId: string) => {
    setSelectedCenterId(centerId);
    const center = centers.find((c) => c.id === centerId);
    if (!center) return;
    setValue("doctorName", center.doctorName ?? "", {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("counsellorName", center.counsellorName ?? "", {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("clinicName", center.centerName ?? "", { shouldDirty: true });
    setValue("clinicAddress", center.address ?? "", { shouldDirty: true });
  };

  // ── Children (boys / girls) ──────────────────────────────────────────────
  const boysCount = watch("numberOfBoys");
  const girlsCount = watch("numberOfGirls");
  const totalChildren = toCount(boysCount) + toCount(girlsCount);

  // ── Nominee ("Mark spouse as nominee" auto-fill) ────────────────────────
  const { isSpouseNominee, handleToggle: handleSpouseNomineeToggle } =
    useSpouseNominee({ watch, getValues, setValue, clearErrors });

  // All five nominee fields are mandatory while "Mark spouse as nominee" is
  // ticked (and optional otherwise). Reads the checkbox at validation time.
  const nomineeRequired = (v?: string) =>
    !getValues("isSpouseNominee") || !!v?.trim() || NOMINEE_REQUIRED_MSG;
  const maxNomineeDob = new Date().toISOString().split("T")[0];

  const today = new Date();

  const minDob = new Date(
    today.getFullYear() - 50,
    today.getMonth(),
    today.getDate(),
  )
    .toISOString()
    .split("T")[0];

  const maxDob = new Date(
    today.getFullYear() - 23,
    today.getMonth(),
    today.getDate(),
  )
    .toISOString()
    .split("T")[0];

  const ageBreakdown = dateOfBirth ? calculateAge(dateOfBirth) : null;

  // ── Donor photo handlers ─────────────────────────────────────────────────────
  const handleSelectPhoto = (file: File) => {
    setPhotoPreview((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return { file, objectUrl: URL.createObjectURL(file) };
    });
  };

  const handleRemovePhoto = () => {
    setPhotoPreview((prev) => {
      if (prev?.objectUrl) URL.revokeObjectURL(prev.objectUrl);
      return null;
    });
  };

  // ── Document slot handlers ───────────────────────────────────────────────────
  const handleSelectDocumentSlot = (slot: DocumentSlotKey, file: File) => {
    setDocumentSlots((prev) => {
      const current = prev[slot];
      if (current?.objectUrl) URL.revokeObjectURL(current.objectUrl);
      return {
        ...prev,
        [slot]: {
          file,
          objectUrl: file.type.startsWith("image/")
            ? URL.createObjectURL(file)
            : "",
          isPdf: file.type === "application/pdf",
        },
      };
    });
  };

  const handleRemoveDocumentSlot = (slot: DocumentSlotKey) => {
    setDocumentSlots((prev) => {
      const current = prev[slot];
      if (current?.objectUrl) URL.revokeObjectURL(current.objectUrl);
      return { ...prev, [slot]: null };
    });
  };

  // ── Next / Back ───────────────────────────────────────────────────────────
  const handleNext = async () => {
    if (step === 1) {
      // Re-validates just the Step 1 fields; because mode is "onBlur" these
      // will already show inline if the user tabbed through them, but this
      // is the final gate before moving on (e.g. a field never focused).
      const valid = await trigger(STEP1_VALIDATED_FIELDS);
      if (!valid) return;

      // NEW — DonorEdit: only re-check the Aadhaar-uniqueness constraint if
      // the admin actually changed it away from this donor's own Aadhaar.
      // Re-running the check unconditionally would always "find" this same
      // donor's record and (depending on backend semantics) could block
      // saving an otherwise-untouched Aadhaar.
      const aadhaarNumber = watch("aadhaarNumber");
      if (aadhaarNumber && aadhaarNumber !== originalAadhaarRef.current) {
        setSaving(true);
        try {
          const existing = await donorService.findByAadhaar(aadhaarNumber);
          if (existing && existing.id !== donorId) {
            setError("aadhaarNumber", {
              type: "manual",
              message: "A donor with this Aadhaar already exists",
            });
            return;
          }
        } catch {
          /* ignore */
        } finally {
          setSaving(false);
        }
      }
    }
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBack = () => {
    setStep((s) => s - 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── Submit ───────────────────────────────────────────────────────────────────
  const onSubmit: SubmitHandler<FormValues> = async (data) => {
    if (!donorId) {
      toast.error("Missing donor id.");
      return;
    }

    setSaving(true);
    try {
      // 1. Update the donor record. If the admin didn't touch a field, the
      // value we send back is simply the same value the form was pre-filled
      // with — so "no changes" round-trips as a no-op update.
      // Old record with only a total, and the boys / girls split left blank:
      // don't send the children fields at all, so the saved total is kept.
      const childrenUntouched =
        legacyChildTotal > 0 &&
        data.numberOfBoys === "" &&
        data.numberOfGirls === "";

      await donorService.update(donorId, {
        aadhaar: data.aadhaarNumber,
        name: data.fullName,
        dob: data.dateOfBirth,
        mobileNumber: data.mobileNumber,
        email: data.email,
        spouseName: data.spouseName,
        maritalStatus: data.maritalStatus,
        religion: data.religion,
        qualification: data.qualification,
        occupation: data.occupation,
        monthlyIncome: data.monthlyIncome,
        state: data.state,
        city: data.city,
        address: data.address,

        height: data.height,
        weight: data.weight,
        bodyBuilt: data.bodyBuilt,
        hairColour: data.hairColour,
        eyeColour: data.eyeColour,
        skinTone: data.skinTone,
        // total = boys + girls; the gender split is stored alongside it
        numberOfChildren: childrenUntouched
          ? ""
          : String(toCount(data.numberOfBoys) + toCount(data.numberOfGirls)),
        numberOfBoys: childrenUntouched
          ? undefined
          : String(toCount(data.numberOfBoys)),
        numberOfGirls: childrenUntouched
          ? undefined
          : String(toCount(data.numberOfGirls)),

        isSpouseNominee: data.isSpouseNominee,
        nomineeName: data.nomineeName.trim(),
        nomineeRelation: data.nomineeRelation.trim(),
        nomineeDob: data.nomineeDob,
        nomineeGender: data.nomineeGender,
        nomineePinCode: data.nomineePinCode,

        doctorName: data.doctorName,
        counsellorName: data.counsellorName,
        clinicName: data.clinicName,
        clinicAddress: data.clinicAddress,
        clinicRegistrationNo: data.clinicRegistrationNo,
        consultationDate: data.consultationDate,
        recruitmentDate: data.recruitmentDate,
        supplyDate: data.supplyDate,
        formFiledBy: data.formFiledBy,

        placeOfBirth: data.placeOfBirth,
        spouseEducation: data.spouseEducation,
        spouseOccupation: data.spouseOccupation,

        recruiterName: data.recruiterName,
        artClinicRegistrationNo: data.artClinicRegistrationNo,
        receiptNumber: data.receiptNumber,

        numberOfDeliveries: data.numberOfDeliveries,
        numberOfAbortions: data.numberOfAbortions,
        menstrualHistory: data.menstrualHistory,
        contraceptiveHistory: data.contraceptiveHistory,

        hivStatus: data.hivStatus,
        hbsAgStatus: data.hbsAgStatus,
        hcvStatus: data.hcvStatus,
        vdrlStatus: data.vdrlStatus,
        bloodGroup: data.bloodGroup,
        hemoglobin: data.hemoglobin,
        medicalHistory: data.medicalHistory,
        familyMedicalHistory: data.familyMedicalHistory,
        pulse: data.pulse,
        bloodPressure: data.bloodPressure,
        temperature: data.temperature,

        childAbnormalityHistory: data.childAbnormalityHistory,
        bloodTransfusionHistory: data.bloodTransfusionHistory,
        substanceAbuseHistory: data.substanceAbuseHistory,
        geneticAbnormalityHistory: data.geneticAbnormalityHistory,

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

        consentFormNumber: data.consentFormNumber,
        consentGiven: data.consentGiven,
        declarationSigned: data.declarationSigned,
        aadhaarAttached: data.aadhaarAttached,
        medicalReportsAttached: data.medicalReportsAttached,
        remarks: data.remarks,
      });

      // 2. Upload donor photo, only if the admin selected a replacement.
      // Leaving it untouched keeps the existing photo as-is.
      if (photoPreview) {
        try {
          await donorService.uploadDonorPhoto(donorId, photoPreview.file);
        } catch (photoErr) {
          toast.error(
            (photoErr as Error).message ||
              "Donor updated, but the photo failed to upload.",
          );
        }
      }

      // 3. Upload health report documents: one FormData field per slot the
      // admin actually replaced (document1..document5). Slots left alone
      // keep whatever was already saved there.
      const filledSlots = DOCUMENT_SLOT_KEYS.filter(
        (key) => documentSlots[key] !== null,
      );

      if (filledSlots.length > 0) {
        const formData = new FormData();
        filledSlots.forEach((key) => {
          formData.append(key, documentSlots[key]!.file);
        });
        try {
          await donorService.uploadHealthReports(donorId, formData);
        } catch (docErr) {
          toast.error(
            (docErr as Error).message ||
              "Donor updated, but the documents failed to upload.",
          );
        }
      }

      toast.success("Donor updated successfully");
      navigate("/donors");
    } catch (err) {
      toast.error((err as Error).message || "Failed to update donor");
    } finally {
      setSaving(false);
    }
  };

  // NEW — block the form until the donor has actually loaded (or show an
  // error state if it failed to load).
  if (fetching) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/donors">
              <ArrowLeft className="mr-1 h-4 w-4" /> Back to Donors
            </Link>
          </Button>
        </div>
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading donor details…
          </CardContent>
        </Card>
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/donors">
              <ArrowLeft className="mr-1 h-4 w-4" /> Back to Donors
            </Link>
          </Button>
        </div>
        <Card>
          <CardContent className="py-16 text-center text-sm text-destructive">
            {fetchError}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/donors">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Donors
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Edit Donor</CardTitle>
          <StepIndicator current={step} />
        </CardHeader>

        <CardContent>
          {/* ── STEP 1 ───────────────────────────────────────────────────── */}
          {step === 1 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field label="Donor Photo">
                  <PhotoUploadField
                    preview={photoPreview}
                    existingUrl={existingPhotoUrl}
                    onSelect={handleSelectPhoto}
                    onRemove={handleRemovePhoto}
                    disabled={saving}
                  />
                </Field>
              </div>

              <Field
                label="Aadhaar Number"
                error={errors.aadhaarNumber?.message}
                required
              >
                <Input
                  inputMode="numeric"
                  maxLength={AADHAAR_LEN}
                  placeholder="12 digit Aadhaar"
                  {...register("aadhaarNumber", {
                    validate: (v) => {
                      if (!/^\d+$/.test(v)) return "Aadhaar must be numeric";
                      if (v.length !== AADHAAR_LEN)
                        return "Aadhaar must be 12 digits";
                      return true;
                    },
                  })}
                  onChange={(e) => {
                    clearErrors("aadhaarNumber");
                    setValue(
                      "aadhaarNumber",
                      e.target.value.replace(/\D/g, "").slice(0, AADHAAR_LEN),
                      { shouldDirty: true },
                    );
                  }}
                />
              </Field>

              <Field
                label="Full Name"
                error={errors.fullName?.message}
                required
              >
                <Input
                  placeholder="As per Aadhaar"
                  {...register("fullName", {
                    validate: (v) => {
                      if (!v.trim()) return "Name is required";
                      if (!NAME_REGEX.test(v)) return NAME_ERROR;
                      return true;
                    },
                  })}
                />
              </Field>

              <Field
                label="Mobile Number"
                error={errors.mobileNumber?.message}
                required
              >
                <Input
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  {...register("mobileNumber", {
                    validate: (v) => {
                      if (!v.trim()) return "Mobile number is required";
                      if (!INDIAN_MOBILE_REGEX.test(v)) return MOBILE_ERROR;
                      return true;
                    },
                  })}
                  onChange={(e) => {
                    clearErrors("mobileNumber");
                    setValue(
                      "mobileNumber",
                      e.target.value.replace(/\D/g, "").slice(0, 10),
                      { shouldDirty: true },
                    );
                  }}
                />
              </Field>

              <Field label="Email" error={errors.email?.message}>
                <Input
                  type="email"
                  placeholder="email@example.com"
                  {...register("email", {
                    validate: (v) =>
                      !v ||
                      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ||
                      "Enter a valid email address",
                  })}
                />
              </Field>

              <Field label="Date of Birth" error={errors.dateOfBirth?.message}>
                <Input
                  type="date"
                  min={minDob}
                  max={maxDob}
                  {...register("dateOfBirth", {
                    validate: (v) => {
                      if (!v) return true;
                      const age = calculateAge(v).years;
                      return (
                        (age >= 23 && age <= 50) ||
                        "Age must be between 23 and 50 years"
                      );
                    },
                  })}
                />
                {ageBreakdown && (
                  <p className="text-xs text-muted-foreground">
                    Age:{" "}
                    <span className="font-medium text-foreground">
                      {formatAge(dateOfBirth)}
                    </span>
                  </p>
                )}
                <p className="text-xs text-muted-foreground">
                  Donor age must be between 23 and 50 years.
                </p>
              </Field>

              <Field label="Place of Birth">
                <Controller
                  control={control}
                  name="placeOfBirth"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select place of birth" />
                      </SelectTrigger>
                      <SelectContent>
                        {PLACE_OF_BIRTH_OPTIONS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Spouse Name" error={errors.spouseName?.message}>
                <Input
                  placeholder="Spouse's full name"
                  {...register("spouseName", {
                    validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                  })}
                />
              </Field>

              <Field label="Spouse Qualification">
                <Controller
                  control={control}
                  name="spouseEducation"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select qualification" />
                      </SelectTrigger>
                      <SelectContent>
                        {QUALIFICATION_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Spouse Occupation">
                <Controller
                  control={control}
                  name="spouseOccupation"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select occupation" />
                      </SelectTrigger>
                      <SelectContent>
                        {OCCUPATION_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Marital Status">
                <Controller
                  control={control}
                  name="maritalStatus"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        {MARITAL_STATUS_OPTIONS.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Religion">
                <Controller
                  control={control}
                  name="religion"
                  render={({ field }) => (
                    <ReligionSelectField
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>

              <Field label="Donor Qualification">
                <Controller
                  control={control}
                  name="qualification"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select qualification" />
                      </SelectTrigger>
                      <SelectContent>
                        {QUALIFICATION_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Donor Occupation">
                <Controller
                  control={control}
                  name="occupation"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select occupation" />
                      </SelectTrigger>
                      <SelectContent>
                        {OCCUPATION_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field
                label="Monthly Income (₹)"
                error={errors.monthlyIncome?.message}
              >
                <Input
                  inputMode="numeric"
                  placeholder="e.g. 25000"
                  {...register("monthlyIncome", {
                    validate: (v) =>
                      !v || !isNaN(Number(v)) || "Must be a number",
                  })}
                  onChange={(e) => {
                    clearErrors("monthlyIncome");
                    setValue(
                      "monthlyIncome",
                      e.target.value.replace(/\D/g, ""),
                      { shouldDirty: true },
                    );
                  }}
                />
              </Field>

              <Field label="Current State" error={errors.state?.message}>
                <Controller
                  control={control}
                  name="state"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v);
                        setValue("city", "");
                      }}
                    >
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select state" />
                      </SelectTrigger>
                      <SelectContent>
                        {INDIA_STATES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Current City" error={errors.city?.message}>
                <Controller
                  control={control}
                  name="city"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!selectedState}
                    >
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue
                          placeholder={
                            selectedState ? "Select city" : "Select state first"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {cities.map((c) => (
                          <SelectItem key={c} value={c}>
                            {c}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <div className="sm:col-span-2">
                <Field label="Full Address" error={errors.address?.message}>
                  <Textarea
                    rows={3}
                    placeholder="House no., street, area, pincode"
                    {...register("address")}
                  />
                </Field>
              </div>

              {/* ── Nominee Details ─────────────────────────────────────── */}
              <div className="sm:col-span-2 space-y-4 rounded-lg border border-border p-4">
                <div>
                  <Label className="text-sm font-semibold">
                    Nominee Details
                  </Label>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Used when the policy payment is generated.{" "}
                    {isSpouseNominee
                      ? "All fields below are required because the spouse is marked as nominee."
                      : "Optional — all five fields become required if you tick “Mark spouse as nominee”."}
                  </p>
                </div>

                <Controller
                  control={control}
                  name="isSpouseNominee"
                  render={({ field }) => (
                    <CheckItem
                      id="isSpouseNominee"
                      label="Mark spouse as nominee"
                      checked={field.value}
                      onChange={(v) => {
                        field.onChange(v);
                        handleSpouseNomineeToggle(v);
                      }}
                    />
                  )}
                />
                {isSpouseNominee && (
                  <p className="text-xs text-muted-foreground">
                    Filled in from the spouse's name and the address above. The
                    spouse's date of birth isn't collected on this form, so it
                    has to be entered below. Every field can still be edited.
                  </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label="Nominee Name"
                    required={isSpouseNominee}
                    error={errors.nomineeName?.message}
                  >
                    <Input
                      placeholder="Nominee's full name"
                      {...register("nomineeName", {
                        validate: (v) =>
                          v?.trim()
                            ? NAME_REGEX.test(v) || NAME_ERROR
                            : nomineeRequired(v),
                      })}
                    />
                  </Field>

                  <Field
                    label="Relation to Donor"
                    required={isSpouseNominee}
                    error={errors.nomineeRelation?.message}
                  >
                    <Input
                      placeholder="e.g. Husband, Father"
                      {...register("nomineeRelation", {
                        validate: nomineeRequired,
                      })}
                    />
                  </Field>

                  <Field
                    label="Nominee Date of Birth"
                    required={isSpouseNominee}
                    error={errors.nomineeDob?.message}
                  >
                    <Input
                      type="date"
                      max={maxNomineeDob}
                      {...register("nomineeDob", {
                        validate: (v) => {
                          if (!v) return nomineeRequired(v);
                          const d = new Date(v);
                          if (isNaN(d.getTime())) return "Enter a valid date";
                          if (d > new Date())
                            return "Date of birth can't be in the future";
                          return true;
                        },
                      })}
                    />
                  </Field>

                  <Field
                    label="Nominee Gender"
                    required={isSpouseNominee}
                    error={errors.nomineeGender?.message}
                  >
                    <Controller
                      control={control}
                      name="nomineeGender"
                      rules={{ validate: nomineeRequired }}
                      render={({ field }) => (
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                        >
                          <SelectTrigger onBlur={field.onBlur}>
                            <SelectValue placeholder="Select gender" />
                          </SelectTrigger>
                          <SelectContent>
                            {NOMINEE_GENDER_OPTIONS.map((g) => (
                              <SelectItem key={g} value={g}>
                                {g}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </Field>

                  <Field
                    label="Permanent Address PIN Code"
                    required={isSpouseNominee}
                    error={errors.nomineePinCode?.message}
                  >
                    <Input
                      inputMode="numeric"
                      maxLength={PIN_CODE_LEN}
                      placeholder="6-digit PIN"
                      {...register("nomineePinCode", {
                        validate: (v) =>
                          v
                            ? PIN_CODE_REGEX.test(v) || PIN_CODE_ERROR
                            : nomineeRequired(v),
                      })}
                      onChange={(e) => {
                        clearErrors("nomineePinCode");
                        setValue(
                          "nomineePinCode",
                          e.target.value.replace(/\D/g, "").slice(0, PIN_CODE_LEN),
                          { shouldDirty: true },
                        );
                      }}
                    />
                  </Field>
                </div>
              </div>

              {/* ── Physical Characteristics ─────────────────────────────── */}
              <div className="sm:col-span-2">
                <Label className="text-sm font-semibold">
                  Physical Characteristics
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-3">
                  Shown on Form-M1. All fields optional.
                </p>
              </div>

              <Field label="Height">
                <Controller
                  control={control}
                  name="height"
                  render={({ field }) => (
                    <HeightSelectField
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>

              <Field label="Weight">
                <Input placeholder="e.g. 60 kg" {...register("weight")} />
              </Field>

              <Field label="Body Built">
                <Controller
                  control={control}
                  name="bodyBuilt"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select body built" />
                      </SelectTrigger>
                      <SelectContent>
                        {BODY_BUILT_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Hair Colour">
                <Controller
                  control={control}
                  name="hairColour"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select hair colour" />
                      </SelectTrigger>
                      <SelectContent>
                        {HAIR_COLOUR_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Eye Colour">
                <Controller
                  control={control}
                  name="eyeColour"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select eye colour" />
                      </SelectTrigger>
                      <SelectContent>
                        {EYE_COLOUR_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Skin Tone">
                <Controller
                  control={control}
                  name="skinTone"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select skin tone" />
                      </SelectTrigger>
                      <SelectContent>
                        {SKIN_TONE_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Number of Boys">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  {...register("numberOfBoys")}
                  onChange={(e) =>
                    setValue("numberOfBoys", sanitizeChildCount(e.target.value), {
                      shouldDirty: true,
                    })
                  }
                />
              </Field>

              <Field label="Number of Girls">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="0"
                  {...register("numberOfGirls")}
                  onChange={(e) =>
                    setValue("numberOfGirls", sanitizeChildCount(e.target.value), {
                      shouldDirty: true,
                    })
                  }
                />
              </Field>

              <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
                {legacyChildTotal > 0 && boysCount === "" && girlsCount === "" ? (
                  <>
                    Previously recorded total:{" "}
                    <span className="font-medium text-foreground">
                      {legacyChildTotal}
                    </span>{" "}
                    (no boys / girls split saved yet). Enter the split to update
                    it, or leave both blank to keep the old total.
                  </>
                ) : (
                  <>
                    Total children:{" "}
                    <span className="font-medium text-foreground">
                      {totalChildren}
                    </span>
                  </>
                )}
              </p>

              {/* ── Clinic / Recruitment Context ────────────────────────── */}
              <div className="sm:col-span-2">
                <Label className="text-sm font-semibold">
                  Clinic / Recruitment Details
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-3">
                  Used on consent, endorsement & Form-14A. All fields optional.
                </p>
              </div>

              <div className="sm:col-span-2 rounded-lg border border-border p-4 space-y-4">
                <div>
                  <Label className="text-sm font-medium">
                    Select Clinic / Center
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pick a city to narrow the list, then select the center.
                    Doctor, counsellor, clinic name & address are filled in
                    automatically from the center's records.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Select City">
                    <Select
                      value={selectedCenterCity || undefined}
                      onValueChange={handleSelectCenterCity}
                    >
                      <SelectTrigger>
                        <SelectValue
                          placeholder={
                            centersLoading ? "Loading..." : "All cities"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__ALL__">All cities</SelectItem>
                        {centerCities.map((city) => (
                          <SelectItem key={city} value={city}>
                            {city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field label="Select Clinic / Center">
                    <CenterComboboxField
                      centers={filteredCenters}
                      value={selectedCenterId}
                      onChange={handleSelectCenter}
                      disabled={centersLoading}
                      placeholder={
                        centersLoading
                          ? "Loading..."
                          : filteredCenters.length
                            ? "Select center"
                            : "No centers found"
                      }
                      emptyText={
                        centersLoading
                          ? "Loading centers…"
                          : "No centers found."
                      }
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Doctor Name" error={errors.doctorName?.message}>
                    <Input
                      disabled
                      placeholder="Auto-filled after selecting a center"
                      {...register("doctorName", {
                        validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                      })}
                    />
                  </Field>

                  <Field
                    label="Counsellor Name"
                    error={errors.counsellorName?.message}
                  >
                    <Input
                      disabled
                      placeholder="Auto-filled after selecting a center"
                      {...register("counsellorName", {
                        validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                      })}
                    />
                  </Field>
                </div>

                <Field label="Clinic Name">
                  <Input
                    disabled
                    placeholder="Auto-filled after selecting a center"
                    {...register("clinicName")}
                  />
                </Field>

                <Field label="Clinic Address">
                  <Textarea
                    disabled
                    rows={2}
                    placeholder="Auto-filled after selecting a center"
                    {...register("clinicAddress")}
                  />
                </Field>
              </div>

              <Field label="Clinic Registration No.">
                <Input
                  placeholder="Registration number"
                  {...register("clinicRegistrationNo")}
                />
              </Field>

              <Field label="Consultation Date">
                <Input type="date" {...register("consultationDate")} />
              </Field>

              <Field label="Recruitment Date">
                <Input type="date" {...register("recruitmentDate")} />
              </Field>

              <Field label="Supply Date">
                <Input type="date" {...register("supplyDate")} />
              </Field>

              <Field label="Form Filed By" error={errors.formFiledBy?.message}>
                <Input
                  placeholder="Staff name"
                  {...register("formFiledBy", {
                    validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                  })}
                />
              </Field>

              <Field
                label="Recruiter Name"
                error={errors.recruiterName?.message}
              >
                <Input
                  placeholder="Name of person recruiting (Form-14A)"
                  {...register("recruiterName", {
                    validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                  })}
                />
              </Field>

              <Field label="ART Clinic Registration No.">
                <Input
                  placeholder="ART clinic registration number (Form-14A)"
                  {...register("artClinicRegistrationNo")}
                />
              </Field>

              <Field label="Receipt Number">
                <Input
                  placeholder="Receipt no. (Form-14A)"
                  {...register("receiptNumber")}
                />
              </Field>

              <div className="flex justify-end sm:col-span-2">
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="button"
                  onClick={handleNext}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Next <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* ── STEP 2 ───────────────────────────────────────────────────── */}
          {step === 2 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <p className="text-sm text-muted-foreground sm:col-span-2">
                All fields in this section are optional.
              </p>

              <Field label="HIV Status">
                <Controller
                  control={control}
                  name="hivStatus"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select result" />
                      </SelectTrigger>
                      <SelectContent>
                        {LAB_RESULT_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="HBsAg Status">
                <Controller
                  control={control}
                  name="hbsAgStatus"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select result" />
                      </SelectTrigger>
                      <SelectContent>
                        {LAB_RESULT_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="HCV Status">
                <Controller
                  control={control}
                  name="hcvStatus"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select result" />
                      </SelectTrigger>
                      <SelectContent>
                        {LAB_RESULT_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="VDRL Status">
                <Controller
                  control={control}
                  name="vdrlStatus"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select result" />
                      </SelectTrigger>
                      <SelectContent>
                        {LAB_RESULT_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o}>
                            {o}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Blood Group">
                <Controller
                  control={control}
                  name="bloodGroup"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select blood group" />
                      </SelectTrigger>
                      <SelectContent>
                        {BLOOD_GROUP_OPTIONS.map((g) => (
                          <SelectItem key={g} value={g}>
                            {g}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="Hemoglobin (g/dL)">
                <Input placeholder="e.g. 13.5" {...register("hemoglobin")} />
              </Field>

              <Field label="Pulse (bpm)">
                <Input
                  inputMode="numeric"
                  placeholder="e.g. 72"
                  {...register("pulse")}
                  onChange={(e) =>
                    setValue("pulse", e.target.value.replace(/\D/g, ""))
                  }
                />
              </Field>

              <Field label="Blood Pressure">
                <Input
                  placeholder="e.g. 120/80"
                  {...register("bloodPressure")}
                />
              </Field>

              <Field label="Temperature (°F)">
                <Input placeholder="e.g. 98.6" {...register("temperature")} />
              </Field>

              <div className="sm:col-span-2">
                <Field label="Medical History">
                  <Textarea
                    rows={3}
                    placeholder="Any known medical conditions, allergies, medications…"
                    {...register("medicalHistory")}
                  />
                </Field>
              </div>

              <div className="sm:col-span-2">
                <Field label="Family Medical History">
                  <Textarea
                    rows={3}
                    placeholder="Hereditary conditions, family health background…"
                    {...register("familyMedicalHistory")}
                  />
                </Field>
              </div>

              {/* ── NEW — Obstetric & Reproductive History ──────────────── */}
              <div className="sm:col-span-2 pt-2">
                <Label className="text-sm font-semibold">
                  Obstetric &amp; Reproductive History
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-3">
                  Form-M1 items 13-15. All fields optional.
                </p>
              </div>

              <Field label="Number of Deliveries">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 1"
                  {...register("numberOfDeliveries")}
                  onChange={(e) =>
                    setValue(
                      "numberOfDeliveries",
                      e.target.value.replace(/\D/g, ""),
                    )
                  }
                />
              </Field>

              <Field label="Number of Abortions">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  placeholder="e.g. 0"
                  {...register("numberOfAbortions")}
                  onChange={(e) =>
                    setValue(
                      "numberOfAbortions",
                      e.target.value.replace(/\D/g, ""),
                    )
                  }
                />
              </Field>

              <div className="sm:col-span-2">
                <Field label="Menstrual History">
                  <Textarea
                    rows={2}
                    placeholder="Cycle regularity, last period, etc."
                    {...register("menstrualHistory")}
                  />
                </Field>
              </div>

              <div className="sm:col-span-2">
                <Field label="History of Use of Any Contraceptives">
                  <Textarea
                    rows={2}
                    placeholder="Contraceptive methods used, duration, etc."
                    {...register("contraceptiveHistory")}
                  />
                </Field>
              </div>

              {/* ── NEW — Medical Questionnaire ──────────────────────────── */}
              <div className="sm:col-span-2 pt-2">
                <Label className="text-sm font-semibold">
                  Medical Questionnaire
                </Label>
                <p className="text-xs text-muted-foreground mt-0.5 mb-3">
                  Form-M1 items 17-21. All fields optional.
                </p>
              </div>

              <div className="sm:col-span-2">
                <Field label="History of Any Abnormality in a Child of the Donor">
                  <Textarea rows={2} {...register("childAbnormalityHistory")} />
                </Field>
              </div>

              <div className="sm:col-span-2">
                <Field label="History of Blood Transfusion">
                  <Textarea rows={2} {...register("bloodTransfusionHistory")} />
                </Field>
              </div>

              <div className="sm:col-span-2">
                <Field label="History of Substance Abuse">
                  <Textarea rows={2} {...register("substanceAbuseHistory")} />
                </Field>
              </div>

              <div className="sm:col-span-2">
                <Field label="History of Any Genetic Abnormality">
                  <Textarea
                    rows={2}
                    placeholder="Include any test results relating to that abnormality, if available"
                    {...register("geneticAbnormalityHistory")}
                  />
                </Field>
              </div>

              {/* ── NEW — Lab Investigations & Physical Examination ──────── */}
              <div className="sm:col-span-2 space-y-3 pt-2">
                <div>
                  <Label className="text-sm font-semibold">
                    Lab Investigations
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Form-M1 items 22-33. Tick each test that has a report —
                    upload the actual reports as documents in the next step.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {LAB_INVESTIGATION_CHECKS.map(({ name, label }) => (
                    <Controller
                      key={name}
                      control={control}
                      name={name}
                      render={({ field }) => (
                        <ReportCheckItem
                          id={name}
                          label={label}
                          checked={Boolean(field.value)}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2 space-y-3 pt-2">
                <div>
                  <Label className="text-sm font-semibold">
                    Detailed Physical Examination
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Form-M1 items 42-44 &amp; Other Systems. Tick each exam that
                    has a report — upload the actual reports as documents in the
                    next step.
                  </p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {PHYSICAL_EXAM_CHECKS.map(({ name, label }) => (
                    <Controller
                      key={name}
                      control={control}
                      name={name}
                      render={({ field }) => (
                        <ReportCheckItem
                          id={name}
                          label={label}
                          checked={Boolean(field.value)}
                          onChange={field.onChange}
                        />
                      )}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap justify-between gap-2 sm:col-span-2 pt-2">
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="button"
                  onClick={handleNext}
                >
                  Next <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* ── STEP 3 ───────────────────────────────────────────────────── */}
          {step === 3 && (
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="grid gap-5 sm:grid-cols-2"
              noValidate
            >
              <p className="text-sm text-muted-foreground sm:col-span-2">
                All fields in this section are optional.
              </p>

              <Field label="Consent Form Number">
                <Input
                  placeholder="e.g. CF-2024-001"
                  {...register("consentFormNumber")}
                />
              </Field>

              <div className="sm:col-span-2">
                <Field label="Remarks">
                  <Textarea
                    rows={3}
                    placeholder="Any additional remarks or notes…"
                    {...register("remarks")}
                  />
                </Field>
              </div>

              {/* Document checklist */}
              <div className="sm:col-span-2 space-y-3">
                <Label className="text-sm font-medium">
                  Document Checklist
                </Label>
                <div className="space-y-2">
                  <Controller
                    control={control}
                    name="consentGiven"
                    render={({ field }) => (
                      <CheckItem
                        id="consentGiven"
                        label="Consent given by donor"
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="declarationSigned"
                    render={({ field }) => (
                      <CheckItem
                        id="declarationSigned"
                        label="Declaration signed"
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="aadhaarAttached"
                    render={({ field }) => (
                      <CheckItem
                        id="aadhaarAttached"
                        label="Aadhaar copy attached"
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  <Controller
                    control={control}
                    name="medicalReportsAttached"
                    render={({ field }) => (
                      <CheckItem
                        id="medicalReportsAttached"
                        label="Medical reports attached"
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </div>
              </div>

              {/* ── Health Reports Upload: 5 fixed single-document slots ── */}
              <div className="sm:col-span-2 space-y-2">
                <div>
                  <Label className="text-sm font-medium">Health Reports</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Upload up to 5 documents (lab reports, scans, or any
                    relevant health documents) — one file per slot, and each can
                    be an image or a PDF. This is also
                    where you should attach the lab / physical examination
                    reports checked off in Step 2.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {DOCUMENT_SLOT_KEYS.map((key) => (
                    <DocumentSlotField
                      key={key}
                      label={DOCUMENT_SLOT_LABELS[key]}
                      preview={documentSlots[key]}
                      existingUrl={existingDocuments[key]}
                      onSelect={(file) => handleSelectDocumentSlot(key, file)}
                      onRemove={() => handleRemoveDocumentSlot(key)}
                      disabled={saving}
                    />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Image (JPEG, PNG, WEBP) or PDF · up to {MAX_MB} MB each
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
                <Button
                  className="bg-primary"
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={saving}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Updating…
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" /> Update Donor
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CheckItem({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onChange(Boolean(v))}
      />
      <label htmlFor={id} className="text-sm cursor-pointer select-none">
        {label}
      </label>
    </div>
  );
}