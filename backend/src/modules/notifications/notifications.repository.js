import { prisma } from "../../config/db.js";

const notificationSelect = {
  id: true,
  userId: true,
  type: true,
  title: true,
  body: true,
  relatedTransactionId: true,
  isRead: true,
  createdAt: true,
};

export const notificationsRepository = {
  async findByUserPaginated(userId, { unreadOnly = false, page = 1, limit = 20 }) {
    const where = {
      userId,
      ...(unreadOnly ? { isRead: false } : {}),
    };
    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: notificationSelect,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  findById(id) {
    return prisma.notification.findUnique({
      where: { id },
      select: notificationSelect,
    });
  },

  markAsRead(id) {
    return prisma.notification.update({
      where: { id },
      data: { isRead: true },
      select: notificationSelect,
    });
  },

  markAllAsRead(userId) {
    return prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  },
};
