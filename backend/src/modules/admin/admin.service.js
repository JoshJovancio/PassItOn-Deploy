import { adminRepository } from "./admin.repository.js";
import { AppError } from "../../utils/AppError.js";

export const adminService = {
  getSystemMetrics(query) {
    return adminRepository.getSystemMetrics({
      errorLimit: query.errorLimit ?? 25,
      auditLimit: query.auditLimit ?? 25,
    });
  },

  listUsers(query) {
    return adminRepository.findUsersPaginated({
      q: query.q,
      role: query.role,
      status: query.status,
      isVerified: query.isVerified,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
  },

  async updateUserRole(targetUserId, { role }, adminUser) {
    if (targetUserId === adminUser.id && role !== "ADMIN") {
      throw new AppError(
        "Administrators cannot revoke their own ADMIN role",
        400,
      );
    }

    const existing = await adminRepository.findUserById(targetUserId);
    if (!existing) {
      throw new AppError("User not found", 404);
    }

    if (existing.role === role) {
      return existing;
    }

    return adminRepository.updateUserRoleWithAudit({
      targetUserId,
      previousRole: existing.role,
      newRole: role,
      adminId: adminUser.id,
    });
  },

  async updateUserStatus(targetUserId, { status, reason }, adminUser) {
    if (targetUserId === adminUser.id && status === "SUSPENDED") {
      throw new AppError("Administrators cannot suspend their own account", 400);
    }

    const existing = await adminRepository.findUserById(targetUserId);
    if (!existing) {
      throw new AppError("User not found", 404);
    }

    if (existing.status === status) {
      return existing;
    }

    return adminRepository.updateUserStatusWithAudit({
      targetUserId,
      previousStatus: existing.status,
      newStatus: status,
      reason,
      adminId: adminUser.id,
    });
  },
};
