// frontend/src/pages/center/DocumentSuccess.tsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, CheckCircle2, Eye, Download, ArrowLeft } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

import {
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";
import { DonorDocumentPreview } from "@/components/center/DonorDocumentPreview";

export default function DocumentSuccess() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const existing = await requestDocumentService.getById(id);
        if (cancelled) return;

        if (!existing) {
          toast.error("We couldn't find that document request.");
          navigate("/center/donor-requests", { replace: true });
          return;
        }
        setRequest(existing);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const handleDownload = async () => {
    if (!request?.donor) return;
    setDownloading(true);
    try {
      await requestDocumentService.downloadPdf(
        request.id,
        request.donor.fullName,
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Download failed";
      toast.error(msg);
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Loading request...</p>
      </div>
    );
  }

  if (!request) return null;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-muted-foreground"
        onClick={() => navigate("/center/donor-requests")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Donor Requests
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Document Request Submitted</CardTitle>
          <CardDescription>
            Both payments are complete. You can now view the donor's details or
            download their document.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-3 py-6">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
            <p className="text-center text-sm text-muted-foreground">
              Request {request.displayCode} is ready for{" "}
              {request.donor?.fullName}.
            </p>
          </div>

          <div className="flex justify-center gap-3">
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => setPreviewOpen(true)}
            >
              <Eye className="h-4 w-4" />
              View
            </Button>
            <Button
              className="bg-primary text-black hover:text-white gap-1.5"
              onClick={handleDownload}
              disabled={downloading}
            >
              <Download className="h-4 w-4" />
              {downloading ? "Downloading..." : "Download"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <DonorDocumentPreview
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        documentRequest={request}
      />
    </div>
  );
}
