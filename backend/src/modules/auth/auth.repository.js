import { prisma } from "../../config/db.js";

export const safeUserSelect = {
  id: true,
  fullName: true,
  email: true,
  phoneNumber: true,
  role: true,
  status: true,
  isVerified: true,
  latitude: true,
  longitude: true,
  areaName: true,
  searchRadiusKm: true,
  createdAt: true,
  updatedAt: true,
};

export const authRepository = {
  findUserByEmail(email) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        ...safeUserSelect,
        passwordHash: true,
      },
    });
  },

  findUserById(id) {
    return prisma.user.findUnique({
      where: { id },
      select: safeUserSelect,
    });
  },

  createMember(data) {
    return prisma.user.create({
      data,
      select: safeUserSelect,
    });
  },

  invalidateUnusedOtps(userId) {
    return prisma.otpVerification.updateMany({
      where: {
        userId,
        usedAt: null,
      },
      data: {
        usedAt: new Date(),
      },
    });
  },

  createOtp({ userId, code, expiresAt }) {
    return prisma.otpVerification.create({
      data: {
        userId,
        code,
        expiresAt,
      },
    });
  },

  findLatestUnusedOtp(userId) {
    return prisma.otpVerification.findFirst({
      where: {
        userId,
        usedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  },

  incrementOtpAttempts(otpId) {
    return prisma.otpVerification.update({
      where: { id: otpId },
      data: {
        attempts: { increment: 1 },
      },
    });
  },

  markOtpUsedAndVerifyUser(otpId, userId) {
    return prisma.$transaction(async (tx) => {
      await tx.otpVerification.update({
        where: { id: otpId },
        data: { usedAt: new Date() },
      });

      return tx.user.update({
        where: { id: userId },
        data: { isVerified: true },
        select: safeUserSelect,
      });
    });
  },
};
