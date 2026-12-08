import { RouteGuard } from "@/components/auth/RouteGuard";
import { NotificationsView } from "@/modules/notifications/NotificationsView";

export default function NotificationsPage() {
  return (
    <RouteGuard>
      <NotificationsView />
    </RouteGuard>
  );
}
