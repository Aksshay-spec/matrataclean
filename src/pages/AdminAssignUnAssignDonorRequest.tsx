// src/pages/AdminAssignUnAssignDonorRequest.tsx
import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Filter, UserPlus, X } from "lucide-react";
import { toast } from "sonner";

import {
  donorRequestService,
  BLOOD_GROUPS,
  type DonorRequest,
  type UnassignedFilterParams,
} from "@/services/adminDonorRequestService";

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

function isSubAgentAssigned(r: DonorRequest) {
  return r.assignedSubAgents.length > 0;
}

// ─── Assigned Requests tab (assigned to one or more sub-agents) ───────────
// UNCHANGED

function AssignedRequestsTab({
  requests,
  loading,
}: {
  requests: DonorRequest[];
  loading: boolean;
}) {
  const assignedRequests = useMemo(
    () => requests.filter(isSubAgentAssigned),
    [requests],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Assigned Requests</CardTitle>
        <Badge variant="secondary">
          {assignedRequests.length} result
          {assignedRequests.length === 1 ? "" : "s"}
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
                <TableHead>Sub-Agent(s)</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Loading...
                  </TableCell>
                </TableRow>
              ) : assignedRequests.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No assigned requests yet.
                  </TableCell>
                </TableRow>
              ) : (
                assignedRequests.map((r) => (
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
                    <TableCell className="text-xs">
                      <div className="flex flex-wrap gap-1">
                        {r.assignedSubAgents.map((sa) => (
                          <Badge key={sa.id} variant="outline" className="text-[10px]">
                            {sa.name} ({sa.displayCode})
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={(STATUS_TONE[r.status] as any) ?? "secondary"}
                      >
                        {r.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Un-assigned Requests tab (no sub-agent yet, status REQUESTED) ─────────

function UnassignedRequestsTab({
  requests,
  loading,
}: {
  requests: DonorRequest[];
  loading: boolean;
}) {
  const baseUnassignedRequests = useMemo(
    () =>
      requests.filter(
        (r) => !isSubAgentAssigned(r) && r.status === "REQUESTED",
      ),
    [requests],
  );

  const [filterOpen, setFilterOpen] = useState(false);
  const [filterLoading, setFilterLoading] = useState(false);
  const [draftFilters, setDraftFilters] = useState<UnassignedFilterParams>({});
  const [appliedFilters, setAppliedFilters] =
    useState<UnassignedFilterParams | null>(null);
  const [filteredResults, setFilteredResults] = useState<
    DonorRequest[] | null
  >(null);

  const hasActiveFilters =
    !!appliedFilters &&
    Object.values(appliedFilters).some((v) => !!v && String(v).trim() !== "");

  // Falls back to the un-filtered list until the admin actually applies a filter.
  const displayedRequests = filteredResults ?? baseUnassignedRequests;

  const handleApplyFilters = async () => {
    setFilterLoading(true);
    try {
      const cleaned: UnassignedFilterParams = {
        ...(draftFilters.bloodGroup
          ? { bloodGroup: draftFilters.bloodGroup }
          : {}),
        ...(draftFilters.state?.trim()
          ? { state: draftFilters.state.trim() }
          : {}),
        ...(draftFilters.city?.trim()
          ? { city: draftFilters.city.trim() }
          : {}),
      };

      const data = await donorRequestService.getUnassignedForSubAgent(
        cleaned,
      );

      setFilteredResults(
        data.filter((r) => !isSubAgentAssigned(r) && r.status === "REQUESTED"),
      );
      setAppliedFilters(cleaned);
      setFilterOpen(false);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to filter requests",
      );
    } finally {
      setFilterLoading(false);
    }
  };

  const handleResetFilters = () => {
    setDraftFilters({});
    setAppliedFilters(null);
    setFilteredResults(null);
    setFilterOpen(false);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Un-assigned Requests</CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="secondary">
            {displayedRequests.length} result
            {displayedRequests.length === 1 ? "" : "s"}
          </Badge>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-muted-foreground"
              onClick={handleResetFilters}
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}

          <Popover open={filterOpen} onOpenChange={setFilterOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1.5">
                <Filter className="h-3.5 w-3.5" />
                Filter
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-72 space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="filter-state">State</Label>
                <Input
                  id="filter-state"
                  placeholder="e.g. Karnataka"
                  value={draftFilters.state ?? ""}
                  onChange={(e) =>
                    setDraftFilters((f) => ({ ...f, state: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="filter-city">City</Label>
                <Input
                  id="filter-city"
                  placeholder="e.g. Bengaluru"
                  value={draftFilters.city ?? ""}
                  onChange={(e) =>
                    setDraftFilters((f) => ({ ...f, city: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="filter-blood-group">Blood Group</Label>
                <Select
                  value={draftFilters.bloodGroup ?? "ANY"}
                  onValueChange={(value) =>
                    setDraftFilters((f) => ({
                      ...f,
                      bloodGroup: value === "ANY" ? undefined : value,
                    }))
                  }
                >
                  <SelectTrigger id="filter-blood-group">
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ANY">Any</SelectItem>
                    {BLOOD_GROUPS.map((bg) => (
                      <SelectItem key={bg} value={bg}>
                        {bg}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  disabled={filterLoading}
                >
                  Reset
                </Button>
                <Button
                  size="sm"
                  onClick={handleApplyFilters}
                  disabled={filterLoading}
                >
                  {filterLoading ? "Filtering..." : "Apply"}
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Request Code</TableHead>
                <TableHead>Center</TableHead>
                <TableHead>State</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Blood Group</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading || filterLoading ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Loading...
                  </TableCell>
                </TableRow>
              ) : displayedRequests.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="py-10 text-center text-muted-foreground"
                  >
                    {hasActiveFilters
                      ? "No requests match this filter."
                      : "No un-assigned requests."}
                  </TableCell>
                </TableRow>
              ) : (
                displayedRequests.map((r) => (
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
                    <TableCell className="text-xs">
                      {r.center?.user?.state || "-"}
                    </TableCell>
                    <TableCell className="text-xs">
                      {r.center?.user?.city || "-"}
                    </TableCell>
                    <TableCell>{r.bloodGroup ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={(STATUS_TONE[r.status] as any) ?? "secondary"}
                      >
                        {r.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────
//
// CHANGED:
//  - "Assign to Sub-Agent" (previously the "Filter" button inside the
//    Un-assigned card) now lives in its own row, aligned with the Tabs
//    list, on the opposite (right) side — matching the client screenshot.
//  - Its onClick / destination is untouched: it still navigates to
//    "/admin/donor-requests-assignment/filter", same as before.
//  - It's only rendered while the "unassigned" tab is active; switching to
//    "Assigned Requests" hides it.

export default function AdminAssignUnAssignDonorRequest() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("unassigned");
  const [requests, setRequests] = useState<DonorRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await donorRequestService.list();
      setRequests(data);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load donor requests",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Donor Requests — Sub-Agent Assignment
          </h1>
          <p className="text-sm text-muted-foreground">
            Track which requests have a sub-agent assigned and route the ones
            that don't.
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="unassigned">Un-assigned Requests</TabsTrigger>
            <TabsTrigger value="assigned">Assigned Requests</TabsTrigger>
          </TabsList>

          {activeTab === "unassigned" && (
            <Button
              size="sm"
              className="bg-primary text-black hover:text-white h-8 gap-1.5"
              onClick={() =>
                navigate("/admin/donor-requests-assignment/filter")
              }
            >
              <UserPlus className="h-3.5 w-3.5" />
              Assign to Sub-Agent
            </Button>
          )}
        </div>

        <TabsContent value="unassigned" className="mt-4">
          <UnassignedRequestsTab requests={requests} loading={loading} />
        </TabsContent>

        <TabsContent value="assigned" className="mt-4">
          <AssignedRequestsTab requests={requests} loading={loading} />
        </TabsContent>
      </Tabs>
    </div>
  );
}