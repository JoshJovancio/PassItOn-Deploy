import { RouteGuard } from "@/components/auth/RouteGuard";
import { DashboardOverviewView } from "@/modules/dashboard/DashboardOverviewView";

export default function DashboardPage() {
  return (
    <RouteGuard>
      <DashboardOverviewView />
    </RouteGuard>
  );
}
