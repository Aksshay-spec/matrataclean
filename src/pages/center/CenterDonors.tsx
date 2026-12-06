// src/pages/center/CenterDonors.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileText,
  ImageOff,
  Plus,
  Search,
  UserPlus,
  UserRound,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  donorService,
  formatAge,
  parseHealthReports,
  type Donor,
  type HealthReportDocumentEntry,
} from "@/services/center/centerAddDonorService";

const AADHAAR_LEN = 12;

// ─── Detail field helpers ────────────────────────────────────────────────────

function val(v: any): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
}

interface FieldProps {
  label: string;
  value: any;
}

function Field({ label, value }: FieldProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm">{val(value)}</span>
    </div>
  );
}

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

function Section({ title, children }: SectionProps) {
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1">
        {title}
      </h4>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
        {children}
      </div>
    </div>
  );
}

// ─── Donor photo dialog ──────────────────────────────────────────────────────

function DonorPhotoDialog({
  open,
  onOpenChange,
  donorName,
  photoUrl,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  donorName: string;
  photoUrl: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{donorName}</DialogTitle>
        </DialogHeader>
        <div className="flex items-center justify-center overflow-hidden rounded-lg border bg-muted/30">
          <img
            src={photoUrl}
            alt={`${donorName}'s photo`}
            className="max-h-[70vh] w-full object-contain"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function isPdfUrl(url: string): boolean {
  return /\.pdf(\?|#|$)/i.test(url);
}

function DocumentViewerDialog({
  open,
  onOpenChange,
  donorName,
  document,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  donorName: string;
  document: HealthReportDocumentEntry | null;
}) {
  if (!document) return null;

  const pdf = isPdfUrl(document.url);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {donorName} — {document.label}
          </DialogTitle>
        </DialogHeader>
        <div className="flex items-center justify-center overflow-hidden rounded-lg border bg-muted/30">
          {pdf ? (
            <iframe
              src={document.url}
              title={document.label}
              className="h-[75vh] w-full"
            />
          ) : (
            <img
              src={document.url}
              alt={document.label}
              className="max-h-[75vh] w-full object-contain"
            />
          )}
        </div>
        <div className="flex justify-end">
          <Button asChild variant="outline" size="sm">
            <a href={document.url} target="_blank" rel="noopener noreferrer">
              Open in new tab
            </a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Expanded detail panel ───────────────────────────────────────────────────

interface DonorDetailPanelProps {
  donor: Donor & {
    spouseName?: string | null;
    maritalStatus?: string | null;
    religion?: string | null;
    qualification?: string | null;
    occupation?: string | null;
    monthlyIncome?: number | null;
    mobileNumber?: string | null;
    email?: string | null;
    medicalDetails?: {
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
    } | null;
    documentDetails?: {
      consentFormNumber?: string | null;
      consentGiven?: boolean | null;
      declarationSigned?: boolean | null;
      aadhaarAttached?: boolean | null;
      medicalReportsAttached?: boolean | null;
      remarks?: string | null;
      healthReports?: string | null;
    } | null;
  };
  colSpan: number;
}

function DonorDetailPanel({ donor, colSpan }: DonorDetailPanelProps) {
  const med = donor.medicalDetails;
  const doc = donor.documentDetails;
  const photoUrl = donor.photoUrl;
  const [photoOpen, setPhotoOpen] = useState(false);

  const healthDocuments = useMemo(
    () => parseHealthReports(doc?.healthReports),
    [doc?.healthReports],
  );
  const [activeDocument, setActiveDocument] =
    useState<HealthReportDocumentEntry | null>(null);
  const [documentDialogOpen, setDocumentDialogOpen] = useState(false);

  const openDocument = (document: HealthReportDocumentEntry) => {
    setActiveDocument(document);
    setDocumentDialogOpen(true);
  };

  return (
    <TableRow className="bg-muted/30 hover:bg-muted/40">
      <TableCell colSpan={colSpan} className="px-6 py-5">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {donor.fullName}
            </h3>

            {photoUrl ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => setPhotoOpen(true)}
                >
                  <UserRound className="h-3.5 w-3.5" />
                  View Donor Photo
                </Button>
                <DonorPhotoDialog
                  open={photoOpen}
                  onOpenChange={setPhotoOpen}
                  donorName={donor.fullName}
                  photoUrl={photoUrl}
                />
              </>
            ) : (
              <Badge
                variant="outline"
                className="gap-1.5 text-xs text-muted-foreground"
              >
                <ImageOff className="h-3.5 w-3.5" />
                No photo uploaded
              </Badge>
            )}
          </div>

          <Section title="Personal Information">
            <Field label="Full Name" value={donor.fullName} />
            <Field label="Aadhaar" value={donor.aadhaarNumber} />
            <Field label="Display Code" value={donor.displayCode} />
            <Field label="Date of Birth" value={donor.dob} />
            <Field label="Age" value={formatAge(donor.dob)} />
            <Field label="Status" value={donor.status} />
            <Field label="Mobile" value={(donor as any).mobileNumber} />
            <Field label="Email" value={(donor as any).email} />
            <Field label="Spouse Name" value={(donor as any).spouseName} />
            <Field
              label="Marital Status"
              value={(donor as any).maritalStatus}
            />
            <Field
              label="Number of Children"
              value={(donor as any).numberOfChildren}
            />
            <Field label="Religion" value={(donor as any).religion} />
            <Field label="Donor Qualification" value={(donor as any).qualification} />
            <Field label="Donor Occupation" value={(donor as any).occupation} />
            <Field
              label="Monthly Income"
              value={(donor as any).monthlyIncome}
            />
          </Section>

          <Section title="Address">
            <Field label="Address" value={donor.address} />
            <Field label="Current City" value={donor.city} />
            <Field label="Current State" value={donor.state} />
          </Section>

          {/* NEW — Physical characteristics */}
          <Section title="Physical Characteristics">
            <Field label="Height" value={(donor as any).height} />
            <Field label="Weight" value={(donor as any).weight} />
            <Field label="Body Built" value={(donor as any).bodyBuilt} />
            <Field label="Hair Colour" value={(donor as any).hairColour} />
            <Field label="Eye Colour" value={(donor as any).eyeColour} />
            <Field label="Skin Tone" value={(donor as any).skinTone} />
          </Section>

          {/* NEW — Clinic / recruitment context */}
          <Section title="Clinic / Recruitment Details">
            <Field label="Doctor Name" value={(donor as any).doctorName} />
            <Field
              label="Counsellor Name"
              value={(donor as any).counsellorName}
            />
            <Field label="Clinic Name" value={(donor as any).clinicName} />
            <Field
              label="Clinic Address"
              value={(donor as any).clinicAddress}
            />
            <Field
              label="Clinic Registration No."
              value={(donor as any).clinicRegistrationNo}
            />
            <Field
              label="Consultation Date"
              value={(donor as any).consultationDate}
            />
            <Field
              label="Recruitment Date"
              value={(donor as any).recruitmentDate}
            />
            <Field label="Supply Date" value={(donor as any).supplyDate} />
            <Field label="Form Filed By" value={(donor as any).formFiledBy} />
          </Section>

          <Section title="Medical Details">
            <Field label="Blood Group" value={med?.bloodGroup} />
            <Field label="Hemoglobin" value={med?.hemoglobin} />
            <Field label="HIV Status" value={med?.hivStatus} />
            <Field label="HBsAg Status" value={med?.hbsAgStatus} />
            <Field label="HCV Status" value={med?.hcvStatus} />
            <Field label="VDRL Status" value={med?.vdrlStatus} />
            <Field label="Pulse" value={med?.pulse} />
            <Field label="Blood Pressure" value={med?.bloodPressure} />
            <Field label="Temperature" value={med?.temperature} />
            <Field label="Medical History" value={med?.medicalHistory} />
            <Field
              label="Family Medical History"
              value={med?.familyMedicalHistory}
            />
          </Section>

          <Section title="Document Details">
            <Field label="Consent Form No." value={doc?.consentFormNumber} />
            <Field label="Consent Given" value={doc?.consentGiven} />
            <Field label="Declaration Signed" value={doc?.declarationSigned} />
            <Field label="Aadhaar Attached" value={doc?.aadhaarAttached} />
            <Field
              label="Medical Reports Attached"
              value={doc?.medicalReportsAttached}
            />
            <Field label="Remarks" value={doc?.remarks} />
          </Section>

          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1">
              Health Report Documents
            </h4>
            {healthDocuments.length === 0 ? (
              <Badge
                variant="outline"
                className="gap-1.5 text-xs text-muted-foreground"
              >
                <FileText className="h-3.5 w-3.5" />
                No documents uploaded
              </Badge>
            ) : (
              <div className="flex flex-wrap gap-2">
                {healthDocuments.map((document) => (
                  <Button
                    key={document.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-xs"
                    onClick={() => openDocument(document)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    View {document.label}
                  </Button>
                ))}
              </div>
            )}

            <DocumentViewerDialog
              open={documentDialogOpen}
              onOpenChange={setDocumentDialogOpen}
              donorName={donor.fullName}
              document={activeDocument}
            />
          </div>
        </div>
      </TableCell>
    </TableRow>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function Donors() {
  const navigate = useNavigate();

  const [allDonors, setAllDonors] = useState<Donor[]>([]);
  const [aadhaar, setAadhaar] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // NEW — result of the system-wide existence check, used only when the
  // Aadhaar isn't found among THIS center's own donors.
  //   null    → not checked yet / not applicable
  //   true    → exists somewhere in the system (just not under this center)
  //   false   → does not exist anywhere
  const [existsElsewhere, setExistsElsewhere] = useState<boolean | null>(null);
  const [checkingExistence, setCheckingExistence] = useState(false);

  useEffect(() => {
    const loadDonors = async () => {
      setLoading(true);
      try {
        const data = await donorService.list();
        setAllDonors(data);
      } finally {
        setLoading(false);
      }
    };

    loadDonors();
  }, []);

  useEffect(() => {
    setPage(1);
    setExpandedId(null);
  }, [aadhaar]);

  const filteredDonors = useMemo(() => {
    if (!aadhaar.trim()) return allDonors;
    return allDonors.filter((donor) => donor.aadhaarNumber.includes(aadhaar));
  }, [allDonors, aadhaar]);

  const exactAadhaarMatch =
    aadhaar.length === AADHAAR_LEN &&
    filteredDonors.length === 1 &&
    filteredDonors[0].aadhaarNumber === aadhaar;

  // Only a candidate for "not found among my donors" once a full 12-digit
  // Aadhaar has been entered and it isn't in this center's own list.
  const noLocalMatch =
    aadhaar.length === AADHAAR_LEN && filteredDonors.length === 0;

  // FIX — previously this flag alone drove the "Aadhaar not found, Add
  // Donor" CTA, even when the Aadhaar actually existed in the system under
  // a different center. Now we additionally ask the backend (system-wide,
  // existence-only, no data leak) before deciding what to show.
  useEffect(() => {
    if (!noLocalMatch) {
      setExistsElsewhere(null);
      return;
    }

    let cancelled = false;
    setCheckingExistence(true);
    setExistsElsewhere(null);

    donorService
      .checkAadhaarExists(aadhaar)
      .then((exists) => {
        if (!cancelled) setExistsElsewhere(exists);
      })
      .catch(() => {
        // If the check itself fails, don't block the user — fall back to
        // the "not found, you can add" path rather than the "exists
        // elsewhere" path, since that's the safer default (worst case,
        // creation will be rejected server-side with a clear duplicate error).
        if (!cancelled) setExistsElsewhere(false);
      })
      .finally(() => {
        if (!cancelled) setCheckingExistence(false);
      });

    return () => {
      cancelled = true;
    };
  }, [noLocalMatch, aadhaar]);

  const total = filteredDonors.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const paged = useMemo(
    () => filteredDonors.slice((page - 1) * pageSize, page * pageSize),
    [filteredDonors, page, pageSize],
  );

  const TOTAL_COLS = 10;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Donors
          </h1>
          <p className="text-sm text-muted-foreground">
            Search, filter and manage donor records.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search</CardTitle>
        </CardHeader>

        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              inputMode="numeric"
              maxLength={AADHAAR_LEN}
              placeholder="Search Aadhaar (e.g. 1234)"
              value={aadhaar}
              onChange={(e) =>
                setAadhaar(
                  e.target.value.replace(/\D/g, "").slice(0, AADHAAR_LEN),
                )
              }
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {noLocalMatch && checkingExistence ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-sm text-muted-foreground">
              Checking Aadhaar {aadhaar}…
            </p>
          </CardContent>
        </Card>
      ) : noLocalMatch && existsElsewhere === true ? (
        // FIX — Aadhaar exists in the system, just not under this center.
        // Previously this case incorrectly fell through to "Add Donor".
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-600 dark:text-red-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-semibold">
                Aadhaar already registered
              </p>
              <p className="text-sm text-muted-foreground">
                A donor with Aadhaar{" "}
                <span className="font-mono">{aadhaar}</span> already exists in
                the system under a different center. Please contact an
                administrator if you believe this is an error.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : noLocalMatch && existsElsewhere === false ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <UserPlus className="h-6 w-6" />
            </div>

            <div>
              <p className="text-base font-semibold">
                Aadhaar not found in database
              </p>
              <p className="text-sm text-muted-foreground">
                No donor with Aadhaar{" "}
                <span className="font-mono">{aadhaar}</span> exists yet.
              </p>
            </div>

            <Button className="bg-primary text-black hover:text-white"
              onClick={() => navigate(`/center/add-donor?aadhaar=${aadhaar}`)}
            >
              <Plus className="mr-1 h-4 w-4" />
              Add Donor
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">
              {exactAadhaarMatch ? "Matched Donor" : "Donor List"}
            </CardTitle>
            <Badge variant="secondary">
              {total} result{total === 1 ? "" : "s"}
            </Badge>
          </CardHeader>

          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Aadhaar</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">DOB</TableHead>
                    <TableHead className="hidden lg:table-cell">Age</TableHead>
                    <TableHead className="hidden md:table-cell">
                      State
                    </TableHead>
                    <TableHead className="hidden md:table-cell">City</TableHead>
                    <TableHead className="hidden xl:table-cell">
                      Address
                    </TableHead>
                    <TableHead>Blood</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={TOTAL_COLS}
                        className="py-10 text-center text-muted-foreground"
                      >
                        Loading...
                      </TableCell>
                    </TableRow>
                  ) : paged.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={TOTAL_COLS}
                        className="py-10 text-center text-muted-foreground"
                      >
                        No donors found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((d) => {
                      const isExpanded = expandedId === d.id;

                      return (
                        <React.Fragment key={d.id}>
                          <TableRow key={d.id}>
                            <TableCell className="font-mono text-xs">
                              {d.aadhaarNumber}
                            </TableCell>

                            <TableCell className="font-medium">
                              {d.fullName}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {d.dob ?? "—"}
                            </TableCell>

                            <TableCell className="hidden lg:table-cell text-xs">
                              {formatAge(d.dob)}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {d.state ?? "—"}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {d.city ?? "—"}
                            </TableCell>

                            <TableCell className="hidden xl:table-cell max-w-[260px] truncate">
                              {d.address ?? "—"}
                            </TableCell>

                            <TableCell>
                              {d.bloodGroup ? (
                                <Badge
                                  variant="outline"
                                  className="border-primary/40 text-primary"
                                >
                                  {d.bloodGroup}
                                </Badge>
                              ) : (
                                "—"
                              )}
                            </TableCell>

                            <TableCell>
                              <Badge variant="secondary">
                                {d.status ?? "—"}
                              </Badge>
                            </TableCell>

                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                onClick={() =>
                                  setExpandedId(isExpanded ? null : d.id)
                                }
                              >
                                View Details
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>

                          {isExpanded && (
                            <DonorDetailPanel
                              key={`${d.id}-detail`}
                              donor={d as any}
                              colSpan={TOTAL_COLS}
                            />
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                Rows per page
                <Select
                  value={String(pageSize)}
                  onValueChange={(v) => {
                    setPageSize(Number(v));
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-8 w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[5, 10, 20, 50].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
