import { RouteGuard } from "@/components/auth/RouteGuard";
import { ListingFormView } from "@/modules/listings/ListingFormView";

export default function PostListingPage() {
  return (
    <RouteGuard requireVerified>
      <ListingFormView />
    </RouteGuard>
  );
}
