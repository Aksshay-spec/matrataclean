// frontend/src/pages/subAgent/SubAgentCommission.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  BadgeIndianRupee,
  CalendarRange,
  IndianRupee,
  RotateCcw,
  UserCheck,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import {
  formatAge,
  type Donor,
} from "@/services/subAgent/subAgentAddDonorService";
import {
  subAgentCommissionService,
  type CommissionSummary,
} from "@/services/subAgent/subAgentCommissionService";

function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function StatCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  accent?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 py-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className={`mt-1 text-2xl font-bold tracking-tight ${accent ?? ""}`}>
            {value}
          </p>
        </div>
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}

export default function SubAgentCommission() {
  const [summary, setSummary] = useState<CommissionSummary>({
    commissionPerDonor: 0,
    totalDonors: 0,
    approvedDonors: 0,
    totalCommission: 0,
  });
  const [approvedDonors, setApprovedDonors] = useState<Donor[]>([]);
  const [loading, setLoading] = useState(false);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = async (from?: string, to?: string) => {
    setLoading(true);
    try {
      const { summary, approvedDonors } =
        await subAgentCommissionService.getCommissionOverview(from, to);
      setSummary(summary);
      setApprovedDonors(approvedDonors);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApply = () => load(fromDate || undefined, toDate || undefined);

  const handleClear = () => {
    setFromDate("");
    setToDate("");
    load();
  };

  const hasRange = useMemo(() => Boolean(fromDate || toDate), [fromDate, toDate]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          My Commission
        </h1>
        <p className="text-sm text-muted-foreground">
          Commission earned on donors you added whose status is Approved.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filter by Date Range</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">
              From
            </label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-[160px]"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">
              To
            </label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-[160px]"
            />
          </div>
          <Button
            className="bg-primary text-black hover:text-white"
            onClick={handleApply}
          >
            <CalendarRange className="mr-1 h-4 w-4" />
            Apply
          </Button>
          {hasRange && (
            <Button variant="outline" onClick={handleClear}>
              <RotateCcw className="mr-1 h-4 w-4" />
              Clear
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Commission Rate / Donor"
          value={formatCurrency(summary.commissionPerDonor)}
          icon={<IndianRupee className="h-5 w-5" />}
        />
        <StatCard
          label="Approved Donors"
          value={summary.approvedDonors}
          icon={<UserCheck className="h-5 w-5" />}
        />
        <StatCard
          label="Total Commission Earned"
          value={formatCurrency(summary.totalCommission)}
          icon={<BadgeIndianRupee className="h-5 w-5" />}
          accent="text-primary"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Approved Donors</CardTitle>
          <Badge variant="secondary">
            {approvedDonors.length} donor{approvedDonors.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aadhaar</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Age</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Recruitment Date
                  </TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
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
                ) : approvedDonors.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No approved donors in this range yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  approvedDonors.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-mono text-xs">
                        {d.aadhaarNumber}
                      </TableCell>
                      <TableCell className="font-medium">
                        {d.fullName}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs">
                        {formatAge(d.dob)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {d.recruitmentDate ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className="border-primary/40 text-primary"
                        >
                          {d.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-primary">
                        {formatCurrency(summary.commissionPerDonor)}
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