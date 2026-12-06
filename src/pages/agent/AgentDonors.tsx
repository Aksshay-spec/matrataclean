// frontend/src/pages/agent/AgentDonors.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronUp,
  FileText,
  ImageOff,
  Search,
  UserPlus,
  UserRound,
  X,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  agentDonorService,
  formatAge,
  parseHealthReports,
  type Donor,
  type HealthReportDocumentEntry,
} from "@/services/agent/agentDonorService";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

const AADHAAR_LEN = 12;

function val(v: any): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
}

function ROLE_LABELS(role: string): string {
  switch (role) {
    case "SUB_AGENT":
      return "Sub-Agent";
    case "AGENT":
      return "Agent";
    case "CENTER":
      return "Center";
    case "ADMIN":
      return "Admin";
    default:
      return role;
  }
}

function CreatedByBadge({ createdBy }: { createdBy: Donor["createdBy"] }) {
  if (!createdBy) {
    return <span className="text-xs text-muted-foreground">Self</span>;
  }
  return (
    <div className="flex flex-col leading-tight">
      <span className="text-xs font-medium">{createdBy.name}</span>
      <span className="text-[10px] text-muted-foreground">
        {ROLE_LABELS(createdBy.role)} · {createdBy.displayCode}
      </span>
    </div>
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

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm">{val(value)}</span>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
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

function DonorDetailPanel({
  donor,
  colSpan,
}: {
  donor: Donor;
  colSpan: number;
}) {
  const med = donor.medicalDetails;
  const doc = donor.documentDetails;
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
            {donor.photoUrl ? (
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
                  photoUrl={donor.photoUrl}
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
            <Field
              label="Originally Added By"
              value={
                donor.createdBy
                  ? `${ROLE_LABELS(donor.createdBy.role)} — ${donor.createdBy.name}`
                  : "Self"
              }
            />
            <Field label="Full Name" value={donor.fullName} />
            <Field label="Aadhaar" value={donor.aadhaarNumber} />
            <Field label="Display Code" value={donor.displayCode} />
            <Field label="Date of Birth" value={donor.dob} />
            <Field label="Age" value={formatAge(donor.dob)} />
            <Field label="Status" value={donor.status} />
            <Field label="Mobile" value={donor.mobileNumber} />
            <Field label="Email" value={donor.email} />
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

          <Section title="Medical Details">
            <Field label="Blood Group" value={med?.bloodGroup} />
            <Field label="Hemoglobin" value={med?.hemoglobin} />
            <Field label="HIV Status" value={med?.hivStatus} />
            <Field label="HBsAg Status" value={med?.hbsAgStatus} />
            <Field label="HCV Status" value={med?.hcvStatus} />
            <Field label="VDRL Status" value={med?.vdrlStatus} />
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

// ─── Sub-Agent Donors tab ────────────────────────────────────────────────

function SubAgentDonorsTab() {
  const navigate = useNavigate();
  const [donors, setDonors] = useState<Donor[]>([]);
  const [loading, setLoading] = useState(false);
  const [aadhaar, setAadhaar] = useState("");
  const [stateFilter, setStateFilter] = useState<string>("");
  const [cityFilter, setCityFilter] = useState<string>("");

  const cities = useMemo(() => getCitiesForState(stateFilter), [stateFilter]);

  const load = async () => {
    setLoading(true);
    try {
      const data = await agentDonorService.listSubAgentDonors({
        state: stateFilter || undefined,
        city: cityFilter || undefined,
      });
      setDonors(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateFilter, cityFilter]);

  const filtered = useMemo(() => {
    if (!aadhaar.trim()) return donors;
    return donors.filter((d) => d.aadhaarNumber.includes(aadhaar));
  }, [donors, aadhaar]);

  const handleAddDonor = (donor: Donor) => {
    const params = new URLSearchParams({
      donorId: donor.id,
      aadhaar: donor.aadhaarNumber,
      name: donor.fullName,
      phone: donor.mobileNumber ?? "",
    });
    navigate(`/agent/donors/create?${params.toString()}`);
  };

  const clearFilters = () => {
    setStateFilter("");
    setCityFilter("");
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Filter by Sub-Agent Location
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              inputMode="numeric"
              maxLength={AADHAAR_LEN}
              placeholder="Search Aadhaar"
              value={aadhaar}
              onChange={(e) =>
                setAadhaar(
                  e.target.value.replace(/\D/g, "").slice(0, AADHAAR_LEN),
                )
              }
              className="pl-9"
            />
          </div>

          <Select
            value={stateFilter || "__all__"}
            onValueChange={(v) => {
              const next = v === "__all__" ? "" : v;
              setStateFilter(next);
              setCityFilter("");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All States" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">All States</SelectItem>
              {INDIA_STATES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex gap-2">
            <Select
              value={cityFilter || "__all__"}
              onValueChange={(v) => setCityFilter(v === "__all__" ? "" : v)}
              disabled={!stateFilter}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    stateFilter ? "All Cities" : "Select state first"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Cities</SelectItem>
                {cities.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {(stateFilter || cityFilter) && (
              <Button
                variant="ghost"
                size="icon"
                onClick={clearFilters}
                title="Clear filters"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Sub-Agent Donors</CardTitle>
          <Badge variant="secondary">
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Donor Name</TableHead>
                  <TableHead>Aadhaar</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added By (Sub-Agent)</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No unclaimed sub-agent donors found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium">
                        {d.fullName}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {d.aadhaarNumber}
                      </TableCell>
                      <TableCell>{d.mobileNumber ?? "—"}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{d.status ?? "—"}</Badge>
                      </TableCell>
                      <TableCell>
                        <CreatedByBadge createdBy={d.createdBy} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          className="gap-1.5 bg-primary text-black hover:text-white"
                          onClick={() => handleAddDonor(d)}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add Donor
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── My Donors tab ───────────────────────────────────────────────────────

function MyDonorsTab() {
  const [donors, setDonors] = useState<Donor[]>([]);
  const [loading, setLoading] = useState(false);
  const [aadhaar, setAadhaar] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await agentDonorService.listMyDonors();
        setDonors(data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!aadhaar.trim()) return donors;
    return donors.filter((d) => d.aadhaarNumber.includes(aadhaar));
  }, [donors, aadhaar]);

  const TOTAL_COLS = 8;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-6">
          <div className="relative sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              inputMode="numeric"
              maxLength={AADHAAR_LEN}
              placeholder="Search Aadhaar"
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

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">My Donors</CardTitle>
          <Badge variant="secondary">
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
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
                  <TableHead>Blood</TableHead>
                  <TableHead>Originally Added By</TableHead>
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
                ) : filtered.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={TOTAL_COLS}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No donors yet. Add one from the Sub-Agent Donors tab, or
                      create a fresh one.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.map((d) => {
                    const isExpanded = expandedId === d.id;
                    return (
                      <React.Fragment key={d.id}>
                        <TableRow>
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
                            <CreatedByBadge createdBy={d.createdBy} />
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{d.status ?? "—"}</Badge>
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
                          <DonorDetailPanel donor={d} colSpan={TOTAL_COLS} />
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────

export default function AgentDonors() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Donors
          </h1>
          <p className="text-sm text-muted-foreground">
            Review sub-agent submissions and manage donors you've added.
          </p>
        </div>
        <Button
          className="bg-primary text-black hover:text-white"
          onClick={() => navigate("/agent/donors/create")}
        >
          <UserPlus className="mr-1 h-4 w-4" />
          Add Donor
        </Button>
      </div>

      <Tabs defaultValue="sub-agent-donors" className="w-full">
        <TabsList>
          <TabsTrigger value="sub-agent-donors">Sub-Agent Donors</TabsTrigger>
          <TabsTrigger value="my-donors">My Donors</TabsTrigger>
        </TabsList>

        <TabsContent value="sub-agent-donors" className="mt-4">
          <SubAgentDonorsTab />
        </TabsContent>

        <TabsContent value="my-donors" className="mt-4">
          <MyDonorsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
