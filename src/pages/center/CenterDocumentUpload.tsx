// frontend/src/pages/center/CenterDocumentUpload.tsx
//
// NEW — reached from CenterDocumentUploads.tsx's "Upload" / "Re-upload"
// button (/center/document-uploads/:id/upload). Lets the center upload
// its own document against a document request, stored in ImageKit
// (requestDocumentService.uploadCenterDocument).
//
// Behaviour:
//   • No document uploaded yet -> a file picker + "Upload" button.
//   • A document already exists (first load, or right after a
//     successful upload) -> the document is shown inline (image / PDF
//     preview, same isImageUrl/isPdfUrl pattern used on
//     AdminPolicyDocumentReview.tsx) with "D-U-Doc" (download) and
//     "V-U-Doc" (view in a new tab) buttons beside a file picker whose
//     submit button now reads "Re-upload".
// Re-uploading replaces the file already on record (the backend deletes
// the old ImageKit file first), so this never keeps more than one file
// per request no matter how many times it's uploaded.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, ArrowLeft, UploadCloud, Download, Eye, FileText } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui";
import { toast } from "sonner";

import {
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";
import {
  DOCUMENT_ACCEPT_ATTR,
  isSupportedDocument,
  normalizeDocumentFile,
} from "@/lib/donorFormHelpers";

function isImageUrl(url: string) {
  return /\.(jpe?g|png|gif|webp|bmp|svg)(\?.*)?$/i.test(url);
}

function isPdfUrl(url: string) {
  return /\.pdf(\?.*)?$/i.test(url);
}

export default function CenterDocumentUpload() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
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
          navigate("/center/document-uploads", { replace: true });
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

  const handleFilePick = (raw: File | null) => {
    if (!raw) {
      setFile(null);
      return;
    }
    const normalized = normalizeDocumentFile(raw);
    if (!isSupportedDocument(normalized)) {
      toast.error(
        `"${raw.name}" isn't supported. Upload an image (JPG, PNG, WEBP) or a PDF.`,
      );
      return;
    }
    setFile(normalized);
  };

  const onSubmit = async () => {
    if (!id || !file) {
      toast.error("Please select a file to upload.");
      return;
    }
    setUploading(true);
    try {
      const updated = await requestDocumentService.uploadCenterDocument(
        id,
        file,
      );
      setRequest(updated);
      setFile(null);
      toast.success("Document uploaded successfully.");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Upload failed";
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async () => {
    if (!id || !request) return;
    setDownloading(true);
    try {
      await requestDocumentService.downloadCenterDocument(
        id,
        request.centerDocumentName || `${request.donor?.fullName ?? "document"}`,
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Download failed";
      toast.error(msg);
    } finally {
      setDownloading(false);
    }
  };

  const handleView = () => {
    if (!request?.centerDocumentUrl) return;
    window.open(request.centerDocumentUrl, "_blank", "noopener,noreferrer");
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

  const hasDocument = Boolean(request.centerDocumentUrl);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 bg-primary text-muted-foreground"
        onClick={() => navigate("/center/document-uploads")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>
            {hasDocument ? "Re-upload Your Document" : "Upload Your Document"}
          </CardTitle>
          <CardDescription>
            {hasDocument
              ? "Uploading a new file replaces the one already on record for this request."
              : "Upload a document against this request. It's stored securely and can be re-uploaded any time."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border p-4">
            <p className="text-sm text-muted-foreground">Donor</p>
            <p className="font-medium">
              {request.donor?.fullName} ({request.donor?.displayCode})
            </p>
          </div>

          {hasDocument && (
            <div className="space-y-3 rounded-md border p-4">
              <p className="text-sm font-medium">Currently Uploaded Document</p>

              {isImageUrl(request.centerDocumentUrl!) ? (
                <img
                  src={request.centerDocumentUrl!}
                  alt="Uploaded document"
                  className="max-h-[400px] w-full rounded-md border object-contain"
                />
              ) : isPdfUrl(request.centerDocumentUrl!) ? (
                <iframe
                  src={request.centerDocumentUrl!}
                  title="Uploaded document"
                  className="h-[400px] w-full rounded-md border"
                />
              ) : (
                <div className="flex items-center gap-2 rounded-md border p-4 text-sm text-muted-foreground">
                  <FileText className="h-4 w-4" />
                  Preview isn't available for this file type.
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={handleDownload}
                  disabled={downloading}
                >
                  <Download className="h-3.5 w-3.5" />
                  {downloading ? "Downloading..." : "D-U-Doc"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={handleView}
                >
                  <Eye className="h-3.5 w-3.5" />
                  V-U-Doc
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-3 rounded-md border p-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">
                {hasDocument ? "Choose a replacement file" : "Document (image or PDF)"}
              </span>
              <Input
                type="file"
                accept={DOCUMENT_ACCEPT_ATTR}
                onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
              />
            </label>

            <Button
              className="w-full gap-1.5 bg-primary text-black hover:text-white"
              onClick={onSubmit}
              disabled={uploading || !file}
            >
              <UploadCloud className="h-4 w-4" />
              {uploading
                ? "Uploading..."
                : hasDocument
                  ? "Re-upload"
                  : "Upload"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}