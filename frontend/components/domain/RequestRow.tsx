import Link from "next/link";
import { MessageSquare, Package } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusPill } from "@/components/ui/Badge";
import { formatRelativeTime, resolveImageUrl } from "@/lib/format";
import type { Transaction } from "@/types/api";

export interface RequestRowProps {
  transaction: Transaction;
  perspective: "incoming" | "outgoing" | "history";
  onAccept?: (transaction: Transaction) => void;
  onReject?: (transaction: Transaction) => void;
  isBusy?: boolean;
}

const ROOM_ELIGIBLE_STATUSES = new Set([
  "ACCEPTED",
  "IN_MEETING",
  "COMPLETION_PENDING",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED",
]);

export function RequestRow({
  transaction,
  perspective,
  onAccept,
  onReject,
  isBusy = false,
}: RequestRowProps) {
  const listing = transaction.listing;
  const coverUrl = resolveImageUrl(listing?.images?.[0]?.imageUrl);
  const counterparty =
    perspective === "incoming" ? transaction.requester : transaction.owner;
  const canOpenRoom = ROOM_ELIGIBLE_STATUSES.has(transaction.status);

  return (
    <div className="grid grid-cols-1 items-center gap-3.5 border-t border-line py-3.5 first:border-t-0 sm:grid-cols-[55px_minmax(0,1fr)_auto]">
      {/* Thumbnail */}
      <div className="h-[55px] w-[55px] overflow-hidden rounded-xl bg-surface">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={listing?.title ?? "Listing"}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full w-full place-items-center text-primary/60">
            <Package className="h-5 w-5" />
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={listing ? `/listings/${listing.id}` : "#"}
            className="truncate text-[13px] font-bold text-ink hover:text-primary"
          >
            {listing?.title ?? "Listing item"}
          </Link>
          <StatusPill status={transaction.status} />
        </div>

        <small className="mt-1 block text-[11px] text-muted">
          {perspective === "incoming" ? "Requested by " : "With "}
          <span className="font-semibold text-ink">
            {counterparty?.fullName ?? "Neighbour"}
          </span>
          {" · "}
          {formatRelativeTime(transaction.createdAt)}
          {transaction.proposedRentalDays
            ? ` · ${transaction.proposedRentalDays} day rental`
            : ""}
          {transaction.offeredListing?.title
            ? ` · Offering "${transaction.offeredListing.title}"`
            : ""}
        </small>

        {transaction.cashAgreementNote && (
          <p className="mt-1 line-clamp-1 text-[11px] text-muted">
            Note: {transaction.cashAgreementNote}
          </p>
        )}
        {transaction.rejectionReason && (
          <p className="mt-1 text-[11px] text-danger">
            Reason: {transaction.rejectionReason}
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        {perspective === "incoming" && transaction.status === "REQUESTED" && (
          <>
            {onAccept && (
              <Button
                variant="primary"
                size="sm"
                disabled={isBusy}
                onClick={() => onAccept(transaction)}
              >
                Accept
              </Button>
            )}
            {onReject && (
              <Button
                variant="danger"
                size="sm"
                disabled={isBusy}
                onClick={() => onReject(transaction)}
              >
                Decline
              </Button>
            )}
          </>
        )}

        {canOpenRoom && (
          <Link href={`/transactions/${transaction.id}`}>
            <Button variant="secondary" size="sm">
              <MessageSquare className="h-3.5 w-3.5" />
              Transaction room
            </Button>
          </Link>
        )}
      </div>
    </div>
  );
}
