//frontend/src/pages/center/DocumentPolicyUpload.tsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, ArrowLeft, UploadCloud, Clock3 } from "lucide-react";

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

const ADMIN_CONTACT = "7303926501";

export default function DocumentPolicyUpload() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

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

        // CHANGED — a request that's been deferred via "Use Credit
        // Limit" (paidUsingCredit) has already resolved its platform
        // charge decision on DocumentPlatformChargeGate.tsx, even
        // though platformChargePaid itself is still false. Only bounce
        // back to the platform-charge step if neither is true.
        if (!existing.platformChargePaid && !existing.paidUsingCredit) {
          navigate(`/center/donor-requests/document/${id}/platform-charge`, { replace: true });
          return;
        }

        if (existing.status === "COMPLETED") {
          navigate(`/center/donor-requests/document/${id}/success`, { replace: true });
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

  const onSubmit = async () => {
    if (!id || !file) {
      toast.error("Please select a file to upload.");
      return;
    }
    setUploading(true);
    try {
      const updated = await requestDocumentService.uploadPolicyDocument(id, file);
      setRequest(updated);
      toast.success("Policy document submitted for review.");
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || "Upload failed";
      toast.error(msg);
    } finally {
      setUploading(false);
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

  const awaitingReview = request.policyDocumentStatus === "PENDING";
  const rejected = request.policyDocumentStatus === "REJECTED";

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 bg-primary text-muted-foreground"
        onClick={() => navigate(`/center/donor-requests/document/${id}/platform-charge`)}
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Upload Your Policy Document</CardTitle>
          <CardDescription>
            Since you've already purchased a policy, upload the document here for admin review.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border p-4">
            <p className="text-sm text-muted-foreground">Donor</p>
            <p className="font-medium">
              {request.donor?.fullName} ({request.donor?.displayCode})
            </p>
          </div>

          {awaitingReview ? (
            <div className="flex flex-col items-center gap-3 rounded-md border p-6 text-center">
              <Clock3 className="h-8 w-8 text-amber-500" />
              <p className="text-sm font-medium">Your document is under review</p>
              <p className="text-sm text-muted-foreground">
                You will get the document download button after your policy document is
                approved. This usually takes up to 72 hours.
              </p>
              <p className="text-sm text-muted-foreground">
                For more information, contact admin at{" "}
                <span className="font-medium text-foreground">{ADMIN_CONTACT}</span>.
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-md border p-4">
              {rejected && (
                <p className="text-sm text-destructive">
                  Your previous document was rejected
                  {request.policyDocumentRemarks ? `: ${request.policyDocumentRemarks}` : "."}
                  {" "}Please upload a valid document.
                </p>
              )}

              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">Policy Document (PDF, JPG, PNG)</span>
                <Input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
              </label>

              <Button className=" bg-primary text-black hover:text-white w-full gap-1.5" onClick={onSubmit} disabled={uploading || !file}>
                <UploadCloud className="h-4 w-4 bg-primary" />
                {uploading ? "Uploading..." : "Submit Document"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}