// frontend/src/pages/subAgent/SubAgentDashboard.tsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BadgeIndianRupee,
  CalendarRange,
  RotateCcw,
  UserCheck,
  Users,
  Wallet,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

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
  action,
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  accent?: string;
  action?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex items-center justify-between gap-4 py-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p
            className={`mt-1 text-3xl font-bold tracking-tight ${accent ?? ""}`}
          >
            {value}
          </p>
          {action && <div className="mt-3">{action}</div>}
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}

export default function SubAgentDashboard() {
  const navigate = useNavigate();

  const [summary, setSummary] = useState<CommissionSummary>({
    commissionPerDonor: 0,
    totalDonors: 0,
    approvedDonors: 0,
    totalCommission: 0,
  });
  const [loading, setLoading] = useState(false);

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const load = async (from?: string, to?: string) => {
    setLoading(true);
    try {
      const { summary } = await subAgentCommissionService.getCommissionOverview(
        from,
        to,
      );
      setSummary(summary);
    } catch (error) {
      // getCommissionOverview already swallows its own errors and resolves
      // with an empty summary, but this catch is a last-resort safety net.
      console.error("Failed to load dashboard summary:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleApply = () => load(fromDate || undefined, toDate || undefined);

  const handleClear = () => {
    setFromDate("");
    setToDate("");
    load();
  };

  const handleWithdraw = () => navigate("/sub-agent/commission/withdraw");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Sub-Agent Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Overview of donors you've added and commission earned.
          </p>
        </div>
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
          {(fromDate || toDate) && (
            <Button variant="outline" onClick={handleClear}>
              <RotateCcw className="mr-1 h-4 w-4" />
              Clear
            </Button>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total Donors Added"
          value={loading ? "—" : summary.totalDonors}
          icon={<Users className="h-6 w-6" />}
        />
        <StatCard
          label="Approved Donors"
          value={loading ? "—" : summary.approvedDonors}
          icon={<UserCheck className="h-6 w-6" />}
        />
        <StatCard
          label="Commission Earned"
          value={loading ? "—" : formatCurrency(summary.totalCommission)}
          icon={<BadgeIndianRupee className="h-6 w-6" />}
          accent="text-primary"
          action={
            <Button
              size="sm"
              className="bg-primary text-black hover:text-white"
              onClick={handleWithdraw}
              disabled={loading || summary.totalCommission <= 0}
            >
              <Wallet className="mr-1 h-4 w-4" />
              Withdraw
            </Button>
          }
        />
      </div>
    </div>
  );
}