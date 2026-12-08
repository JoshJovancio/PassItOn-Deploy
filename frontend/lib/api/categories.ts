import { apiClient } from "./client";
import type { Category } from "@/types/api";

export const categoriesApi = {
  list(includeInactive = false) {
    return apiClient.get<{ categories: Category[] }>(
      "/categories",
      includeInactive ? { includeInactive: true } : undefined,
    );
  },

  create(input: { name: string; slug?: string }) {
    return apiClient.post<{ category: Category }>("/categories", input);
  },

  update(
    id: string,
    input: { name?: string; slug?: string; isActive?: boolean },
  ) {
    return apiClient.patch<{ category: Category }>(`/categories/${id}`, input);
  },
};
