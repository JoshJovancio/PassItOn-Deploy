import { CloudOff } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";
import { ProductCard } from "./ProductCard";
import type { Listing } from "@/types/api";

export interface ProductGridProps {
  listings: Listing[];
  isLoading?: boolean;
  skeletonCount?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  onClearFilters?: () => void;
  showStatus?: boolean;
}

export function ProductGrid({
  listings,
  isLoading = false,
  skeletonCount = 8,
  emptyTitle = "No little treasures found",
  emptyDescription = "Try adjusting your search keywords, filters, or expanding your radius.",
  onClearFilters,
  showStatus = false,
}: ProductGridProps) {
  if (isLoading) {
    return <ProductGridSkeleton count={skeletonCount} />;
  }

  if (listings.length === 0) {
    return (
      <EmptyState
        icon={<CloudOff className="h-6 w-6" />}
        title={emptyTitle}
        description={emptyDescription}
        action={
          onClearFilters ? (
            <Button variant="outline" size="sm" onClick={onClearFilters}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-[22px] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {listings.map((listing) => (
        <ProductCard
          key={listing.id}
          listing={listing}
          showStatus={showStatus}
        />
      ))}
    </div>
  );
}
