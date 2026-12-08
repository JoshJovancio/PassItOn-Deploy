import { Suspense } from "react";
import { ListingDetailView } from "@/modules/listings/ListingDetailView";
import { Skeleton } from "@/components/ui/Skeleton";

async function ListingDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ListingDetailView listingId={id} />;
}

export default function ListingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-5 py-10 lg:px-8">
          <Skeleton className="h-[420px] w-full rounded-3xl" />
        </div>
      }
    >
      <ListingDetailLoader params={params} />
    </Suspense>
  );
}
