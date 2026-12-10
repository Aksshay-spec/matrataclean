// src/pages/Centers.tsx
// Admin → list of centers. Search, change status, edit, and view details.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Plus, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { TablePagination } from "@/components/TablePagination";
import { CenterTable } from "@/components/center/CenterTable";
import { useCenterList } from "@/hooks/useCenterList";
import { usePagination } from "@/hooks/usePagination";
import { filterCenters } from "@/lib/centerFilters";

export default function Centers() {
  const { centers, loading, updatingId, changeStatus } = useCenterList();

  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterCenters(centers, search),
    [centers, search],
  );
  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalPages,
    pageItems,
    resetPage,
  } = usePagination(filtered, 50);

  // A new search starts again from page 1 with nothing expanded.
  const handleSearchChange = (value: string) => {
    setSearch(value);
    resetPage();
    setExpandedId(null);
  };

  const noSearchResults = search.trim().length > 0 && filtered.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Centers
          </h1>
          <p className="text-sm text-muted-foreground">
            Search, filter and manage center records.
          </p>
        </div>
        <Button asChild className="bg-primary text-black hover:text-white">
          <Link to="/centers/create">
            <Plus className="mr-1 h-4 w-4" />
            Add Center
          </Link>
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
              placeholder="Search by name, city, state, contact person…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {noSearchResults ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Building2 className="h-6 w-6" />
            </div>

            <div>
              <p className="text-base font-semibold">No centers found</p>
              <p className="text-sm text-muted-foreground">
                No center matching{" "}
                <span className="font-mono">"{search}"</span> exists yet.
              </p>
            </div>

            <Button asChild>
              <Link to="/centers/create">
                <Plus className="mr-1 h-4 w-4" />
                Add Center
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Center List</CardTitle>
            <Badge variant="secondary">
              {filtered.length} result{filtered.length === 1 ? "" : "s"}
            </Badge>
          </CardHeader>

          <CardContent>
            <CenterTable
              centers={pageItems}
              loading={loading}
              expandedId={expandedId}
              updatingId={updatingId}
              onToggleDetails={(centerId) =>
                setExpandedId((current) =>
                  current === centerId ? null : centerId,
                )
              }
              onStatusChange={changeStatus}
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
    </div>
  );
}