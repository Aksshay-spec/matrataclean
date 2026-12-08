// src/pages/BankDonors.tsx
// Admin → choose which donors belong to a Bank. Donors with no bank belong
// to Matrata. What's assigned here is what the dashboard shows when that
// bank is selected in the top bar.
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, Search } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TablePagination } from "@/components/TablePagination";
import { DonorAssignmentTable } from "@/components/bank/DonorAssignmentTable";
import { useBankDonorAssignment } from "@/hooks/useBankDonorAssignment";
import { usePagination } from "@/hooks/usePagination";
import {
  DONOR_VIEW_OPTIONS,
  filterDonorAssignments,
  type DonorViewFilter,
} from "@/lib/bankFilters";

const PAGE_SIZE = 20;

export default function BankDonors() {
  const { id } = useParams<{ id: string }>();
  const { bank, banks, donors, loading, saving, assign } =
    useBankDonorAssignment(id);

  const [view, setView] = useState<DonorViewFilter>("MATRATA");
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const bankNameById = useMemo(
    () => new Map(banks.map((b) => [b.id, b.name])),
    [banks],
  );

  const filtered = useMemo(
    () => filterDonorAssignments(donors, view, search, id),
    [donors, view, search, id],
  );
  const { page, setPage, totalPages, pageItems, resetPage } = usePagination(
    filtered,
    PAGE_SIZE,
  );

  // A new view / search starts again from page 1 with nothing selected.
  const handleViewChange = (value: DonorViewFilter) => {
    setView(value);
    resetPage();
    setSelectedIds(new Set());
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    resetPage();
    setSelectedIds(new Set());
  };

  const assignedToThisBank = useMemo(
    () => donors.filter((donor) => donor.bankId === id).length,
    [donors, id],
  );

  const toggleOne = (donorId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(donorId);
      else next.delete(donorId);
      return next;
    });
  };

  const togglePage = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      pageItems.forEach((donor) =>
        checked ? next.add(donor.id) : next.delete(donor.id),
      );
      return next;
    });
  };

  // `targetBankId` null = move back to Matrata.
  const applyAssignment = async (targetBankId: string | null) => {
    const done = await assign(targetBankId, Array.from(selectedIds));
    if (done) setSelectedIds(new Set());
  };

  const nothingSelected = selectedIds.size === 0;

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
            {assignedToThisBank} assigned to this bank
          </Badge>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name, code, mobile, city…"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select
              value={view}
              onValueChange={(value) =>
                handleViewChange(value as DonorViewFilter)
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DONOR_VIEW_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="bg-primary text-black hover:text-white"
              disabled={nothingSelected || saving}
              onClick={() => id && applyAssignment(id)}
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Assign selected to {bank?.name ?? "bank"}
            </Button>
            <Button
              variant="outline"
              disabled={nothingSelected || saving}
              onClick={() => applyAssignment(null)}
            >
              Move selected to Matrata
            </Button>
            <span className="text-sm text-muted-foreground">
              {selectedIds.size} selected
            </span>
          </div>

          <DonorAssignmentTable
            donors={pageItems}
            loading={loading}
            selectedIds={selectedIds}
            bankNameById={bankNameById}
            onToggleOne={toggleOne}
            onTogglePage={togglePage}
          />

          <TablePagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            summary={`Page ${page} of ${totalPages} · ${filtered.length} donor${
              filtered.length === 1 ? "" : "s"
            }`}
          />
        </CardContent>
      </Card>
    </div>
  );
}