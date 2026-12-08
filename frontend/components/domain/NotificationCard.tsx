import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Inbox,
  MessageSquare,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { formatRelativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import type { NotificationItem, NotificationType } from "@/types/api";

function getNotificationIcon(type: NotificationType) {
  switch (type) {
    case "NEW_REQUEST":
      return <Inbox className="h-5 w-5 text-primary" />;
    case "REQUEST_ACCEPTED":
      return <CheckCircle2 className="h-5 w-5 text-primary" />;
    case "REQUEST_REJECTED":
      return <XCircle className="h-5 w-5 text-danger" />;
    case "NEW_MESSAGE":
      return <MessageSquare className="h-5 w-5 text-primary" />;
    case "MODERATION_ACTION":
      return <ShieldAlert className="h-5 w-5 text-danger" />;
    case "STATUS_CHANGED":
    default:
      return <Bell className="h-5 w-5 text-ink" />;
  }
}

function getNotificationHref(notification: NotificationItem): string | null {
  if (!notification.relatedTransactionId) {
    if (notification.type === "MODERATION_ACTION") {
      return "/dashboard/listings";
    }
    return null;
  }
  switch (notification.type) {
    case "NEW_MESSAGE":
    case "REQUEST_ACCEPTED":
    case "STATUS_CHANGED":
      return `/transactions/${notification.relatedTransactionId}`;
    case "NEW_REQUEST":
    case "REQUEST_REJECTED":
      return "/dashboard/transactions";
    case "MODERATION_ACTION":
      return "/dashboard/listings";
    default:
      return null;
  }
}

export interface NotificationCardProps {
  notification: NotificationItem;
  onMarkRead?: (id: string) => void;
}

export function NotificationCard({
  notification,
  onMarkRead,
}: NotificationCardProps) {
  const href = getNotificationHref(notification);

  return (
    <div
      className={cn(
        "flex items-start gap-4 border-b border-line py-4 transition",
        !notification.isRead && "bg-surface/20 px-3 -mx-3 rounded-2xl",
      )}
    >
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-surface">
        {getNotificationIcon(notification.type)}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-[13px] font-semibold text-ink">
            {notification.title}
          </strong>
          {!notification.isRead && (
            <span className="rounded bg-surface px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">
              New
            </span>
          )}
        </div>

        <p className="mt-0.5 text-xs text-muted">{notification.body}</p>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <small className="text-[11px] text-muted">
            {formatRelativeTime(notification.createdAt)}
          </small>
          {href && (
            <Link
              href={href}
              className="text-[11px] font-bold text-primary hover:underline"
            >
              View details →
            </Link>
          )}
        </div>
      </div>

      {!notification.isRead && onMarkRead && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onMarkRead(notification.id)}
        >
          Mark read
        </Button>
      )}
    </div>
  );
}
