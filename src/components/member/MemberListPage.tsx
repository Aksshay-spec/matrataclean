// src/components/member/MemberListPage.tsx
//
// The list screen for in-house accounts. The same screen serves two users:
//   - "admin": every Agent and Sub-Agent, with a role filter  (/inhouse-members)
//   - "agent": only the logged-in Agent's own Sub-Agents      (/agent/sub-agents)
// The pages themselves (InHouseMember.tsx and agent/SubAgents.tsx) just pick
// the variant.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TablePagination } from "@/components/TablePagination";
import { MemberTable } from "@/components/member/MemberTable";
import { useMemberList } from "@/hooks/useMemberList";
import { usePagination } from "@/hooks/usePagination";
import {
  MEMBER_ROLE_FILTER_OPTIONS,
  filterMembers,
  type MemberRoleFilter,
} from "@/lib/memberFilters";
import { inHouseMemberService } from "@/services/inHouseMemberService";
import { agentSubAgentService } from "@/services/agent/AgentSubAgentService";

const VARIANT_CONFIG = {
  admin: {
    api: inHouseMemberService,
    title: "In-House Members",
    subtitle: "Search, filter and manage Agent and Sub-Agent accounts.",
    listTitle: "Member List",
    entity: "Member",
    createPath: "/inhouse-members/create",
  },
  agent: {
    api: agentSubAgentService,
    title: "Sub-Agents",
    subtitle: "Manage the Sub-Agents you've added.",
    listTitle: "Sub-Agent List",
    entity: "Sub-Agent",
    createPath: "/agent/sub-agents/create",
  },
} as const;

export function MemberListPage({ variant }: { variant: "admin" | "agent" }) {
  const config = VARIANT_CONFIG[variant];
  const entityLower = config.entity.toLowerCase();

  const { members, loading, updatingId, changeStatus } = useMemberList(
    config.api,
    config.entity,
  );

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<MemberRoleFilter>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterMembers(members, search, roleFilter),
    [members, search, roleFilter],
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

  // A new search / filter starts again from page 1 with nothing expanded.
  const handleSearchChange = (value: string) => {
    setSearch(value);
    resetPage();
    setExpandedId(null);
  };

  const handleRoleFilterChange = (value: MemberRoleFilter) => {
    setRoleFilter(value);
    resetPage();
    setExpandedId(null);
  };

  const noSearchResults = search.trim().length > 0 && filtered.length === 0;
  const emptyMessage =
    members.length === 0
      ? `No ${entityLower}s added yet.`
      : `No ${entityLower}s found.`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {config.title}
          </h1>
          <p className="text-sm text-muted-foreground">{config.subtitle}</p>
        </div>
        <Button
          asChild
          className="bg-primary text-black hover:text-white"
        >
          <Link to={config.createPath}>
            <Plus className="mr-1 h-4 w-4" />
            Add {config.entity}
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
              placeholder="Search by name, email, mobile number…"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-9"
            />
          </div>

          {variant === "admin" && (
            <Select
              value={roleFilter}
              onValueChange={(value) =>
                handleRoleFilterChange(value as MemberRoleFilter)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                {MEMBER_ROLE_FILTER_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      {noSearchResults ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <UserRound className="h-6 w-6" />
            </div>

            <div>
              <p className="text-base font-semibold">
                No {entityLower}s found
              </p>
              <p className="text-sm text-muted-foreground">
                No {entityLower} matching{" "}
                <span className="font-mono">"{search}"</span> exists yet.
              </p>
            </div>

            <Button asChild>
              <Link to={config.createPath}>
                <Plus className="mr-1 h-4 w-4" />
                Add {config.entity}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">{config.listTitle}</CardTitle>
            <Badge variant="secondary">
              {filtered.length} result{filtered.length === 1 ? "" : "s"}
            </Badge>
          </CardHeader>

          <CardContent>
            <MemberTable
              members={pageItems}
              variant={variant}
              loading={loading}
              emptyMessage={emptyMessage}
              expandedId={expandedId}
              updatingId={updatingId}
              onToggleDetails={(memberId) =>
                setExpandedId((current) =>
                  current === memberId ? null : memberId,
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