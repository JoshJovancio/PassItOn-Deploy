import { notificationsRepository } from "./notifications.repository.js";
import { AppError } from "../../utils/AppError.js";

export const notificationsService = {
  list(userId, query) {
    return notificationsRepository.findByUserPaginated(userId, {
      unreadOnly: query.unreadOnly ?? false,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
  },

  async markRead(notificationId, userId) {
    const existing = await notificationsRepository.findById(notificationId);
    if (!existing) {
      throw new AppError("Notification not found", 404);
    }

    if (existing.userId !== userId) {
      throw new AppError(
        "You do not have permission to modify this notification",
        403,
      );
    }

    if (existing.isRead) {
      return existing;
    }

    return notificationsRepository.markAsRead(notificationId);
  },

  async markAllRead(userId) {
    const result = await notificationsRepository.markAllAsRead(userId);
    return { updatedCount: result.count };
  },
};
