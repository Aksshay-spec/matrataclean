// src/pages/Banks.tsx
// Admin → list of Sub-Admins (Banks). Admin can add, edit, delete and
// activate/deactivate. Banks themselves have no login or dashboard.
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Landmark, Plus, Search } from "lucide-react";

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
import { BankTable } from "@/components/bank/BankTable";
import { DeleteBankDialog } from "@/components/bank/DeleteBankDialog";
import { useBankList } from "@/hooks/useBankList";
import { usePagination } from "@/hooks/usePagination";
import {
  BANK_STATUS_FILTER_OPTIONS,
  filterBanks,
  type BankStatusFilter,
} from "@/lib/bankFilters";
import type { Bank } from "@/types/bank";

export default function Banks() {
  const navigate = useNavigate();
  const { banks, loading, updatingId, changeStatus, removeBank } =
    useBankList();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<BankStatusFilter>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Bank | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(
    () => filterBanks(banks, search, statusFilter),
    [banks, search, statusFilter],
  );
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    pageItems,
    resetPage,
  } = usePagination(filtered, 10);

  // A new search / filter starts again from page 1 with nothing expanded.
  const handleSearchChange = (value: string) => {
    setSearch(value);
    resetPage();
    setExpandedId(null);
  };

  const handleStatusFilterChange = (value: BankStatusFilter) => {
    setStatusFilter(value);
    resetPage();
    setExpandedId(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const deleted = await removeBank(deleteTarget);
    setDeleting(false);
    if (deleted) setDeleteTarget(null);
  };

  const noSearchResults = search.trim().length > 0 && filtered.length === 0;
  const emptyMessage =
    banks.length === 0
      ? "No banks added yet."
      : "No banks match the selected filters.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Banks (Sub-Admins)
          </h1>
          <p className="text-sm text-muted-foreground">
            Add and manage banks. Banks do not have a login or dashboard.
          </p>
        </div>
        <Button
          className="bg-primary text-black hover:text-white"
          onClick={() => navigate("/banks/create")}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add Bank
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, code, email, mobile, city…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(value) =>
              handleStatusFilterChange(value as BankStatusFilter)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              {BANK_STATUS_FILTER_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {noSearchResults ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Landmark className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-semibold">No banks found</p>
              <p className="text-sm text-muted-foreground">
                No bank matching{" "}
                <span className="font-mono">"{search}"</span> exists yet.
              </p>
            </div>
            <Button onClick={() => navigate("/banks/create")}>
              <Plus className="mr-1 h-4 w-4" />
              Add Bank
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Bank List</CardTitle>
            <Badge variant="secondary">
              {filtered.length} result{filtered.length === 1 ? "" : "s"}
            </Badge>
          </CardHeader>

          <CardContent>
            <BankTable
              banks={pageItems}
              loading={loading}
              emptyMessage={emptyMessage}
              expandedId={expandedId}
              updatingId={updatingId}
              onToggleDetails={(bankId) =>
                setExpandedId((current) => (current === bankId ? null : bankId))
              }
              onStatusChange={(bank, isActive) =>
                changeStatus(bank.id, isActive)
              }
              onDelete={setDeleteTarget}
            />

            <TablePagination
              className="mt-4"
              page={page}
              totalPages={totalPages}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={setPageSize}
            />
          </CardContent>
        </Card>
      )}

      <DeleteBankDialog
        bank={deleteTarget}
        deleting={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}