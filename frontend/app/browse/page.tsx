import { Suspense } from "react";
import { BrowseView } from "@/modules/catalog/BrowseView";
import { ProductGridSkeleton } from "@/components/ui/Skeleton";

export default function BrowsePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-5 py-12 lg:px-8">
          <ProductGridSkeleton count={8} />
        </div>
      }
    >
      <BrowseView />
    </Suspense>
  );
}
