import { moderationRepository } from "./moderation.repository.js";
import { AppError } from "../../utils/AppError.js";

export const moderationService = {
  async submitReport(reporter, payload) {
    let reportedUserId = payload.reportedUserId ?? null;
    let reportedListingId = payload.reportedListingId ?? null;

    if (reportedListingId) {
      const listing =
        await moderationRepository.findListingById(reportedListingId);
      if (!listing) {
        throw new AppError("Reported listing not found", 404);
      }
      if (listing.ownerId === reporter.id) {
        throw new AppError("You cannot report your own listing", 400);
      }
      // Automatically link listing owner if reportedUserId wasn't explicitly passed
      if (!reportedUserId) {
        reportedUserId = listing.ownerId;
      }
    }

    if (reportedUserId) {
      if (reportedUserId === reporter.id) {
        throw new AppError("You cannot report your own account", 400);
      }
      const user = await moderationRepository.findUserById(reportedUserId);
      if (!user) {
        throw new AppError("Reported user not found", 404);
      }
    }

    return moderationRepository.createReport({
      reporterId: reporter.id,
      reportedUserId,
      reportedListingId,
      category: payload.category,
      explanation: payload.explanation,
      status: "PENDING",
    });
  },

  listReports(query) {
    return moderationRepository.findReportsPaginated({
      status: query.status,
      category: query.category,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
  },

  async getReportById(id) {
    const report = await moderationRepository.findReportById(id);
    if (!report) {
      throw new AppError("Report not found", 404);
    }
    return report;
  },

  async resolveReport(id, resolver, { action, resolutionNote }) {
    const report = await moderationRepository.findReportById(id);
    if (!report) {
      throw new AppError("Report not found", 404);
    }

    if (report.status === "RESOLVED" || report.status === "DISMISSED") {
      throw new AppError(
        `Report has already been ${report.status.toLowerCase()}`,
        409,
      );
    }

    if (action === "REMOVE_LISTING" && !report.reportedListingId) {
      throw new AppError(
        "Cannot apply REMOVE_LISTING because this report does not reference a listing",
        400,
      );
    }

    if (
      (action === "FLAG_USER" || action === "SUSPEND_USER") &&
      !report.reportedUserId
    ) {
      throw new AppError(
        `Cannot apply ${action} because this report does not reference a user`,
        400,
      );
    }

    if (
      (action === "FLAG_USER" || action === "SUSPEND_USER") &&
      report.reportedUser?.role === "ADMIN" &&
      resolver.role !== "ADMIN"
    ) {
      throw new AppError(
        "Operators cannot flag or suspend an Administrator account",
        403,
      );
    }

    return moderationRepository.resolveReport({
      report,
      resolverId: resolver.id,
      action,
      resolutionNote,
    });
  },
};
