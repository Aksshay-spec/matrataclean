// src/pages/subAgent/SubAgentDonorRequests.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserPlus } from "lucide-react";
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
  donorRequestService,
  type DonorRequest,
} from "@/services/adminDonorRequestService";
// import { requestDonorCountService } from "@/services/subAgent/subAgentAddDonorService";
import { subAgentDonorCountService } from "@/services/subAgent/subAgentDonorService";

const STATUS_TONE: Record<string, string> = {
  REQUESTED: "secondary",
  PENDING: "secondary",
  APPROVED: "default",
  ASSIGNED: "default",
  IN_PROCESS: "secondary",
  COMPLETED: "default",
  REJECTED: "destructive",
  CANCELLED: "destructive",
};

// One more column for "Add Count", plus one for "Action".
const TOTAL_COLS = 8;

export default function SubAgentDonorRequests() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<DonorRequest[]>([]);
  const [donorCounts, setDonorCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  const loadRequests = async () => {
    setLoading(true);
    try {
      // Backend scopes GET /donor-requests to assignedSubAgentId === the
      // logged-in sub-agent, same pattern used for CENTER scoping.
      const [data, counts] = await Promise.all([
        donorRequestService.list(),
        subAgentDonorCountService.getCountsByRequest(),
      ]);
      setRequests(data);
      setDonorCounts(counts);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load your assigned requests",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  // Sends the sub-agent to the (simplified) create-donor flow, carrying
  // along which blood group this request is for and which request
  // triggered it, so the create page can pre-fill/disable the Blood
  // Group field and route back here afterwards.
  const handleAddDonorForRequest = (request: DonorRequest) => {
    const params = new URLSearchParams();
    if (request.bloodGroup) params.set("bloodGroup", request.bloodGroup);
    params.set("requestId", request.id);
    navigate(`/sub-agent/donors/create?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          My Assigned Requests
        </h1>
        <p className="text-sm text-muted-foreground">
          Donor requests the admin has handed off to you.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Assigned Requests</CardTitle>
          <Badge variant="secondary">
            {requests.length} result{requests.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request Code</TableHead>
                  <TableHead>Center</TableHead>
                  <TableHead>Blood Group</TableHead>
                  <TableHead>Donor</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Add Count</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={TOTAL_COLS}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : requests.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={TOTAL_COLS}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No requests have been assigned to you yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  requests.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs">
                        {r.displayCode}
                      </TableCell>
                      <TableCell>
                        {r.center?.centerName ?? "—"}
                        {r.center?.displayCode && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            ({r.center.displayCode})
                          </span>
                        )}
                      </TableCell>
                      <TableCell>{r.bloodGroup ?? "—"}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {r.donor?.aadhaarNumber ?? (
                          <span className="font-sans text-muted-foreground">
                            Not assigned
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={donorCounts[r.id] ? "default" : "secondary"}
                        >
                          {donorCounts[r.id] ?? 0}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            (STATUS_TONE[r.status] as any) ?? "secondary"
                          }
                        >
                          {r.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          className="gap-1.5 whitespace-nowrap text-xs bg-primary text-black hover:text-white"
                          disabled={!r.bloodGroup}
                          title={
                            r.bloodGroup
                              ? undefined
                              : "This request has no blood group set"
                          }
                          onClick={() => handleAddDonorForRequest(r)}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add {r.bloodGroup ?? "Blood Group"} Donor
                        </Button>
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
  );
}
