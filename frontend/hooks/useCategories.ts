"use client";

import { categoriesApi } from "@/lib/api/categories";
import { useAsyncData } from "./useAsyncData";
import type { Category } from "@/types/api";

export function useCategories(includeInactive = false) {
  const key = includeInactive ? "categories:all" : "categories:active";
  const result = useAsyncData<Category[]>(key, async () => {
    const res = await categoriesApi.list(includeInactive);
    return res.categories;
  });

  return {
    categories: result.data ?? [],
    isLoading: result.isLoading,
    error: result.error,
    refetch: result.refetch,
  };
}
