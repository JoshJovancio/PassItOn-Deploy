import { getApiBaseUrl } from "@/lib/api/client";
import type {
  ItemCondition,
  Listing,
  ListingStatus,
  ReportCategory,
  ReportStatus,
  TransactionStatus,
  TransactionType,
  UserStatus,
} from "@/types/api";

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatIdr(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return idrFormatter.format(0);
  return idrFormatter.format(num);
}

export function formatListingPrice(
  listing: Pick<
    Listing,
    "transactionType" | "price" | "pricePerDay"
  >,
): { primary: string; suffix?: string } {
  switch (listing.transactionType) {
    case "FREE":
      return { primary: "Free" };
    case "EXCHANGE":
      return { primary: "Exchange" };
    case "RENT":
      return {
        primary: formatIdr(listing.pricePerDay),
        suffix: "/ day",
      };
    case "SALE":
    default:
      return { primary: formatIdr(listing.price) };
  }
}

export function formatCondition(condition: ItemCondition): string {
  switch (condition) {
    case "NEW":
      return "New";
    case "LIKE_NEW":
      return "Like new";
    case "USED_FAIR":
      return "Used (fair)";
  }
}

export function formatTransactionType(type: TransactionType): string {
  switch (type) {
    case "SALE":
      return "Sale";
    case "RENT":
      return "Rent";
    case "EXCHANGE":
      return "Exchange";
    case "FREE":
      return "Free";
  }
}

export function formatListingStatus(status: ListingStatus): string {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "RESERVED":
      return "Reserved";
    case "UNAVAILABLE":
      return "Unavailable";
    case "ARCHIVED":
      return "Archived";
    case "REMOVED_BY_MOD":
      return "Removed";
  }
}

export function formatTransactionStatus(status: TransactionStatus): string {
  switch (status) {
    case "REQUESTED":
      return "Requested";
    case "ACCEPTED":
      return "Accepted";
    case "REJECTED":
      return "Rejected";
    case "IN_MEETING":
      return "In meeting";
    case "COMPLETION_PENDING":
      return "Confirming handoff";
    case "COMPLETED":
      return "Completed";
    case "CANCELLED":
      return "Cancelled";
    case "DISPUTED":
      return "Disputed";
  }
}

export function formatReportCategory(category: ReportCategory): string {
  switch (category) {
    case "PROHIBITED_ITEM":
      return "Prohibited item";
    case "SUSPECTED_FRAUD":
      return "Suspected fraud";
    case "HARASSMENT":
      return "Harassment";
    case "NO_SHOW":
      return "No-show at meeting";
  }
}

export function formatReportStatus(status: ReportStatus): string {
  switch (status) {
    case "PENDING":
      return "Pending";
    case "UNDER_REVIEW":
      return "Under review";
    case "RESOLVED":
      return "Resolved";
    case "DISMISSED":
      return "Dismissed";
  }
}

export function formatUserStatus(status: UserStatus): string {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "FLAGGED":
      return "Flagged";
    case "SUSPENDED":
      return "Suspended";
  }
}

export function formatDistance(distanceKm?: number | null): string | null {
  if (distanceKm === undefined || distanceKm === null || Number.isNaN(distanceKm)) {
    return null;
  }
  if (distanceKm < 0.1) return "< 0.1 km away";
  return `${distanceKm.toFixed(1)} km away`;
}

export function formatRelativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime();
  if (Number.isNaN(timestamp)) return "";
  const diffSeconds = Math.floor((Date.now() - timestamp) / 1000);
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(isoDate).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function resolveImageUrl(url?: string | null): string {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
    return url;
  }
  const normalized = url.startsWith("/") ? url : `/${url}`;
  return `${getApiBaseUrl()}${normalized}`;
}

export function getInitials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
