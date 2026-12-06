import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users, ShieldCheck, Clock, UserCheck, ArrowUpRight, Activity } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { bankService } from "@/services/bankService";
import { useSelectedBank } from "@/contexts/SelectedBankContext";
import { toast } from "sonner";

function StatCard({
  title,
  value,
  delta,
  icon: Icon,
  tone,
}: {
  title: string;
  value: number | string;
  delta: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "primary" | "warning" | "success" | "info";
}) {
  const toneClass = {
    primary: "bg-primary/15 text-primary",
    warning: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
    success: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    info: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  }[tone];
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
            <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
              <ArrowUpRight className="h-3 w-3" /> {delta}
            </p>
          </div>
          <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${toneClass}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, assigned: 0 });

  // The bank applied in the top bar ("MATRATA" by default). The whole
  // dashboard is scoped to that bank's data; changing it refetches.
  const { selectedBankId, selectedBankName } = useSelectedBank();

  useEffect(() => {
    let cancelled = false;
    setStats({ total: 0, pending: 0, approved: 0, assigned: 0 });

    bankService
      .dashboardStats(selectedBankId)
      .then((s) => {
        if (!cancelled) setStats(s);
      })
      .catch((err: any) => {
        if (cancelled) return;
        toast.error(
          err?.response?.data?.message ||
            err?.message ||
            "Failed to load dashboard data",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [selectedBankId]);

  const activities = [
    { who: "Priya Patel", what: "verification approved", when: "2m ago", tone: "success" },
    { who: "Rohan Mehta", what: "added as new donor", when: "12m ago", tone: "primary" },
    { who: "Sneha Iyer", what: "assigned to City IVF Center", when: "1h ago", tone: "info" },
    { who: "Vikram Singh", what: "documents pending review", when: "3h ago", tone: "warning" },
    { who: "Ananya Verma", what: "profile updated", when: "Yesterday", tone: "primary" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Overview of donor pipeline, verifications and assignments for{" "}
            <span className="font-semibold text-foreground">
              {selectedBankName}
            </span>
            .
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Donors"
          value={stats.total}
          delta="+12% this month"
          icon={Users}
          tone="primary"
        />
        <StatCard
          title="Pending Verification"
          value={stats.pending}
          delta="+4 today"
          icon={Clock}
          tone="warning"
        />
        <StatCard
          title="Approved Donors"
          value={stats.approved}
          delta="+8 this week"
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          title="Assigned Donors"
          value={stats.assigned}
          delta="+3 this week"
          icon={UserCheck}
          tone="info"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Donor Status Overview</CardTitle>
            <Badge variant="secondary">Last 30 days</Badge>
          </CardHeader>
          <CardContent>
            <div className="flex h-64 items-end gap-3">
              {[40, 65, 50, 78, 60, 90, 72, 85, 55, 70, 95, 80].map((h, i) => (
                <div key={i} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-primary/40 to-primary transition-all hover:opacity-90"
                    style={{ height: `${h}%` }}
                  />
                  <span className="text-[10px] text-muted-foreground">W{i + 1}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Chart placeholder — connect to analytics service.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button asChild variant="outline" className="w-full justify-start">
              <Link to="/donors">
                <Users className="mr-2 h-4 w-4" /> View all donors
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start">
              <ShieldCheck className="mr-2 h-4 w-4" /> Pending verifications
            </Button>
            <Button variant="outline" className="w-full justify-start">
              <Activity className="mr-2 h-4 w-4" /> Generate report
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent Activities</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {activities.map((a, i) => (
              <li key={i} className="flex items-center gap-3 py-3">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    a.tone === "success"
                      ? "bg-emerald-500"
                      : a.tone === "warning"
                        ? "bg-amber-500"
                        : a.tone === "info"
                          ? "bg-sky-500"
                          : "bg-primary"
                  }`}
                />
                <div className="flex-1 text-sm">
                  <span className="font-medium">{a.who}</span>{" "}
                  <span className="text-muted-foreground">{a.what}</span>
                </div>
                <span className="text-xs text-muted-foreground">{a.when}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}