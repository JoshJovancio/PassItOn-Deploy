import { cn } from "@/lib/cn";
import {
  formatCondition,
  formatListingStatus,
  formatReportStatus,
  formatTransactionStatus,
  formatTransactionType,
  formatUserStatus,
} from "@/lib/format";
import type {
  ItemCondition,
  ListingStatus,
  ReportStatus,
  TransactionStatus,
  TransactionType,
  UserStatus,
} from "@/types/api";

export function TypeTag({
  type,
  className,
}: {
  type: TransactionType;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-line px-2 py-1 text-[10px] font-bold leading-none text-ink",
        type === "SALE" && "bg-surface",
        type === "RENT" && "bg-tag-rent-bg",
        type === "EXCHANGE" && "bg-tag-exchange-bg",
        type === "FREE" && "bg-tag-free-bg text-primary",
        className,
      )}
    >
      {formatTransactionType(type)}
    </span>
  );
}

export function ConditionBadge({
  condition,
  className,
}: {
  condition: ItemCondition;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-line bg-paper px-2.5 py-1 text-[10px] font-bold leading-none text-muted",
        className,
      )}
    >
      {formatCondition(condition)}
    </span>
  );
}

type StatusValue =
  | ListingStatus
  | TransactionStatus
  | ReportStatus
  | UserStatus;

type StatusTone = "neutral" | "pending" | "completed" | "danger";

function resolveStatusMeta(status: StatusValue): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case "REQUESTED":
    case "COMPLETION_PENDING":
    case "RESERVED":
    case "PENDING":
    case "UNDER_REVIEW":
    case "FLAGGED":
      return {
        label:
          status === "RESERVED"
            ? formatListingStatus(status)
            : status === "PENDING" || status === "UNDER_REVIEW"
              ? formatReportStatus(status)
              : status === "FLAGGED"
                ? formatUserStatus(status)
                : formatTransactionStatus(status),
        tone: "pending",
      };
    case "ACCEPTED":
    case "IN_MEETING":
    case "COMPLETED":
    case "ACTIVE":
    case "RESOLVED":
      return {
        label:
          status === "ACTIVE"
            ? "Active"
            : status === "RESOLVED"
              ? formatReportStatus(status)
              : formatTransactionStatus(status),
        tone: "completed",
      };
    case "REJECTED":
    case "CANCELLED":
    case "DISPUTED":
    case "REMOVED_BY_MOD":
    case "SUSPENDED":
      return {
        label:
          status === "REMOVED_BY_MOD"
            ? formatListingStatus(status)
            : status === "SUSPENDED"
              ? formatUserStatus(status)
              : formatTransactionStatus(status),
        tone: "danger",
      };
    case "UNAVAILABLE":
    case "ARCHIVED":
      return { label: formatListingStatus(status), tone: "neutral" };
    case "DISMISSED":
      return { label: formatReportStatus(status), tone: "neutral" };
  }
}

export function StatusPill({
  status,
  className,
}: {
  status: StatusValue;
  className?: string;
}) {
  const { label, tone } = resolveStatusMeta(status);

  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold leading-none",
        tone === "neutral" && "border-line bg-surface text-ink",
        tone === "pending" &&
          "border-status-pending-line bg-status-pending-bg text-status-pending-ink",
        tone === "completed" &&
          "border-status-completed-line bg-status-completed-bg text-primary",
        tone === "danger" &&
          "border-status-danger-line bg-status-danger-bg text-status-danger-ink",
        className,
      )}
    >
      {label}
    </span>
  );
}
