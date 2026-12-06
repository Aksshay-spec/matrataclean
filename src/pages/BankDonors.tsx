// src/pages/BankDonors.tsx
// Admin → choose which donors belong to a Bank. Donors with no bank belong
// to Matrata. What's assigned here is what the dashboard shows when that
// bank is selected in the top bar.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Search } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

import {
  bankService,
  type Bank,
  type DonorAssignment,
} from "@/services/bankService";

type ViewFilter = "THIS" | "MATRATA" | "OTHER" | "ALL";

const VIEW_OPTIONS: { value: ViewFilter; label: string }[] = [
  { value: "MATRATA", label: "Matrata donors (unassigned)" },
  { value: "THIS", label: "Assigned to this bank" },
  { value: "OTHER", label: "Assigned to other banks" },
  { value: "ALL", label: "All donors" },
];

const PAGE_SIZE = 20;

export default function BankDonors() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [bank, setBank] = useState<Bank | null>(null);
  const [allBanks, setAllBanks] = useState<Bank[]>([]);
  const [donors, setDonors] = useState<DonorAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [view, setView] = useState<ViewFilter>("MATRATA");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const [b, banks, list] = await Promise.all([
        bankService.getById(id),
        bankService.list(),
        bankService.listDonorAssignments(),
      ]);
      if (!b) {
        toast.error("Bank not found");
        navigate("/banks");
        return;
      }
      setBank(b);
      setAllBanks(banks);
      setDonors(list);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || err?.message || "Failed to load data",
      );
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [view, search]);

  const bankNameById = useMemo(() => {
    const map = new Map<string, string>();
    allBanks.forEach((b) => map.set(b.id, b.name));
    return map;
  }, [allBanks]);

  const filtered = useMemo(() => {
    let result = donors;

    if (view === "THIS") result = result.filter((d) => d.bankId === id);
    else if (view === "MATRATA") result = result.filter((d) => !d.bankId);
    else if (view === "OTHER")
      result = result.filter((d) => !!d.bankId && d.bankId !== id);

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (d) =>
          d.fullName.toLowerCase().includes(q) ||
          d.displayCode.toLowerCase().includes(q) ||
          d.mobileNumber?.toLowerCase().includes(q) ||
          d.city?.toLowerCase().includes(q),
      );
    }
    return result;
  }, [donors, view, search, id]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page],
  );

  const allPageSelected =
    paged.length > 0 && paged.every((d) => selected.has(d.id));

  const toggleOne = (donorId: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(donorId);
      else next.delete(donorId);
      return next;
    });
  };

  const togglePage = (checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      paged.forEach((d) => (checked ? next.add(d.id) : next.delete(d.id)));
      return next;
    });
  };

  const applyAssignment = async (targetBankId: string | null) => {
    if (selected.size === 0) return;
    setSaving(true);
    try {
      const ids = Array.from(selected);
      const { updated } = await bankService.assignDonors(targetBankId, ids);
      setDonors((prev) =>
        prev.map((d) =>
          selected.has(d.id) ? { ...d, bankId: targetBankId } : d,
        ),
      );
      setSelected(new Set());
      toast.success(
        targetBankId
          ? `${updated} donor(s) assigned to ${bank?.name}`
          : `${updated} donor(s) moved back to Matrata`,
      );
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to update donors",
      );
    } finally {
      setSaving(false);
    }
  };

  const thisBankCount = donors.filter((d) => d.bankId === id).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/banks">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Banks
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Donors — {bank?.name ?? "…"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Choose which donors belong to this bank. They appear on the
          dashboard when this bank is selected in the top bar.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Donor Assignment</CardTitle>
          <Badge variant="secondary">
            {thisBankCount} assigned to this bank
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, code, mobile, city…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={view} onValueChange={(v) => setView(v as ViewFilter)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VIEW_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="bg-primary text-black hover:text-white"
              disabled={selected.size === 0 || saving}
              onClick={() => id && applyAssignment(id)}
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Assign selected to {bank?.name ?? "bank"}
            </Button>
            <Button
              variant="outline"
              disabled={selected.size === 0 || saving}
              onClick={() => applyAssignment(null)}
            >
              Move selected to Matrata
            </Button>
            <span className="text-sm text-muted-foreground">
              {selected.size} selected
            </span>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allPageSelected}
                      onCheckedChange={(c) => togglePage(c === true)}
                      aria-label="Select all on this page"
                    />
                  </TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Mobile</TableHead>
                  <TableHead className="hidden md:table-cell">City</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Belongs To</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : paged.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No donors found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paged.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>
                        <Checkbox
                          checked={selected.has(d.id)}
                          onCheckedChange={(c) => toggleOne(d.id, c === true)}
                          aria-label={`Select ${d.fullName}`}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {d.displayCode}
                      </TableCell>
                      <TableCell className="font-medium">{d.fullName}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        {d.mobileNumber ?? "—"}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {d.city ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{d.status}</Badge>
                      </TableCell>
                      <TableCell>
                        {d.bankId
                          ? (bankNameById.get(d.bankId) ?? "Other bank")
                          : "Matrata"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-end gap-2 text-sm">
            <span className="text-muted-foreground">
              Page {page} of {totalPages} · {filtered.length} donor
              {filtered.length === 1 ? "" : "s"}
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
        </CardContent>
      </Card>
    </div>
  );
}