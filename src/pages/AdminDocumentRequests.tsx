// src/pages/AdminDocumentRequests.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Eye, Download, ChevronDown } from "lucide-react";
import { toast } from "sonner";

import {
  documentRequestService,
  type DocumentRequest,
} from "@/services/adminDonorRequestService";
import { DonorDocumentPreview } from "@/components/center/DonorDocumentPreview";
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

function isDocumentReady(r: DocumentRequest) {
  return r.status === "COMPLETED";
}

type DocumentTabVariant = "document" | "affidavit";

// ─── Shared table — same rows for both tabs, only the View/Download
// behaviour (via `variant`) differs. ────────────────────────────────────────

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

  const load = async () => {
    setLoading(true);
    try {
      const data = await documentRequestService.getAll();
      setDocumentRequests(data);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load document requests",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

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
        await documentRequestService.downloadAffidavitPdf(
          r.id,
          r.donor.fullName,
          layout,
        );
      } else {
        await documentRequestService.downloadPdf(r.id, r.donor.fullName);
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
                      <Badge
                        variant={
                          (DOC_STATUS_TONE[r.status] as any) ?? "secondary"
                        }
                      >
                        {statusLabel(r)}
                      </Badge>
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
                      ) : r.status === "POLICY_DOCUMENT_SUBMITTED" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 text-xs"
                          onClick={() =>
                            navigate(`/admin/document-requests/${r.id}/review`)
                          }
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          after center make payment View and Download buttons
                          appear
                        </span>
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

export default function AdminDocumentRequests() {
  const [activeTab, setActiveTab] = useState("affidavit");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Document Requests
          </h1>
          <p className="text-sm text-muted-foreground">
            Review document requests submitted by centers, and view or
            download donor documents and affidavits.
          </p>
        </div>
      </div>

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