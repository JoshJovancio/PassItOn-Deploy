import { prisma } from "../../config/db.js";
import { safeUserSelect } from "../auth/auth.repository.js";

export const adminRepository = {
  async getSystemMetrics({ errorLimit = 25, auditLimit = 25 } = {}) {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      usersByRole,
      usersByStatus,
      verifiedUsersCount,
      listingsByStatus,
      transactionsByStatus,
      reportsByStatus,
      errorCountLast24h,
      recentErrors,
      recentAuditLogs,
    ] = await Promise.all([
      prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
      prisma.user.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.user.count({ where: { isVerified: true } }),
      prisma.listing.groupBy({
        by: ["status"],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
      prisma.transaction.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.report.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.systemErrorLog.count({
        where: { createdAt: { gte: twentyFourHoursAgo } },
      }),
      prisma.systemErrorLog.findMany({
        orderBy: { createdAt: "desc" },
        take: errorLimit,
      }),
      prisma.adminAuditLog.findMany({
        orderBy: { createdAt: "desc" },
        take: auditLimit,
        include: {
          admin: {
            select: {
              id: true,
              fullName: true,
              email: true,
              role: true,
            },
          },
        },
      }),
    ]);

    const toMap = (rows, key) =>
      rows.reduce((acc, row) => {
        acc[row[key]] = row._count._all;
        return acc;
      }, {});

    const roleCounts = toMap(usersByRole, "role");
    const statusCounts = toMap(usersByStatus, "status");
    const listingCounts = toMap(listingsByStatus, "status");
    const txCounts = toMap(transactionsByStatus, "status");
    const reportCounts = toMap(reportsByStatus, "status");

    const sumValues = (obj) =>
      Object.values(obj).reduce((sum, n) => sum + n, 0);

    return {
      users: {
        total: sumValues(roleCounts),
        verified: verifiedUsersCount,
        active: statusCounts.ACTIVE ?? 0,
        flagged: statusCounts.FLAGGED ?? 0,
        suspended: statusCounts.SUSPENDED ?? 0,
        byRole: {
          MEMBER: roleCounts.MEMBER ?? 0,
          OPERATOR: roleCounts.OPERATOR ?? 0,
          ADMIN: roleCounts.ADMIN ?? 0,
        },
      },
      listings: {
        total: sumValues(listingCounts),
        active: listingCounts.ACTIVE ?? 0,
        reserved: listingCounts.RESERVED ?? 0,
        unavailable: listingCounts.UNAVAILABLE ?? 0,
        archived: listingCounts.ARCHIVED ?? 0,
        removedByMod: listingCounts.REMOVED_BY_MOD ?? 0,
      },
      transactions: {
        total: sumValues(txCounts),
        requested: txCounts.REQUESTED ?? 0,
        active:
          (txCounts.ACCEPTED ?? 0) +
          (txCounts.IN_MEETING ?? 0) +
          (txCounts.COMPLETION_PENDING ?? 0),
        completed: txCounts.COMPLETED ?? 0,
        cancelled: txCounts.CANCELLED ?? 0,
        rejected: txCounts.REJECTED ?? 0,
        disputed: txCounts.DISPUTED ?? 0,
      },
      reports: {
        pending: reportCounts.PENDING ?? 0,
        underReview: reportCounts.UNDER_REVIEW ?? 0,
        resolved: reportCounts.RESOLVED ?? 0,
        dismissed: reportCounts.DISMISSED ?? 0,
      },
      errors: {
        countLast24h: errorCountLast24h,
        recent: recentErrors,
      },
      recentAuditLogs,
    };
  },

  async findUsersPaginated({ q, role, status, isVerified, page = 1, limit = 20 }) {
    const where = {
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(isVerified !== undefined ? { isVerified } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };
    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: safeUserSelect,
      }),
      prisma.user.count({ where }),
    ]);

    return {
      users,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  findUserById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: safeUserSelect,
    });
  },

  updateUserRoleWithAudit({ targetUserId, previousRole, newRole, adminId }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { role: newRole },
        select: safeUserSelect,
      });

      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: "UPDATE_USER_ROLE",
          targetType: "User",
          targetId: targetUserId,
          metadata: { previousRole, newRole },
        },
      });

      return user;
    });
  },

  updateUserStatusWithAudit({
    targetUserId,
    previousStatus,
    newStatus,
    reason,
    adminId,
  }) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { status: newStatus },
        select: safeUserSelect,
      });

      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: "UPDATE_USER_STATUS",
          targetType: "User",
          targetId: targetUserId,
          metadata: {
            previousStatus,
            newStatus,
            ...(reason ? { reason } : {}),
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: targetUserId,
          type: "MODERATION_ACTION",
          title: "Account Status Updated",
          body: reason
            ? `Your account status has been changed to ${newStatus}: ${reason}`
            : `Your account status has been changed to ${newStatus} by an administrator.`,
        },
      });

      return user;
    });
  },
};
