import Link from "next/link";
import { MapPin, Package } from "lucide-react";
import { TypeTag, StatusPill } from "@/components/ui/Badge";
import {
  formatCondition,
  formatDistance,
  formatListingPrice,
  resolveImageUrl,
} from "@/lib/format";
import type { Listing } from "@/types/api";

export interface ProductCardProps {
  listing: Listing;
  showStatus?: boolean;
}

export function ProductCard({ listing, showStatus = false }: ProductCardProps) {
  const sortedImages = [...(listing.images ?? [])].sort(
    (a, b) => a.displayOrder - b.displayOrder,
  );
  const coverUrl = resolveImageUrl(sortedImages[0]?.imageUrl);
  const priceMeta = formatListingPrice(listing);
  const distanceLabel = formatDistance(listing.distanceKm);

  return (
    <article className="group min-w-0">
      <Link href={`/listings/${listing.id}`} className="block">
        <div className="relative mb-3 aspect-[4/4.3] overflow-hidden rounded-[17px] bg-surface">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt={listing.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.045]"
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-primary/60">
              <Package className="h-10 w-10" />
            </div>
          )}

          {listing.category?.name && (
            <span className="absolute left-2.5 top-2.5 rounded-full border border-line bg-surface/95 px-2.5 py-1 text-[10px] font-bold text-ink">
              {listing.category.name}
            </span>
          )}

          {showStatus && (
            <div className="absolute right-2.5 top-2.5">
              <StatusPill status={listing.status} />
            </div>
          )}
        </div>

        <div className="px-0.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-1 text-sm font-semibold text-ink group-hover:text-primary">
              {listing.title}
            </h3>
            <span className="shrink-0 whitespace-nowrap text-[15px] font-bold text-ink">
              {priceMeta.primary}
              {priceMeta.suffix && (
                <small className="ml-0.5 text-[10px] font-medium text-muted">
                  {priceMeta.suffix}
                </small>
              )}
            </span>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
            <TypeTag type={listing.transactionType} />
            <span>{formatCondition(listing.condition)}</span>
            {(distanceLabel || listing.areaName) && (
              <span className="inline-flex items-center gap-0.5">
                · <MapPin className="h-3 w-3" />
                {distanceLabel ?? listing.areaName}
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  );
}
