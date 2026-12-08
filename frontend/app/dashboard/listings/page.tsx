import { RouteGuard } from "@/components/auth/RouteGuard";
import { MyListingsView } from "@/modules/dashboard/MyListingsView";

export default function DashboardListingsPage() {
  return (
    <RouteGuard requireVerified>
      <MyListingsView />
    </RouteGuard>
  );
}
