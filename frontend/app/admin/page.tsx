import { RouteGuard } from "@/components/auth/RouteGuard";
import { AdminDeskView } from "@/modules/admin/AdminDeskView";

export default function AdminPage() {
  return (
    <RouteGuard allowedRoles={["OPERATOR", "ADMIN"]}>
      <AdminDeskView />
    </RouteGuard>
  );
}
