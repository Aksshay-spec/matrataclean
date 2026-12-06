// frontend/src/pages/center/DocumentRequests.tsx
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  CheckCircle2,
  Loader2,
  Eye,
  Download,
  AlertTriangle,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

import {
  requestDocumentService,
  type VerifiedDonor,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";
import {
  creditLimitService,
  type CreditLimitStatus,
} from "@/services/center/creditLimitService";
import { DonorDocumentPreview } from "@/components/center/DonorDocumentPreview";
import { Input } from "@/components/ui";
import {
  type AffidavitLayout,
  AFFIDAVIT_LAYOUT_OPTIONS,
  DEFAULT_AFFIDAVIT_LAYOUT,
} from "@/lib/affidavitLayout";

const DOC_STATUS_TONE: Record<string, string> = {
  PENDING: "secondary",
  PLATFORM_CHARGE_PAID: "secondary",
  POLICY_CHARGE_PAID: "secondary",
  POLICY_DOCUMENT_SUBMITTED: "secondary",
  COMPLETED: "default",
  CANCELLED: "destructive",
};

// A request's document set (the ART Bank forms + affidavit) is ready to
// view/download once the platform charge is resolved — paid directly,
// paid using credit, or the request is fully COMPLETED. Same rule used
// on the old combined tab.
function isDocumentReady(r: DocumentRequest) {
  return r.status === "COMPLETED" || r.platformChargePaid || r.paidUsingCredit;
}

// ─── Request For Document — Aadhaar lookup dialog ─────────────────────────

interface RequestDocumentAadhaarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function RequestDocumentAadhaarDialog({
  open,
  onOpenChange,
}: RequestDocumentAadhaarDialogProps) {
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifiedDonor, setVerifiedDonor] = useState<VerifiedDonor | null>(
    null,
  );
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [creatingRequest, setCreatingRequest] = useState(false);

  const resetForm = () => {
    setAadhaarNumber("");
    setVerifying(false);
    setVerifiedDonor(null);
    setVerifyError(null);
    setCreatingRequest(false);
  };

  useEffect(() => {
    setVerifiedDonor(null);
    setVerifyError(null);

    if (!/^\d{12}$/.test(aadhaarNumber)) return;

    let cancelled = false;
    setVerifying(true);

    const timer = setTimeout(async () => {
      const donor =
        await requestDocumentService.verifyDonorAadhaar(aadhaarNumber);
      if (cancelled) return;
      setVerifying(false);
      if (donor) {
        setVerifiedDonor(donor);
      } else {
        setVerifyError("No donor found with this Aadhaar number.");
      }
    }, 500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [aadhaarNumber]);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request For Document</DialogTitle>
          <DialogDescription>
            Enter the donor's Aadhaar Number to look them up in our database.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5 py-4">
          <Label htmlFor="donorAdhaarNumber">Donor's Aadhaar Number</Label>
          <Input
            id="donorAdhaarNumber"
            placeholder="Enter 12-digit Aadhaar Number"
            inputMode="numeric"
            maxLength={12}
            value={aadhaarNumber}
            onChange={(e) =>
              setAadhaarNumber(e.target.value.replace(/\D/g, "").slice(0, 12))
            }
          />
          {verifying && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Checking our database...
            </p>
          )}
          {!verifying && verifiedDonor && (
            <p className="flex items-center gap-1.5 text-xs text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Donor found: {verifiedDonor.fullName} ({verifiedDonor.displayCode}
              )
            </p>
          )}
          {!verifying && verifyError && (
            <p className="text-xs text-destructive">{verifyError}</p>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!verifiedDonor || creatingRequest}>
            {creatingRequest ? "Please wait..." : "Next"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Shared table body — same rows/data for both tabs, only the
// View/Download behaviour (via `variant`) differs between them. ────────────

type DocumentTabVariant = "document" | "affidavit";

function DocumentRequestsTable({ variant }: { variant: DocumentTabVariant }) {
  const navigate = useNavigate();
  const [documentRequests, setDocumentRequests] = useState<DocumentRequest[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selected, setSelected] = useState<DocumentRequest | null>(null);
  const [previewLayout, setPreviewLayout] = useState<AffidavitLayout>(
    DEFAULT_AFFIDAVIT_LAYOUT,
  );
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await requestDocumentService.getAll();
      setDocumentRequests(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const resumeRoute = (r: DocumentRequest) => {
    if (!r.platformChargePaid)
      return `/center/donor-requests/document/${r.id}/platform-charge-gate`;
    if (r.policySource === "SELF_UPLOADED")
      return `/center/donor-requests/document/${r.id}/policy-upload`;
    if (r.policySource === "PLATFORM")
      return `/center/donor-requests/document/${r.id}/policy-charge`;
    return `/center/donor-requests/document/${r.id}/platform-charge`;
  };

  const statusLabel = (r: DocumentRequest) => {
    if (r.status === "POLICY_DOCUMENT_SUBMITTED")
      return "Policy Doc Under Review";
    return r.status.replace(/_/g, " ");
  };

  // `layout` is only meaningful (and only ever passed) for the Affidavit
  // tab — the Full / Half / 40% Half choice from the dropdown. The
  // Document tab always downloads the plain document.
  const handleDownload = async (
    r: DocumentRequest,
    layout: AffidavitLayout = DEFAULT_AFFIDAVIT_LAYOUT,
  ) => {
    if (!r.donor) return;
    setDownloadingId(r.id);
    try {
      if (variant === "affidavit") {
        await requestDocumentService.downloadAffidavitPdf(
          r.id,
          r.donor.fullName,
          layout,
        );
      } else {
        await requestDocumentService.downloadPdf(r.id, r.donor.fullName);
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Download failed";
      toast.error(msg);
    } finally {
      setDownloadingId(null);
    }
  };

  const openPreview = (r: DocumentRequest, layout: AffidavitLayout) => {
    setSelected(r);
    setPreviewLayout(layout);
    setPreviewOpen(true);
  };

  const label = variant === "affidavit" ? "Affidavit" : "Document";

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">{label} Requests</CardTitle>

        <Badge variant="secondary">
          {documentRequests.length} result
          {documentRequests.length === 1 ? "" : "s"}
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request Code</TableHead>
                <TableHead>Donor</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Loading...
                  </TableCell>
                </TableRow>
              ) : documentRequests.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No document requests yet.
                  </TableCell>
                </TableRow>
              ) : (
                documentRequests.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs">
                      {r.displayCode}
                    </TableCell>
                    <TableCell>{r.donor?.fullName ?? "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={
                            (DOC_STATUS_TONE[r.status] as any) ?? "secondary"
                          }
                        >
                          {statusLabel(r)}
                        </Badge>
                        {r.paidUsingCredit && !r.platformChargePaid && (
                          <span className="text-[10px] font-medium leading-none text-amber-600">
                            Paid using credit
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {isDocumentReady(r) ? (
                        variant === "affidavit" ? (
                          <div className="flex justify-end gap-2">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 gap-1.5 text-xs"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  View
                                  <ChevronDown className="h-3.5 w-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {AFFIDAVIT_LAYOUT_OPTIONS.map((opt) => (
                                  <DropdownMenuItem
                                    key={opt.value}
                                    onClick={() => openPreview(r, opt.value)}
                                  >
                                    {opt.label}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>

                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="sm"
                                  className="h-8 gap-1.5 text-xs"
                                  disabled={downloadingId === r.id}
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  {downloadingId === r.id
                                    ? "Downloading..."
                                    : "Download"}
                                  <ChevronDown className="h-3.5 w-3.5" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {AFFIDAVIT_LAYOUT_OPTIONS.map((opt) => (
                                  <DropdownMenuItem
                                    key={opt.value}
                                    onClick={() =>
                                      handleDownload(r, opt.value)
                                    }
                                  >
                                    {opt.label}
                                  </DropdownMenuItem>
                                ))}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        ) : (
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 text-xs"
                              onClick={() =>
                                openPreview(r, DEFAULT_AFFIDAVIT_LAYOUT)
                              }
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </Button>
                            <Button
                              size="sm"
                              className="h-8 gap-1.5 text-xs"
                              onClick={() => handleDownload(r)}
                              disabled={downloadingId === r.id}
                            >
                              <Download className="h-3.5 w-3.5" />
                              {downloadingId === r.id
                                ? "Downloading..."
                                : "Download"}
                            </Button>
                          </div>
                        )
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => navigate(resumeRoute(r))}
                        >
                          Continue
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <DonorDocumentPreview
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        documentRequest={selected}
        variant={variant}
        affidavitLayout={previewLayout}
      />
    </Card>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────

export default function DocumentRequests() {
  const [documentDialogOpen, setDocumentDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("affidavit");

  // Credit-limit status — governs whether the center can open the
  // "Request For Document" flow right now.
  const [creditStatus, setCreditStatus] = useState<CreditLimitStatus | null>(
    null,
  );
  const [creditLoading, setCreditLoading] = useState(true);

  const loadCreditStatus = useCallback(async () => {
    setCreditLoading(true);
    try {
      const status = await creditLimitService.getStatus();
      setCreditStatus(status);
    } catch {
      setCreditStatus(null);
    } finally {
      setCreditLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCreditStatus();
  }, [loadCreditStatus]);

  const limitReached = !!creditStatus?.limitReached;
  const limitMessage =
    creditStatus?.message ??
    "You've reached your credit limit. Please clear your pending payments before submitting a new request.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Document Requests
          </h1>
          <p className="text-sm text-muted-foreground">
            Request, view and download donor documents and affidavits.
          </p>
        </div>
        <div className="flex justify-center gap-3">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    disabled={creditLoading || limitReached}
                    onClick={() => setDocumentDialogOpen(true)}
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Request For Document
                  </Button>
                </span>
              </TooltipTrigger>
              {limitReached && (
                <TooltipContent className="max-w-xs text-xs">
                  {limitMessage}
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {limitReached && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Credit limit reached</AlertTitle>
          <AlertDescription>{limitMessage}</AlertDescription>
        </Alert>
      )}

      <RequestDocumentAadhaarDialog
        open={documentDialogOpen}
        onOpenChange={setDocumentDialogOpen}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
          <TabsTrigger value="affidavit">Affidavit</TabsTrigger>
          <TabsTrigger value="document">Document</TabsTrigger>
        </TabsList>

        <TabsContent value="affidavit" className="mt-4">
          <DocumentRequestsTable variant="affidavit" />
        </TabsContent>

        <TabsContent value="document" className="mt-4">
          <DocumentRequestsTable variant="document" />
        </TabsContent>
      </Tabs>
    </div>
  );
}