// frontend/src/pages/center/CenterDocumentUploads.tsx
//
// NEW — a standalone page showing exactly the "Document Requests" tab's
// content from /center/donor-requests (same table, same columns, same
// "Continue" gating for a request that isn't ready yet), but with the
// View / Download buttons replaced by an Upload / Re-upload flow for a
// document the CENTER itself uploads against the request (stored in
// ImageKit — see requestDocumentService.uploadCenterDocument). This is a
// separate document from the donor PDF (View/Download on the original
// tab) and separate from the policy document review flow.
//
// Action column, once a request is ready (same `isDocumentReady` rule as
// the original tab):
//   • no center document uploaded yet -> a single "Upload" button
//   • a center document exists        -> "Re-upload" + "D-U-Doc"
//     (download) + "V-U-Doc" (view) — all three, together, same as
//     View/Download used to sit together on the original tab.
// Both Upload and Re-upload go to CenterDocumentUpload.tsx
// (/center/document-uploads/:id/upload), which itself also shows the
// same Re-upload / D-U-Doc / V-U-Doc trio once a file exists, so the
// state is consistent whichever page the center is looking at.

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UploadCloud, Download, Eye } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { toast } from "sonner";

import {
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";

// Same tone map + readiness rule as the Document Requests tab on
// /center/donor-requests (src/pages/center/DonorRequests.tsx), kept in
// sync deliberately since this page shows the identical row set.
const DOC_STATUS_TONE: Record<string, string> = {
  PENDING: "secondary",
  PLATFORM_CHARGE_PAID: "secondary",
  POLICY_CHARGE_PAID: "secondary",
  POLICY_DOCUMENT_SUBMITTED: "secondary",
  COMPLETED: "default",
  CANCELLED: "destructive",
};

function isDocumentReady(r: DocumentRequest) {
  return (
    r.status === "COMPLETED" || r.platformChargePaid || r.paidUsingCredit
  );
}

function statusLabel(r: DocumentRequest) {
  if (r.status === "POLICY_DOCUMENT_SUBMITTED")
    return "Policy Doc Under Review";
  return r.status.replace(/_/g, " ");
}

function resumeRoute(r: DocumentRequest) {
  if (!r.platformChargePaid)
    return `/center/donor-requests/document/${r.id}/platform-charge`;
  if (r.policySource === "SELF_UPLOADED")
    return `/center/donor-requests/document/${r.id}/policy-upload`;
  if (r.policySource === "PLATFORM")
    return `/center/donor-requests/document/${r.id}/policy-charge`;
  return `/center/donor-requests/document/${r.id}/platform-charge`;
}

export default function CenterDocumentUploads() {
  const navigate = useNavigate();
  const [documentRequests, setDocumentRequests] = useState<DocumentRequest[]>(
    [],
  );
  const [loading, setLoading] = useState(false);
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

  const handleDownload = async (r: DocumentRequest) => {
    setDownloadingId(r.id);
    try {
      await requestDocumentService.downloadCenterDocument(
        r.id,
        r.centerDocumentName || `${r.donor?.fullName ?? "document"}`,
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Download failed";
      toast.error(msg);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleView = (r: DocumentRequest) => {
    if (!r.centerDocumentUrl) return;
    window.open(r.centerDocumentUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <TooltipProvider>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Document Uploads
          </h1>
          <p className="text-sm text-muted-foreground">
            Upload your own document against each request. Re-uploading
            replaces the file already on record.
          </p>
        </div>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Document Requests</CardTitle>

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
                                (DOC_STATUS_TONE[r.status] as any) ??
                                "secondary"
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
                            <div className="flex flex-wrap justify-end gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                onClick={() =>
                                  navigate(
                                    `/center/document-uploads/${r.id}/upload`,
                                  )
                                }
                              >
                                <UploadCloud className="h-3.5 w-3.5" />
                                {r.centerDocumentUrl ? "Re-upload" : "Upload"}
                              </Button>

                              {r.centerDocumentUrl && (
                                <>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        size="sm"
                                        className="h-8 gap-1.5 text-xs"
                                        onClick={() => handleDownload(r)}
                                        disabled={downloadingId === r.id}
                                      >
                                        <Download className="h-3.5 w-3.5" />
                                        {downloadingId === r.id
                                          ? "..."
                                          : "D-U-Doc"}
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      Download Uploaded Doc
                                    </TooltipContent>
                                  </Tooltip>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-8 gap-1.5 text-xs"
                                        onClick={() => handleView(r)}
                                      >
                                        <Eye className="h-3.5 w-3.5" />
                                        V-U-Doc
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      View Uploaded Doc
                                    </TooltipContent>
                                  </Tooltip>
                                </>
                              )}
                            </div>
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
        </Card>
      </div>
    </TooltipProvider>
  );
}