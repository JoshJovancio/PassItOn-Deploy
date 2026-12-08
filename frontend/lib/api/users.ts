import { apiClient } from "./client";
import type {
  UpdateLocationInput,
  UpdateProfileInput,
} from "@/lib/validators/auth";
import type { AuthUser, DashboardSummary } from "@/types/api";

export const usersApi = {
  getProfile() {
    return apiClient.get<{ user: AuthUser }>("/users/profile");
  },

  updateProfile(input: UpdateProfileInput) {
    return apiClient.patch<{ user: AuthUser }>("/users/profile", input);
  },

  updateLocation(input: UpdateLocationInput) {
    return apiClient.patch<{ user: AuthUser }>("/users/profile/location", input);
  },

  getDashboardSummary() {
    return apiClient.get<{ summary: DashboardSummary }>(
      "/users/dashboard/summary",
    );
  },
};
