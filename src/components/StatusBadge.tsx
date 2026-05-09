import { cn } from "../utils/cn";
import type { LeadPriority, LeadStatus } from "../types/database";
import { priorityLabel, statusLabel } from "../lib/lead-utils";

export function StatusBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium",
        status === "new" && "bg-blue-100 text-blue-700",
        status === "contacted" && "bg-amber-100 text-amber-700",
        status === "qualified" && "bg-violet-100 text-violet-700",
        status === "won" && "bg-emerald-100 text-emerald-700",
        status === "lost" && "bg-rose-100 text-rose-700"
      )}
    >
      {statusLabel(status)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: LeadPriority }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium",
        priority === "low" && "bg-slate-100 text-slate-700",
        priority === "medium" && "bg-orange-100 text-orange-700",
        priority === "high" && "bg-rose-100 text-rose-700"
      )}
    >
      {priorityLabel(priority)}
    </span>
  );
}
