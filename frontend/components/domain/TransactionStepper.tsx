import { AlertTriangle, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatTransactionStatus } from "@/lib/format";
import type { TransactionStatus } from "@/types/api";

interface StageDefinition {
  key: string;
  title: string;
  subtitle: string;
}

const STAGES: StageDefinition[] = [
  {
    key: "REQUESTED",
    title: "Requested",
    subtitle: "Request sent to item owner",
  },
  {
    key: "ACCEPTED",
    title: "Accepted",
    subtitle: "Transaction room unlocked",
  },
  {
    key: "IN_MEETING",
    title: "In meeting",
    subtitle: "Meeting location & time locked",
  },
  {
    key: "COMPLETED",
    title: "Completed",
    subtitle: "Handoff confirmed by participants",
  },
];

function getActiveStageIndex(status: TransactionStatus): number {
  switch (status) {
    case "REQUESTED":
      return 0;
    case "ACCEPTED":
      return 1;
    case "IN_MEETING":
    case "COMPLETION_PENDING":
      return 2;
    case "COMPLETED":
      return 4; // all 4 stages completed
    case "REJECTED":
    case "CANCELLED":
    case "DISPUTED":
      return -1;
  }
}

export function TransactionStepper({
  status,
  className,
}: {
  status: TransactionStatus;
  className?: string;
}) {
  const stageIndex = getActiveStageIndex(status);
  const isTerminalIssue =
    status === "REJECTED" || status === "CANCELLED" || status === "DISPUTED";

  return (
    <div className={cn("space-y-3", className)}>
      {isTerminalIssue && (
        <div className="flex items-center gap-2 rounded-xl border border-status-danger-line bg-status-danger-bg px-3 py-2 text-xs font-semibold text-danger">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Transaction {formatTransactionStatus(status).toLowerCase()}</span>
        </div>
      )}

      <ol className="list-none space-y-0 p-0">
        {STAGES.map((stage, index) => {
          const isDone =
            stageIndex === 4 || (stageIndex >= 0 && index < stageIndex);
          const isCurrent = stageIndex >= 0 && index === stageIndex;
          const isLast = index === STAGES.length - 1;

          return (
            <li
              key={stage.key}
              className="relative pb-4 pl-6 text-[11px] text-muted last:pb-0"
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute bottom-0 left-[5px] top-4 w-0.5",
                    isDone ? "bg-primary" : "bg-line",
                  )}
                />
              )}

              <span
                aria-hidden="true"
                className={cn(
                  "absolute left-0 top-1 grid h-3 w-3 place-items-center rounded-full border",
                  isDone && "border-primary bg-primary text-white",
                  isCurrent &&
                    "border-primary bg-accent-yellow ring-2 ring-surface",
                  !isDone && !isCurrent && "border-line bg-line",
                )}
              >
                {isDone && <Check className="h-2 w-2" />}
              </span>

              <strong
                className={cn(
                  "block text-xs",
                  isDone || isCurrent ? "text-ink" : "text-muted",
                )}
              >
                {stage.key === "IN_MEETING" && status === "COMPLETION_PENDING"
                  ? "Confirming handoff"
                  : stage.title}
              </strong>
              <span>{stage.subtitle}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
