// frontend/src/components/center/DonorDocumentPreview.tsx
//
// The "View" dialog used by /admin/document-requests, /center/document-requests
// and the center DocumentSuccess page.
//
// Instead of re-drawing the document in HTML (which could never match the
// PDF exactly — different fonts, sizes, header, footer, spacing), this dialog
// now fetches the SAME PDF the Download button produces
// (server/modules/requestDocument/utils/generateDonorDocumentPdf.ts and
// generateDonorAffidavitPdf.ts, generateDonorUndertakingPdf.ts) and shows it
// inline. So View and Download
// are always identical, and any future change to the PDF generator shows up
// in View automatically — nothing to keep "in sync" by hand.
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, ExternalLink, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";
import {
  type AffidavitLayout,
  AFFIDAVIT_LAYOUT_OPTIONS,
  DEFAULT_AFFIDAVIT_LAYOUT,
} from "@/lib/affidavitLayout";

// "both" (default) shows/downloads the full set — the ART Bank document
// plus the donor's affidavit. "document" shows/downloads only the ART Bank
// document (Form 13 through Form-M1). "affidavit" shows/downloads only the
// Donor's Affidavit AND the Donor's Undertaking (same Full / Half / 40%
// layout applied to both).
type DonorDocumentPreviewVariant = "both" | "document" | "affidavit";

interface DonorDocumentPreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentRequest: DocumentRequest | null;
  variant?: DonorDocumentPreviewVariant;
  /** Only meaningful when variant is "affidavit" (or "both") — which of
   * the Full / Half / 40% Half starting positions to preview/download.
   * Defaults to "full". */
  affidavitLayout?: AffidavitLayout;
}

type PdfState = {
  url: string | null;
  loading: boolean;
  error: string | null;
};

// Fetches a PDF from the server as a blob and exposes it as an object URL
// that can be dropped into an <iframe>. The object URL is revoked when the
// dialog closes / the inputs change so nothing leaks.
function usePdfBlobUrl(
  endpoint: string | null,
  params?: Record<string, string>,
): PdfState {
  const [state, setState] = useState<PdfState>({
    url: null,
    loading: false,
    error: null,
  });

  const paramsKey = params ? JSON.stringify(params) : "";

  useEffect(() => {
    if (!endpoint) {
      setState({ url: null, loading: false, error: null });
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    setState({ url: null, loading: true, error: null });

    api
      .get(endpoint, { params, responseType: "blob" })
      .then((response) => {
        if (cancelled) return;
        // The explicit MIME type is what lets the browser render the blob
        // inside the iframe rather than offering it as a download.
        const blob = new Blob([response.data], { type: "application/pdf" });
        createdUrl = window.URL.createObjectURL(blob);
        setState({ url: createdUrl, loading: false, error: null });
      })
      .catch((err: any) => {
        if (cancelled) return;
        setState({
          url: null,
          loading: false,
          error:
            err?.response?.data?.message ||
            err?.message ||
            "Failed to load document",
        });
      });

    return () => {
      cancelled = true;
      if (createdUrl) window.URL.revokeObjectURL(createdUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, paramsKey]);

  return state;
}

function PdfFrame({
  title,
  state,
}: {
  title: string;
  state: PdfState;
}) {
  if (state.loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading document...
      </div>
    );
  }

  if (state.error) {
    return (
      <p className="py-16 text-center text-sm text-destructive">
        {state.error}
      </p>
    );
  }

  if (!state.url) return null;

  return (
    <div className="mx-auto w-full max-w-[860px]">
      <iframe
        title={title}
        src={`${state.url}#view=FitH`}
        className="h-[75vh] w-full rounded-sm border bg-white shadow-sm"
      />
      <div className="mt-2 text-right">
        <a
          href={state.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline"
        >
          <ExternalLink className="h-3 w-3" />
          Open in new tab
        </a>
      </div>
    </div>
  );
}

export function DonorDocumentPreview({
  open,
  onOpenChange,
  documentRequest,
  variant = "both",
  affidavitLayout = DEFAULT_AFFIDAVIT_LAYOUT,
}: DonorDocumentPreviewProps) {
  const [downloading, setDownloading] = useState(false);
  const donor = documentRequest?.donor;
  const requestId = documentRequest?.id;

  const showDocument = variant === "document" || variant === "both";
  const showAffidavit = variant === "affidavit" || variant === "both";

  // Only fetch while the dialog is open and a donor is attached, and only
  // the PDFs this variant actually shows.
  const canLoad = open && !!requestId && !!donor;

  const documentPdf = usePdfBlobUrl(
    canLoad && showDocument ? `/request-documents/${requestId}/download` : null,
  );
  const affidavitPdf = usePdfBlobUrl(
    canLoad && showAffidavit
      ? `/request-documents/${requestId}/download/affidavit`
      : null,
    { layout: variant === "both" ? DEFAULT_AFFIDAVIT_LAYOUT : affidavitLayout },
  );
  // The undertaking is always shown right below the affidavit and always
  // uses the same Full / Half / 40% layout.
  const undertakingPdf = usePdfBlobUrl(
    canLoad && showAffidavit
      ? `/request-documents/${requestId}/download/undertaking`
      : null,
    { layout: variant === "both" ? DEFAULT_AFFIDAVIT_LAYOUT : affidavitLayout },
  );

  const handleDownload = async () => {
    if (!documentRequest?.donor) return;
    setDownloading(true);
    try {
      if (variant === "document") {
        await requestDocumentService.downloadPdf(
          documentRequest.id,
          documentRequest.donor.fullName,
        );
      } else if (variant === "affidavit") {
        await requestDocumentService.downloadAffidavitPdf(
          documentRequest.id,
          documentRequest.donor.fullName,
          affidavitLayout,
        );
      } else {
        await requestDocumentService.downloadBoth(
          documentRequest.id,
          documentRequest.donor.fullName,
        );
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Download failed";
      toast.error(msg);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] w-full max-w-4xl flex-col gap-0 p-0">
        <div className="flex items-center justify-between border-b bg-neutral-50 px-5 py-3">
          <div>
            <p className="text-sm font-semibold">
              {donor?.fullName ?? "Donor Document"}
              {variant === "affidavit" && " — Affidavit & Undertaking"}
              {variant === "document" && " — Document"}
              {variant === "affidavit" && affidavitLayout !== "full" && (
                <span className="ml-1.5 font-normal text-muted-foreground">
                  (
                  {
                    AFFIDAVIT_LAYOUT_OPTIONS.find(
                      (o) => o.value === affidavitLayout,
                    )?.label
                  }
                  )
                </span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {documentRequest?.displayCode}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={handleDownload}
              disabled={downloading || !donor}
            >
              <Download className="h-3.5 w-3.5" />
              {downloading ? "Downloading..." : "Download"}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-neutral-100 px-4 py-6">
          {!donor ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No donor details available for this request.
            </p>
          ) : (
            <div className="space-y-6">
              {showDocument && (
                <PdfFrame title="Donor document" state={documentPdf} />
              )}

              {variant === "both" && (
                // Heading separating the ART Bank document above from the
                // donor's affidavit below.
                <div className="mx-auto w-full max-w-[860px] px-1">
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-neutral-300" />
                    <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                      Donor's Affidavit
                    </h2>
                    <div className="h-px flex-1 bg-neutral-300" />
                  </div>
                </div>
              )}

              {showAffidavit && (
                <PdfFrame title="Donor's affidavit" state={affidavitPdf} />
              )}

              {showAffidavit && (
                // Heading separating the affidavit above from the donor's
                // undertaking below.
                <div className="mx-auto w-full max-w-[860px] px-1">
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-neutral-300" />
                    <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-500">
                      Donor's Undertaking
                    </h2>
                    <div className="h-px flex-1 bg-neutral-300" />
                  </div>
                </div>
              )}

              {showAffidavit && (
                <PdfFrame title="Donor's undertaking" state={undertakingPdf} />
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}