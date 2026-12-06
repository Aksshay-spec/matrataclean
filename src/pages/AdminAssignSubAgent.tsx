// src/pages/AdminAssignSubAgent.tsx
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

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
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { donorRequestService, type SubAgent } from "@/services/adminDonorRequestService";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

export default function AdminAssignSubAgent() {
  const navigate = useNavigate();
  const location = useLocation();
  const requestIds: string[] = (location.state as any)?.requestIds ?? [];

  const [stateFilter, setStateFilter] = useState<string | undefined>(undefined);
  const [cityFilter, setCityFilter] = useState<string | undefined>(undefined);

  const [subAgents, setSubAgents] = useState<SubAgent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSubAgentIds, setSelectedSubAgentIds] = useState<Set<string>>(new Set());
  const [assigning, setAssigning] = useState(false);

  const cityOptions = useMemo(() => getCitiesForState(stateFilter), [stateFilter]);

  const loadSubAgents = async () => {
    setLoading(true);
    try {
      const data = await donorRequestService.listSubAgentsFiltered(stateFilter, cityFilter);
      setSubAgents(data);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load sub-agents");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubAgents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateFilter, cityFilter]);

  const handleStateChange = (value: string) => {
    setStateFilter(value === "ALL" ? undefined : value);
    setCityFilter(undefined);
  };

  const handleCityChange = (value: string) => {
    setCityFilter(value === "ALL" ? undefined : value);
  };

  const toggleSelectSubAgent = (id: string, checked: boolean) => {
    setSelectedSubAgentIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const allSelected =
    subAgents.length > 0 && selectedSubAgentIds.size === subAgents.length;

  const toggleSelectAll = (checked: boolean) => {
    setSelectedSubAgentIds(checked ? new Set(subAgents.map((s) => s.id)) : new Set());
  };

  // CHANGED — no splitting/round-robin. Every selected request is
  // assigned to every selected sub-agent in one call: e.g. 10 requests
  // × 4 sub-agents means each of the 4 sub-agents receives all 10
  // requests.
  const handleAssign = async () => {
    if (selectedSubAgentIds.size === 0 || requestIds.length === 0) return;
    setAssigning(true);
    try {
      const subAgentIds = Array.from(selectedSubAgentIds);
      await donorRequestService.bulkAssignSubAgent(requestIds, subAgentIds);

      toast.success(
        `${requestIds.length} request${requestIds.length === 1 ? "" : "s"} assigned to ${subAgentIds.length} sub-agent${subAgentIds.length === 1 ? "" : "s"} (each sub-agent gets all ${requestIds.length}).`,
      );
      navigate("/admin/donor-requests-assignment");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Failed to assign sub-agent(s)";
      toast.error(msg);
    } finally {
      setAssigning(false);
    }
  };

  if (requestIds.length === 0) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No requests were selected. Go back and pick requests to assign first.
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Assign Sub-Agent</h1>
          <p className="text-sm text-muted-foreground">
            Choose one or more sub-agents for the {requestIds.length} request
            {requestIds.length === 1 ? "" : "s"} you selected. Every request will
            be assigned to every sub-agent you pick here.
          </p>
        </div>
        <Badge variant="secondary">
          {requestIds.length} request{requestIds.length === 1 ? "" : "s"} selected
        </Badge>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Available Sub-Agents</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={stateFilter ?? "ALL"} onValueChange={handleStateChange}>
              <SelectTrigger className="h-8 w-[160px]">
                <SelectValue placeholder="All States" />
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
              <SelectTrigger className="h-8 w-[160px]">
                <SelectValue placeholder="All Cities" />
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
          </div>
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
                      aria-label="Select all sub-agents"
                    />
                  </TableHead>
                  <TableHead>Sub-Agent</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>State</TableHead>
                  <TableHead>City</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : subAgents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                      No sub-agents found for this filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  subAgents.map((sa) => {
                    const selected = selectedSubAgentIds.has(sa.id);
                    return (
                      <TableRow
                        key={sa.id}
                        className={`cursor-pointer ${selected ? "bg-muted/60" : ""}`}
                        onClick={() => toggleSelectSubAgent(sa.id, !selected)}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selected}
                            onCheckedChange={(v) => toggleSelectSubAgent(sa.id, !!v)}
                            aria-label={`Select ${sa.name}`}
                          />
                        </TableCell>
                        <TableCell className="text-sm">
                          {sa.name}
                          <div className="font-mono text-xs text-muted-foreground">
                            {sa.displayCode}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">{sa.phoneNumber ?? "—"}</TableCell>
                        <TableCell className="text-xs">{sa.state ?? "—"}</TableCell>
                        <TableCell className="text-xs">{sa.city ?? "—"}</TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button
          disabled={selectedSubAgentIds.size === 0 || assigning}
          onClick={handleAssign}
          className="bg-primary text-black hover:text-white gap-1.5"
        >
          {assigning
            ? "Assigning..."
            : `Assign to ${selectedSubAgentIds.size || ""} Sub-Agent${selectedSubAgentIds.size === 1 ? "" : "s"}`}
        </Button>
      </div>
    </div>
  );
}