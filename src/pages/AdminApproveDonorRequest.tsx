// src/pages/AdminApproveDonorRequest.tsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui";

import {
  donorRequestService,
  type DonorRequest,
  type EligibleDonor,
} from "@/services/adminDonorRequestService";

export default function AdminApproveDonorRequest() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [request, setRequest] = useState<DonorRequest | null>(null);
  const [loadingRequest, setLoadingRequest] = useState(true);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<EligibleDonor[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedDonor, setSelectedDonor] = useState<EligibleDonor | null>(
    null,
  );
  const [notFound, setNotFound] = useState(false);
  const [approving, setApproving] = useState(false);

  // Load the request itself so we know its blood group + display code.
  // If it already has a donor assigned (e.g. admin is revisiting), prefill.
  useEffect(() => {
    if (!id) return;
    (async () => {
      setLoadingRequest(true);
      const r = await donorRequestService.getById(id);
      setRequest(r);
      setLoadingRequest(false);
      if (r?.donor?.aadhaarNumber) {
        setQuery(r.donor.aadhaarNumber);
      }
    })();
  }, [id]);

  // Fetches the list of donors matching this request's blood group.
  // CHANGED — the backend now only ever returns donors that are BOTH a
  // blood-group match for this request AND have donor status
  // "APPROVED"; donors who match on blood group but aren't yet an
  // approved donor won't appear here at all.
  // Runs on mount with an empty query (so the full list — up to 15 —
  // shows immediately below the input), and again on every keystroke to
  // live-filter by Aadhaar prefix. Selecting from the list, or typing a
  // full matching Aadhaar number, marks that donor as selected.
  useEffect(() => {
    if (!id) return;
    setSelectedDonor(null);
    setNotFound(false);

    let cancelled = false;
    setSearching(true);

    const timer = setTimeout(async () => {
      try {
        const donors = await donorRequestService.searchEligibleDonors(
          id,
          query,
        );
        if (cancelled) return;
        setResults(donors);

        const trimmed = query.trim();
        const exact = donors.find((d) => d.aadhaarNumber === trimmed);
        if (exact) {
          setSelectedDonor(exact);
        } else if (/^\d{12}$/.test(trimmed)) {
          // Fully typed 12-digit Aadhaar but no approved match for this
          // blood group.
          setNotFound(true);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, query]);

  const handleSelect = (donor: EligibleDonor) => {
    setSelectedDonor(donor);
    setQuery(donor.aadhaarNumber);
    setNotFound(false);
  };

  const handleApprove = async () => {
    if (!id || !selectedDonor) return;
    setApproving(true);
    try {
      await donorRequestService.updateStatus(id, "APPROVED", selectedDonor.id);
      toast.success(
        `Request ${request?.displayCode ?? ""} approved and assigned to ${selectedDonor.fullName}.`,
      );
      navigate("/admin/donor-requests");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to approve request";
      toast.error(msg);
    } finally {
      setApproving(false);
    }
  };

  // Show the browsable list whenever nothing is selected yet — this
  // covers both the initial "show everyone" state (query empty) and the
  // live-filtered state while the admin is typing.
  const showList = useMemo(() => !selectedDonor, [selectedDonor]);

  if (loadingRequest) {
    return (
      <div className="flex justify-center py-16 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!request) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Donor request not found.
        </p>
        <Button variant="outline" onClick={() => navigate("/admin/donor-requests")}>
          Back to Donor Requests
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-xs"
        onClick={() => navigate("/admin/donor-requests")}
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back
      </Button>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Approve Donor Request
        </h1>
        <p className="text-sm text-muted-foreground">
          Assign a donor to request{" "}
          <span className="font-mono">{request.displayCode}</span>
          {request.center?.centerName ? ` from ${request.center.centerName}` : ""}.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            Blood Group Requested
            <Badge variant="secondary">{request.bloodGroup ?? "—"}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <label
              className="text-sm font-medium"
              htmlFor="donorAadhaarSearch"
            >
              Enter Aadhaar number of donor
            </label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                id="donorAadhaarSearch"
                className="pl-8"
                placeholder="Enter 12-digit Aadhaar number, or pick from the list below"
                inputMode="numeric"
                maxLength={12}
                value={query}
                onChange={(e) =>
                  setQuery(e.target.value.replace(/\D/g, "").slice(0, 12))
                }
              />
            </div>

            {searching && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Loading donors...
              </p>
            )}

            {!searching && selectedDonor && (
              <p className="flex items-center gap-1.5 text-xs text-emerald-600">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Selected: {selectedDonor.aadhaarNumber} — {selectedDonor.fullName}
              </p>
            )}

            {!searching && !selectedDonor && notFound && (
              <p className="text-xs text-destructive">
                No approved {request.bloodGroup} donor found with this
                Aadhaar number.
              </p>
            )}

            {/* Browsable / live-filtered donor list — shown by default
               (empty query = full list for this blood group) and updates
               as the admin types. Only donors with status "APPROVED"
               show up here (enforced by the backend). Clicking an entry
               selects that donor and fills only the Aadhaar number into
               the input above. */}
            {!searching && showList && (
              <>
                {results.length > 0 ? (
                  <div className="max-h-56 overflow-y-auto rounded-md border">
                    {results.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted"
                        onClick={() => handleSelect(d)}
                      >
                        <span className="font-mono text-xs">
                          {d.aadhaarNumber}
                        </span>
                        <span className="text-muted-foreground">
                          {d.fullName}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  !notFound && (
                    <p className="text-xs text-muted-foreground">
                      {query.trim().length > 0
                        ? "No matching approved donors yet — keep typing."
                        : `No approved ${request.bloodGroup ?? ""} donors available.`}
                    </p>
                  )
                )}
              </>
            )}
          </div>

          <Button
            className="w-full"
            disabled={!selectedDonor || approving}
            onClick={handleApprove}
          >
            {approving ? "Approving..." : "Approve"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}