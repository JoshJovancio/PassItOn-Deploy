import { RouteGuard } from "@/components/auth/RouteGuard";
import { TransactionsDashboardView } from "@/modules/dashboard/TransactionsDashboardView";

export default function DashboardTransactionsPage() {
  return (
    <RouteGuard requireVerified>
      <TransactionsDashboardView />
    </RouteGuard>
  );
}
