import { prisma } from "../../config/db.js";

const userSummarySelect = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  status: true,
  isVerified: true,
  areaName: true,
};

const listingSummarySelect = {
  id: true,
  ownerId: true,
  title: true,
  status: true,
  transactionType: true,
  areaName: true,
};

const reportInclude = {
  reporter: { select: userSummarySelect },
  reportedUser: { select: userSummarySelect },
  reportedListing: { select: listingSummarySelect },
  resolvedBy: { select: userSummarySelect },
};

export const moderationRepository = {
  findUserById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: userSummarySelect,
    });
  },

  findListingById(id) {
    return prisma.listing.findFirst({
      where: { id, deletedAt: null },
      select: listingSummarySelect,
    });
  },

  createReport(data) {
    return prisma.report.create({
      data,
      include: reportInclude,
    });
  },

  findReportById(id) {
    return prisma.report.findUnique({
      where: { id },
      include: reportInclude,
    });
  },

  async findReportsPaginated({ status, category, page = 1, limit = 20 }) {
    const where = {
      ...(status ? { status } : {}),
      ...(category ? { category } : {}),
    };
    const skip = (page - 1) * limit;

    const [reports, total] = await Promise.all([
      prisma.report.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: reportInclude,
      }),
      prisma.report.count({ where }),
    ]);

    return {
      reports,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  resolveReport({ report, resolverId, action, resolutionNote }) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const nextStatus = action === "DISMISS" ? "DISMISSED" : "RESOLVED";

      if (action === "REMOVE_LISTING" && report.reportedListingId) {
        await tx.listing.update({
          where: { id: report.reportedListingId },
          data: { status: "REMOVED_BY_MOD" },
        });
      }

      if (action === "FLAG_USER" && report.reportedUserId) {
        await tx.user.update({
          where: { id: report.reportedUserId },
          data: { status: "FLAGGED" },
        });
      }

      if (action === "SUSPEND_USER" && report.reportedUserId) {
        await tx.user.update({
          where: { id: report.reportedUserId },
          data: { status: "SUSPENDED" },
        });
      }

      const updated = await tx.report.update({
        where: { id: report.id },
        data: {
          status: nextStatus,
          resolvedById: resolverId,
          resolutionAction: action,
          resolutionNote,
          resolvedAt: now,
        },
        include: reportInclude,
      });

      const targetType =
        action === "REMOVE_LISTING"
          ? "Listing"
          : action === "FLAG_USER" || action === "SUSPEND_USER"
            ? "User"
            : "Report";
      const targetId =
        action === "REMOVE_LISTING"
          ? report.reportedListingId
          : action === "FLAG_USER" || action === "SUSPEND_USER"
            ? report.reportedUserId
            : report.id;

      await tx.adminAuditLog.create({
        data: {
          adminId: resolverId,
          action: `MODERATION_${action}`,
          targetType,
          targetId,
          metadata: {
            reportId: report.id,
            category: report.category,
            resolutionNote,
          },
        },
      });

      const notifications = [
        {
          userId: report.reporterId,
          type: "MODERATION_ACTION",
          title: "Report Reviewed",
          body: `Your ${report.category.toLowerCase().replace("_", " ")} report has been ${nextStatus.toLowerCase()}.`,
        },
      ];

      if (action !== "DISMISS" && report.reportedUserId) {
        const actionDesc =
          action === "REMOVE_LISTING"
            ? `Your listing "${report.reportedListing?.title ?? ""}" was removed by moderation.`
            : action === "FLAG_USER"
              ? "Your account has been flagged by moderation following a report."
              : "Your account has been suspended by moderation following a report.";

        notifications.push({
          userId: report.reportedUserId,
          type: "MODERATION_ACTION",
          title: "Moderation Notice",
          body: `${actionDesc} Note: ${resolutionNote}`,
        });
      }

      await tx.notification.createMany({ data: notifications });

      return updated;
    });
  },
};
