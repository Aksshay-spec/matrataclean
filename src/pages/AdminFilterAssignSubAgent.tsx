// src/pages/AdminFilterAssignSubAgent.tsx
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { ArrowLeft, UserCheck, X } from "lucide-react";
import { toast } from "sonner";

import {
  donorRequestService,
  BLOOD_GROUPS,
  type DonorRequest,
} from "@/services/adminDonorRequestService";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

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

export default function AdminFilterAssignSubAgent() {
  const navigate = useNavigate();

  const [bloodGroup, setBloodGroup] = useState<string | undefined>(undefined);
  const [stateFilter, setStateFilter] = useState<string | undefined>(undefined);
  const [cityFilter, setCityFilter] = useState<string | undefined>(undefined);

  const [requests, setRequests] = useState<DonorRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const cityOptions = useMemo(
    () => getCitiesForState(stateFilter),
    [stateFilter],
  );

  const hasActiveFilter = !!bloodGroup || !!stateFilter || !!cityFilter;

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await donorRequestService.getUnassignedForSubAgent({
        bloodGroup,
        state: stateFilter,
        city: cityFilter,
      });
      setRequests(data);
      setSelectedIds(new Set());
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load un-assigned requests",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloodGroup, stateFilter, cityFilter]);

  const handleBloodGroupChange = (value: string) => {
    setBloodGroup(value === "ALL" ? undefined : value);
  };

  const handleStateChange = (value: string) => {
    setStateFilter(value === "ALL" ? undefined : value);
    setCityFilter(undefined);
  };

  const handleCityChange = (value: string) => {
    setCityFilter(value === "ALL" ? undefined : value);
  };

  const clearFilters = () => {
    setBloodGroup(undefined);
    setStateFilter(undefined);
    setCityFilter(undefined);
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? new Set(requests.map((r) => r.id)) : new Set());
  };

  const toggleSelectOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const allSelected =
    requests.length > 0 && selectedIds.size === requests.length;

  const handleGoToAssign = () => {
    if (selectedIds.size === 0) return;
    navigate("/admin/donor-requests/assign-subagent", {
      state: { requestIds: Array.from(selectedIds) },
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Button
            variant="ghost"
            size="sm"
            className="mb-2 gap-1.5"
            onClick={() => navigate("/admin/donor-requests-assignment")}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Filter Un-assigned Requests
          </h1>
          <p className="text-sm text-muted-foreground">
            Filter by blood group, state, and city, then select the requests you
            want to hand off to sub-agent(s).
          </p>
        </div>
        <Badge variant="secondary">
          {requests.length} result{requests.length === 1 ? "" : "s"}
        </Badge>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Filters</CardTitle>
          {hasActiveFilter && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-xs"
              onClick={clearFilters}
            >
              <X className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          )}
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-2">
          <Select
            value={bloodGroup ?? "ALL"}
            onValueChange={handleBloodGroupChange}
          >
            <SelectTrigger className="h-9 w-[160px]">
              <SelectValue placeholder="Blood Group" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Blood Groups</SelectItem>
              {BLOOD_GROUPS.map((bg) => (
                <SelectItem key={bg} value={bg}>
                  {bg}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={stateFilter ?? "ALL"}
            onValueChange={handleStateChange}
          >
            <SelectTrigger className="h-9 w-[180px]">
              <SelectValue placeholder="State" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All States</SelectItem>
              {INDIA_STATES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={cityFilter ?? "ALL"}
            onValueChange={handleCityChange}
            disabled={!stateFilter}
          >
            <SelectTrigger className="h-9 w-[180px]">
              <SelectValue placeholder="City" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Cities</SelectItem>
              {cityOptions.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Matching Requests</CardTitle>
          <Button
            size="sm"
            className="bg-primary text-black hover:text-white h-8 gap-1.5 text-xs"
            disabled={selectedIds.size === 0}
            onClick={handleGoToAssign}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Assign to Sub Agent
            {selectedIds.size ? ` (${selectedIds.size})` : ""}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(v) => toggleSelectAll(!!v)}
                      aria-label="Select all"
                    />
                  </TableHead>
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
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : requests.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No un-assigned requests match these filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  requests.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.has(r.id)}
                          onCheckedChange={(v) => toggleSelectOne(r.id, !!v)}
                          aria-label={`Select ${r.displayCode}`}
                        />
                      </TableCell>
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
                          variant={
                            (STATUS_TONE[r.status] as any) ?? "secondary"
                          }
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
    </div>
  );
}
