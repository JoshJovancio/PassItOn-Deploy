"use client";

import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { NotificationCard } from "@/components/domain/NotificationCard";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  Button,
  EmptyState,
  Eyebrow,
  Skeleton,
  useToast,
} from "@/components/ui";
import { invalidateCache, useAsyncData } from "@/hooks/useAsyncData";
import { notificationsApi } from "@/lib/api/notifications";

export function NotificationsView() {
  const { user, refreshUnreadCount } = useAuth();
  const { showToast } = useToast();
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const { data, isLoading, error, refetch } = useAsyncData(
    `notifications:${user?.id ?? "guest"}`,
    () => notificationsApi.list({ limit: 50 }),
    { enabled: Boolean(user) },
  );

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  async function handleMarkOneRead(id: string) {
    try {
      await notificationsApi.markRead(id);
      invalidateCache("notifications");
      await Promise.all([refetch(), refreshUnreadCount()]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to mark notification read",
        "error",
      );
    }
  }

  async function handleMarkAllRead() {
    setIsMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      invalidateCache("notifications");
      await Promise.all([refetch(), refreshUnreadCount()]);
      showToast("All notifications marked as read.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to mark all as read",
        "error",
      );
    } finally {
      setIsMarkingAll(false);
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-8 pb-16 lg:px-8">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Little updates</Eyebrow>
          <h1 className="mt-2.5 font-serif text-[clamp(32px,4vw,43px)] leading-tight text-ink">
            Your notifications
          </h1>
          <p className="mt-1 text-sm text-muted">
            A heads-up when a request, message, or handoff needs your attention.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            isLoading={isMarkingAll}
            onClick={handleMarkAllRead}
          >
            <CheckCheck className="h-4 w-4" />
            Mark all as read ({unreadCount})
          </Button>
        )}
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-status-danger-line bg-status-danger-bg px-4 py-3 text-xs font-medium text-danger">
          {error}
        </div>
      )}

      <div className="max-w-[800px]">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="All caught up!"
            description="New requests, accepted handoffs, and room messages will show up here."
          />
        ) : (
          <div>
            {notifications.map((item) => (
              <NotificationCard
                key={item.id}
                notification={item}
                onMarkRead={handleMarkOneRead}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
