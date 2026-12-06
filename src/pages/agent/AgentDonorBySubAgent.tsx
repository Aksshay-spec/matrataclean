// frontend/src/pages/agent/AgentDonorBySubAgent.tsx
import { useEffect, useMemo, useState } from "react";
import { Loader2, PhoneCall, PhoneOutgoing } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  agentSubAgentDonorService,
  type AgentSubAgentDonor,
  type CallStatus,
} from "@/services/agent/agentSubAgentDonorService";

const TOTAL_COLS = 8;

function CallStatusCell({
  donor,
  updating,
  onUpdate,
}: {
  donor: AgentSubAgentDonor;
  updating: boolean;
  onUpdate: (id: string, status: CallStatus) => void;
}) {
  const status = donor.callStatus ?? null;

  // One-way progression, mirrored from the backend's transition rule:
  //   null -> CALL_DONE -> FOLLOW_UP (locked after this)
  const callDoneDisabled = status !== null || updating;
  const followUpDisabled = status !== "CALL_DONE" || updating;

  if (status === "FOLLOW_UP") {
    return (
      <Badge variant="default" className="gap-1.5">
        <PhoneOutgoing className="h-3.5 w-3.5" />
        Follow-up Done
      </Badge>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "CALL_DONE" && (
        <Badge variant="secondary" className="gap-1.5">
          <PhoneCall className="h-3.5 w-3.5" />
          Call Done
        </Badge>
      )}

      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 gap-1.5 text-xs"
        disabled={callDoneDisabled}
        onClick={() => onUpdate(donor.id, "CALL_DONE")}
      >
        {updating ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <PhoneCall className="h-3.5 w-3.5" />
        )}
        Call Done
      </Button>

      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 gap-1.5 text-xs"
        disabled={followUpDisabled}
        onClick={() => onUpdate(donor.id, "FOLLOW_UP")}
      >
        {updating ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <PhoneOutgoing className="h-3.5 w-3.5" />
        )}
        Follow-up
      </Button>
    </div>
  );
}

export default function AgentDonorBySubAgent() {
  const [donors, setDonors] = useState<AgentSubAgentDonor[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const loadDonors = async () => {
    setLoading(true);
    try {
      const data = await agentSubAgentDonorService.list();
      setDonors(data);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load sub-agent donors",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDonors();
  }, []);

  const handleUpdateCallStatus = async (id: string, status: CallStatus) => {
    setUpdatingId(id);
    try {
      const updated = await agentSubAgentDonorService.updateCallStatus(
        id,
        status,
      );
      setDonors((prev) =>
        prev.map((d) =>
          d.id === id
            ? {
                ...d,
                callStatus: updated.callStatus,
                callStatusUpdatedAt: updated.callStatusUpdatedAt,
              }
            : d,
        ),
      );
      toast.success(
        status === "CALL_DONE"
          ? "Marked as Call Done."
          : "Marked as Follow-up.",
      );
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to update call status",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const total = donors.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const paged = useMemo(
    () => donors.slice((page - 1) * pageSize, page * pageSize),
    [donors, page, pageSize],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Donors Added by Sub-Agents
        </h1>
        <p className="text-sm text-muted-foreground">
          Track and follow up on donors sub-agents have added.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Donor List</CardTitle>
          <Badge variant="secondary">
            {total} result{total === 1 ? "" : "s"}
          </Badge>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aadhaar</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Blood Group</TableHead>
                  <TableHead>Request Code</TableHead>
                  <TableHead>Sub-Agent</TableHead>
                  <TableHead>Added On</TableHead>
                  <TableHead>Status</TableHead>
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
                ) : paged.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={TOTAL_COLS}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No sub-agent donors found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paged.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-mono text-xs">
                        {d.aadhaarNumber}
                      </TableCell>
                      <TableCell className="font-medium">
                        {d.fullName}
                      </TableCell>
                      <TableCell className="text-xs">
                        {d.mobileNumber ?? "—"}
                      </TableCell>
                      <TableCell>
                        {d.bloodGroup ? (
                          <Badge
                            variant="outline"
                            className="border-primary/40 text-primary"
                          >
                            {d.bloodGroup}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {d.request?.displayCode ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {d.subAgent?.name ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(d.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <CallStatusCell
                          donor={d}
                          updating={updatingId === d.id}
                          onUpdate={handleUpdateCallStatus}
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              Rows per page
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(Number(v));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[5, 10, 20, 50].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}