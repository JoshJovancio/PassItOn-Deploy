import { prisma } from "../../config/db.js";
import { safeUserSelect } from "../auth/auth.repository.js";

export const usersRepository = {
  findById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: safeUserSelect,
    });
  },

  findByEmailExcludingId(email, id) {
    return prisma.user.findFirst({
      where: {
        email,
        id: { not: id },
      },
      select: { id: true },
    });
  },

  updateById(id, data) {
    return prisma.user.update({
      where: { id },
      data,
      select: safeUserSelect,
    });
  },

  async getDashboardSummary(userId) {
    const [
      activeListingsCount,
      reservedListingsCount,
      pendingIncomingRequestsCount,
      pendingOutgoingRequestsCount,
      activeTransactionsCount,
      unreadNotificationsCount,
    ] = await Promise.all([
      prisma.listing.count({
        where: { ownerId: userId, status: "ACTIVE", deletedAt: null },
      }),
      prisma.listing.count({
        where: { ownerId: userId, status: "RESERVED", deletedAt: null },
      }),
      prisma.transaction.count({
        where: { ownerId: userId, status: "REQUESTED" },
      }),
      prisma.transaction.count({
        where: { requesterId: userId, status: "REQUESTED" },
      }),
      prisma.transaction.count({
        where: {
          OR: [{ ownerId: userId }, { requesterId: userId }],
          status: { in: ["ACCEPTED", "IN_MEETING", "COMPLETION_PENDING"] },
        },
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);

    return {
      activeListingsCount,
      reservedListingsCount,
      pendingIncomingRequestsCount,
      pendingOutgoingRequestsCount,
      activeTransactionsCount,
      unreadNotificationsCount,
    };
  },
};
