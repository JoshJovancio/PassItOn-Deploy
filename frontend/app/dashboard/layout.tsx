import type { ReactNode } from "react";
import { DashboardShell } from "@/modules/dashboard/DashboardShell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}
