// src/pages/AdminPolicyDocumentReview.tsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileText, ExternalLink } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  documentRequestService,
  type DocumentRequest,
} from "@/services/adminDonorRequestService";

function isImageUrl(url: string) {
  return /\.(jpe?g|png|gif|webp|bmp|svg)(\?.*)?$/i.test(url);
}

function isPdfUrl(url: string) {
  return /\.pdf(\?.*)?$/i.test(url);
}

export default function AdminPolicyDocumentReview() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [loading, setLoading] = useState(true);

  const [policyId, setPolicyId] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    documentRequestService
      .getById(id)
      .then((data) => {
        if (!cancelled) setRequest(data);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const trimmedConfirm = confirmText.trim();
  const isApprove = trimmedConfirm === "Approve";
  const isDecline = trimmedConfirm === "Decline";
  const canSubmit =
    policyId.trim().length > 0 && (isApprove || isDecline) && !submitting;

  const handleSubmit = async () => {
    if (!id || !canSubmit) return;
    setSubmitting(true);
    try {
      const status = isApprove ? "APPROVED" : "REJECTED";
      await documentRequestService.reviewPolicyDocument(
        id,
        status,
        policyId.trim(),
        remarks.trim() || undefined,
      );
      toast.success(
        status === "APPROVED"
          ? "Policy document approved."
          : "Policy document declined.",
      );
      navigate("/admin/donor-requests");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to submit review";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-10 text-center text-muted-foreground">Loading...</div>
    );
  }

  if (!request) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back
        </Button>
        <p className="text-sm text-muted-foreground">
          Document request not found.
        </p>
      </div>
    );
  }

  const url = request.policyDocumentUrl;
  const alreadyReviewed = request.policyDocumentStatus !== "PENDING";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 mb-1"
            onClick={() => navigate(-1)}
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Back
          </Button>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Review Policy Document
          </h1>
          <p className="text-sm text-muted-foreground">
            {request.displayCode} · {request.donor?.fullName ?? "—"}
          </p>
        </div>
        <Badge variant="secondary">
          {request.policyDocumentStatus ?? "PENDING"}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Submitted Document</CardTitle>
        </CardHeader>
        <CardContent>
          {!url ? (
            <p className="text-sm text-muted-foreground">
              No document was submitted for this request.
            </p>
          ) : (
            <div className="space-y-3">
              {isImageUrl(url) ? (
                <img
                  src={url}
                  alt="Submitted policy document"
                  className="max-h-[600px] w-full rounded-md border object-contain"
                />
              ) : isPdfUrl(url) ? (
                <iframe
                  src={url}
                  title="Submitted policy document"
                  className="h-[600px] w-full rounded-md border"
                />
              ) : (
                <div className="flex items-center gap-2 rounded-md border p-4 text-sm text-muted-foreground">
                  <FileText className="h-4 w-4" />
                  Preview isn't available for this file type.
                </div>
              )}

              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open in new tab
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Decision</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {alreadyReviewed ? (
            <p className="text-sm text-muted-foreground">
              This document has already been{" "}
              {request.policyDocumentStatus?.toLowerCase()}.
              {request.policyDocumentRemarks
                ? ` Remarks: ${request.policyDocumentRemarks}`
                : ""}
            </p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="policyId">Policy ID</Label>
                <Input
                  id="policyId"
                  placeholder="Enter the policy ID"
                  value={policyId}
                  onChange={(e) => setPolicyId(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="decision">
                  Type <span className="font-semibold">Approve</span> or{" "}
                  <span className="font-semibold">Decline</span>
                </Label>
                <Input
                  id="decision"
                  placeholder="Approve or Decline"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                />
                {confirmText.trim().length > 0 && !isApprove && !isDecline && (
                  <p className="text-xs text-destructive">
                    Type exactly "Approve" or "Decline".
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="remarks">Remarks (optional)</Label>
                <Textarea
                  id="remarks"
                  placeholder="Any notes about this decision..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  rows={3}
                />
              </div>

              <Button onClick={handleSubmit} disabled={!canSubmit}>
                {submitting
                  ? "Submitting..."
                  : isApprove
                    ? "Approve & Submit"
                    : isDecline
                      ? "Decline & Submit"
                      : "Submit"}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
