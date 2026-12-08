import { apiClient } from "./client";
import type {
  IncidentReport,
  ModerationAction,
  PaginationMeta,
  ReportCategory,
  ReportStatus,
} from "@/types/api";

export interface CreateReportInput {
  reportedUserId?: string;
  reportedListingId?: string;
  category: ReportCategory;
  explanation: string;
}

export interface ReportsListResponse {
  reports: IncidentReport[];
  pagination?: PaginationMeta;
}

export const moderationApi = {
  submitReport(input: CreateReportInput) {
    return apiClient.post<{ report: IncidentReport }>(
      "/moderation/reports",
      input,
    );
  },

  listReports(params?: {
    status?: ReportStatus;
    category?: ReportCategory;
    page?: number;
    limit?: number;
  }) {
    return apiClient.get<ReportsListResponse>("/moderation/reports", params);
  },

  getReportById(id: string) {
    return apiClient.get<{ report: IncidentReport }>(
      `/moderation/reports/${id}`,
    );
  },

  resolveReport(
    id: string,
    input: { action: ModerationAction; resolutionNote: string },
  ) {
    return apiClient.patch<{ report: IncidentReport }>(
      `/moderation/reports/${id}/resolve`,
      input,
    );
  },
};
