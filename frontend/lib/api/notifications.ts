import { apiClient } from "./client";
import type { NotificationItem, PaginationMeta } from "@/types/api";

export interface NotificationsListResponse {
  notifications: NotificationItem[];
  unreadCount: number;
  pagination?: PaginationMeta;
}

export const notificationsApi = {
  list(params?: { page?: number; limit?: number; unreadOnly?: boolean }) {
    return apiClient.get<NotificationsListResponse>("/notifications", params);
  },

  markRead(id: string) {
    return apiClient.patch<{ notification: NotificationItem }>(
      `/notifications/${id}/read`,
    );
  },

  markAllRead() {
    return apiClient.patch<{ updatedCount?: number }>(
      "/notifications/read-all",
    );
  },
};
