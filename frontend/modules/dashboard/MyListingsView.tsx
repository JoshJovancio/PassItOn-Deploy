"use client";

import { useState } from "react";
import Link from "next/link";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Button,
  EmptyState,
  Modal,
  Panel,
  Skeleton,
  StatusPill,
  TypeTag,
  useToast,
} from "@/components/ui";
import { invalidateCache, useAsyncData } from "@/hooks/useAsyncData";
import { listingsApi } from "@/lib/api/listings";
import {
  formatCondition,
  formatListingPrice,
  resolveImageUrl,
} from "@/lib/format";
import type { Listing } from "@/types/api";

export function MyListingsView() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const { data, isLoading, error } = useAsyncData(
    `listings:mine:${user?.id ?? "guest"}`,
    () => listingsApi.getMyListings(),
    { enabled: Boolean(user) },
  );

  const listings = data?.listings ?? [];

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await listingsApi.remove(deleteTarget.id);
      invalidateCache("listings");
      invalidateCache("transactions");
      invalidateCache("dashboard");
      showToast(`"${deleteTarget.title}" deleted.`, "info");
      setDeleteTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete listing",
        "error",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <Panel
      title="Your listed things"
      action={
        <Link href="/post">
          <Button variant="primary" size="sm">
            <Plus className="h-3.5 w-3.5" />
            Add a listing
          </Button>
        </Link>
      }
    >
      {error && (
        <div className="mb-4 rounded-xl border border-status-danger-line bg-status-danger-bg px-3.5 py-2.5 text-xs font-medium text-status-danger-ink">
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title="Your shelf is waiting"
          description="List something you no longer need and help it find a new home nearby."
          action={
            <Link href="/post">
              <Button variant="primary">List your first item</Button>
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col">
          {listings.map((item) => {
            const coverUrl = resolveImageUrl(item.images?.[0]?.imageUrl);
            const priceMeta = formatListingPrice(item);

            return (
              <div
                key={item.id}
                className="grid grid-cols-1 items-center gap-3.5 border-t border-line py-3.5 first:border-t-0 sm:grid-cols-[58px_minmax(0,1fr)_auto]"
              >
                <div className="h-[58px] w-[58px] overflow-hidden rounded-xl bg-surface">
                  {coverUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={coverUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-primary/60">
                      <Package className="h-5 w-5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/listings/${item.id}`}
                      className="truncate text-[13px] font-bold text-ink hover:text-primary"
                    >
                      {item.title}
                    </Link>
                    <StatusPill status={item.status} />
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                    <span className="font-semibold text-ink">
                      {priceMeta.primary}
                      {priceMeta.suffix ? ` ${priceMeta.suffix}` : ""}
                    </span>
                    <TypeTag type={item.transactionType} />
                    <span>{formatCondition(item.condition)}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/listings/${item.id}/edit`}>
                    <Button variant="outline" size="sm">
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      Edit
                    </Button>
                  </Link>
                  {item.status !== "RESERVED" &&
                    item.status !== "REMOVED_BY_MOD" && (
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </Button>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this listing?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed from public search and your shelf.`
            : undefined
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={isDeleting}
              onClick={handleConfirmDelete}
            >
              Delete listing
            </Button>
          </>
        }
      >
        <p className="text-xs text-muted">
          Any pending requests on this listing will be automatically declined
          and requesters notified. Past completed transaction history remains
          preserved.
        </p>
      </Modal>
    </Panel>
  );
}
