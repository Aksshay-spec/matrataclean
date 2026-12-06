//frontend/src/components/donor-requests/RequestFlowTimeline.tsx
import { CheckCircle2 } from "lucide-react";
import {
  requestStatusLabel,
  type RequestHistoryEntry,
} from "@/lib/donorRequestStatus";

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function RequestFlowTimeline({
  history,
}: {
  history: RequestHistoryEntry[];
}) {
  if (!history.length) {
    return (
      <p className="py-4 text-center text-xs text-muted-foreground">
        No activity recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative space-y-5 border-l border-border py-2 pl-5">
      {history.map((h) => (
        <li key={h.id} className="relative">
          <span className="absolute -left-[27px] flex h-4 w-4 items-center justify-center rounded-full bg-primary/10 ring-4 ring-background">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">
              {h.oldStatus ? (
                <>
                  {requestStatusLabel(h.oldStatus)} →{" "}
                  {requestStatusLabel(h.newStatus)}
                </>
              ) : (
                requestStatusLabel(h.newStatus)
              )}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatDateTime(h.createdAt)}
            </span>
          </div>
          {h.changedBy?.name && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              by {h.changedBy.name}
            </p>
          )}
          {h.remarks && (
            <p className="mt-1 rounded-md bg-muted px-2.5 py-1.5 text-xs">
              {h.remarks}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}