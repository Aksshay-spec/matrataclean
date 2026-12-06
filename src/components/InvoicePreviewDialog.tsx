// frontend/src/components/InvoicePreviewDialog.tsx
//
// NEW — shared by the Admin and Center "Bills & Invoices" pages.
// The "View" button opens this dialog, which shows the exact same invoice
// PDF that the "Invoice" button downloads (GET /request-documents/:id/invoice),
// inline in the page, for both Paid and UnPaid rows.
import { useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { fetchInvoicePdfBlob, saveInvoiceBlob } from "@/lib/invoice";

interface InvoicePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** DocumentRequest id; the invoice is fetched whenever this changes while open. */
  documentRequestId: string | null;
  /** DocumentRequest displayCode — used for the title and download filename. */
  requestCode: string | null;
}

export function InvoicePreviewDialog({
  open,
  onOpenChange,
  documentRequestId,
  requestCode,
}: InvoicePreviewDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !documentRequestId) return;

    let cancelled = false;
    let createdUrl: string | null = null;

    setLoading(true);
    setError(null);
    setBlob(null);
    setBlobUrl(null);

    fetchInvoicePdfBlob(documentRequestId)
      .then((b) => {
        if (cancelled) return;
        createdUrl = window.URL.createObjectURL(b);
        setBlob(b);
        setBlobUrl(createdUrl);
      })
      .catch((err: any) => {
        if (cancelled) return;
        const msg = err?.message || "Failed to load invoice";
        setError(msg);
        toast.error(msg);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      if (createdUrl) window.URL.revokeObjectURL(createdUrl);
    };
  }, [open, documentRequestId]);

  const onDownload = () => {
    if (blob && requestCode) saveInvoiceBlob(blob, requestCode);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] w-[95vw] max-w-4xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle>Invoice</DialogTitle>
          <DialogDescription>
            {requestCode ? `Request ${requestCode}` : "Loading invoice..."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-hidden rounded-md border bg-muted/30">
          {loading ? (
            <div className="flex h-full flex-col items-center justify-center gap-2">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Loading invoice...</p>
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-destructive">
              {error}
            </div>
          ) : blobUrl ? (
            <iframe
              src={blobUrl}
              title={`Invoice ${requestCode ?? ""}`}
              className="h-full w-full"
            />
          ) : null}
        </div>

        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={!blob}
            onClick={onDownload}
          >
            <Download className="h-4 w-4" />
            Download
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}