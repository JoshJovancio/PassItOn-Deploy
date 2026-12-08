"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import type { Role } from "@/types/api";

interface RouteGuardProps {
  children: ReactNode;
  requireVerified?: boolean;
  allowedRoles?: Role[];
}

export function RouteGuard({
  children,
  requireVerified = false,
  allowedRoles,
}: RouteGuardProps) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (requireVerified && !user.isVerified) {
      router.replace("/verify-otp");
    }
  }, [isLoading, user, requireVerified, router]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-16">
        <div className="h-40 animate-pulse rounded-card bg-surface/50" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (requireVerified && !user.isVerified) {
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg px-5 py-20 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-status-danger-bg text-status-danger-ink">
          <ShieldAlert className="h-7 w-7" aria-hidden="true" />
        </div>
        <h1 className="font-serif text-3xl text-ink">403: Access restricted</h1>
        <p className="mt-2 text-sm text-muted">
          You do not have permission to view this area.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
        >
          Back to home
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
