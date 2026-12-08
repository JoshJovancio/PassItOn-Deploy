import { Suspense } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { Skeleton } from "@/components/ui/Skeleton";
import { ListingFormView } from "@/modules/listings/ListingFormView";

async function EditListingLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard requireVerified>
      <ListingFormView listingId={id} />
    </RouteGuard>
  );
}

export default function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[720px] px-5 py-12">
          <Skeleton className="h-[520px] w-full rounded-[22px]" />
        </div>
      }
    >
      <EditListingLoader params={params} />
    </Suspense>
  );
}
