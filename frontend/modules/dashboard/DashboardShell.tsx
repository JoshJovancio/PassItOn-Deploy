"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Bell,
  LayoutGrid,
  LogOut,
  MapPin,
  Package,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Avatar, Button, Eyebrow, StatusPill } from "@/components/ui";
import { cn } from "@/lib/cn";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutGrid },
  { href: "/dashboard/listings", label: "My listings", icon: Package },
  {
    href: "/dashboard/transactions",
    label: "Transactions",
    icon: ArrowLeftRight,
  },
  {
    href: "/dashboard/profile",
    label: "Profile & location",
    icon: MapPin,
  },
  { href: "/notifications", label: "Notifications", icon: Bell },
];

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
    router.push("/");
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 pb-14 sm:px-5 sm:pt-8 sm:pb-16 lg:px-8">
      <div className="mb-6 sm:mb-7">
        <Eyebrow>Your PassItOn space</Eyebrow>
        <h1 className="mt-2 font-serif text-[clamp(28px,4vw,42px)] leading-tight text-ink">
          Your little corner
        </h1>
        <p className="mt-1 text-sm text-muted">
          Manage your listings, incoming requests, handoffs, and neighbourhood
          radius.
        </p>
      </div>

      {user && !user.isVerified && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-status-pending-line bg-status-pending-bg px-4 py-3.5 text-xs text-status-pending-ink">
          <span className="inline-flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            Verify your 6-digit email OTP to publish listings, request items, or
            submit reports.
          </span>
          <Link href={`/verify-otp?email=${encodeURIComponent(user.email)}`}>
            <Button size="sm" variant="primary">
              Verify email now
            </Button>
          </Link>
        </div>
      )}

      {/* Mobile horizontal navigation strip so content stays immediately reachable on phones */}
      <nav
        aria-label="Dashboard mobile navigation"
        className="mb-5 flex items-center gap-2 overflow-x-auto pb-1 lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition",
                isActive
                  ? "border-primary bg-surface font-bold text-primary"
                  : "border-line bg-paper text-ink hover:border-primary",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-status-danger-line bg-status-danger-bg px-3.5 py-2 text-xs font-semibold text-status-danger-ink"
        >
          <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
          Sign out
        </button>
      </nav>

      <div className="grid gap-7 lg:grid-cols-[235px_minmax(0,1fr)]">
        {/* Desktop Sidebar */}
        <aside className="hidden h-max rounded-[18px] border border-line bg-paper p-4 lg:block">
          <div className="mb-3 border-b border-line px-2.5 pb-4 pt-2">
            <Avatar name={user?.fullName} size="md" className="mb-2.5" />
            <strong className="block truncate text-sm text-ink">
              {user?.fullName ?? "Member"}
            </strong>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <small className="truncate text-[11px] text-muted">
                {user?.areaName ?? "Set your area"}
              </small>
              {user && <StatusPill status={user.status} />}
            </div>
          </div>

          <nav aria-label="Dashboard navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-[44px] items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-medium transition",
                    isActive
                      ? "bg-surface font-bold text-primary"
                      : "text-ink hover:bg-surface/60 hover:text-primary",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}

            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-status-danger-ink transition hover:bg-status-danger-bg"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              Sign out
            </button>
          </nav>
        </aside>

        {/* Main Content */}
        <section className="min-w-0">{children}</section>
      </div>
    </div>
  );
}
