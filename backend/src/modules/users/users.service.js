import { usersRepository } from "./users.repository.js";
import { AppError } from "../../utils/AppError.js";

export const usersService = {
  async getProfile(userId) {
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError("User profile not found", 404);
    }
    return user;
  },

  async updateProfile(userId, payload) {
    if (payload.email) {
      const existing = await usersRepository.findByEmailExcludingId(
        payload.email,
        userId,
      );
      if (existing) {
        throw new AppError("Email is already in use by another account", 409, {
          email: "Use a different email address",
        });
      }
    }

    return usersRepository.updateById(userId, payload);
  },

  async updateLocation(userId, { latitude, longitude, areaName, searchRadiusKm }) {
    const updateData = {
      latitude,
      longitude,
      ...(areaName !== undefined ? { areaName } : {}),
      ...(searchRadiusKm !== undefined ? { searchRadiusKm } : {}),
    };

    return usersRepository.updateById(userId, updateData);
  },

  async getDashboardSummary(userId) {
    return usersRepository.getDashboardSummary(userId);
  },
};
