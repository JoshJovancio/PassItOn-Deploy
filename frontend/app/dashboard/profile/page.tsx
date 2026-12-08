import { RouteGuard } from "@/components/auth/RouteGuard";
import { ProfileSettingsView } from "@/modules/dashboard/ProfileSettingsView";

export default function DashboardProfilePage() {
  return (
    <RouteGuard>
      <ProfileSettingsView />
    </RouteGuard>
  );
}
