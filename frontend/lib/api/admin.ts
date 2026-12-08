import { apiClient } from "./client";
import type {
  AuthUser,
  PaginationMeta,
  Role,
  SystemMetrics,
  UserStatus,
} from "@/types/api";

export interface AdminUsersListResponse {
  users: AuthUser[];
  pagination: PaginationMeta;
}

export const adminApi = {
  getSystemMetrics(params?: { errorLimit?: number; auditLimit?: number }) {
    return apiClient.get<{ metrics: SystemMetrics }>(
      "/admin/system/metrics",
      params,
    );
  },

  listUsers(params?: {
    q?: string;
    role?: Role;
    status?: UserStatus;
    isVerified?: boolean;
    page?: number;
    limit?: number;
  }) {
    return apiClient.get<AdminUsersListResponse>("/admin/users", params);
  },

  updateUserRole(userId: string, role: Role) {
    return apiClient.patch<{ user: AuthUser }>(`/admin/users/${userId}/roles`, {
      role,
    });
  },

  updateUserStatus(userId: string, status: UserStatus, reason?: string) {
    return apiClient.patch<{ user: AuthUser }>(
      `/admin/users/${userId}/status`,
      reason ? { status, reason } : { status },
    );
  },
};
