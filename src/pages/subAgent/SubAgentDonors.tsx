// frontend/src/pages/subAgent/SubAgentDonors.tsx
import { useEffect, useMemo, useState } from "react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

import {
  subAgentDonorService,
  type SubAgentDonor,
} from "@/services/subAgent/subAgentDonorService";

const TOTAL_COLS = 6;

export default function SubAgentDonors() {
  const [donors, setDonors] = useState<SubAgentDonor[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await subAgentDonorService.list();
        setDonors(data);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const total = donors.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const paged = useMemo(
    () => donors.slice((page - 1) * pageSize, page * pageSize),
    [donors, page, pageSize],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          My Donors
        </h1>
        <p className="text-sm text-muted-foreground">
          Donors you've added against your assigned requests.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Donor List</CardTitle>
          <Badge variant="secondary">
            {total} result{total === 1 ? "" : "s"}
          </Badge>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aadhaar</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Blood Group</TableHead>
                  <TableHead>Request Code</TableHead>
                  <TableHead>Added On</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={TOTAL_COLS}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : paged.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={TOTAL_COLS}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No donors added yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  paged.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell className="font-mono text-xs">
                        {d.aadhaarNumber}
                      </TableCell>
                      <TableCell className="font-medium">
                        {d.fullName}
                      </TableCell>
                      <TableCell className="text-xs">
                        {d.mobileNumber ?? "—"}
                      </TableCell>
                      <TableCell>
                        {d.bloodGroup ? (
                          <Badge
                            variant="outline"
                            className="border-primary/40 text-primary"
                          >
                            {d.bloodGroup}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {d.request?.displayCode ?? "—"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(d.createdAt).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              Rows per page
              <Select
                value={String(pageSize)}
                onValueChange={(v) => {
                  setPageSize(Number(v));
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-8 w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[5, 10, 20, 50].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">
                Page {page} of {totalPages}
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
          </div>
        </CardContent>
      </Card>
    </div>
  );
}