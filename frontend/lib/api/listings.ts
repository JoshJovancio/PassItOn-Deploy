import { apiClient } from "./client";
import type {
  ItemCondition,
  Listing,
  ListingStatus,
  PaginationMeta,
  TransactionType,
} from "@/types/api";

export interface SearchListingsParams {
  q?: string;
  category?: string;
  condition?: ItemCondition;
  type?: TransactionType;
  minPrice?: number;
  maxPrice?: number;
  lat?: number;
  lng?: number;
  radius?: number;
  expandRadius?: boolean;
  page?: number;
  limit?: number;
}

export interface SearchListingsResponse {
  listings: Listing[];
  pagination: PaginationMeta;
  searchContext?: {
    hasLocation: boolean;
    radiusKm: number;
    expandRadius: boolean;
  };
}

export interface ListingMutationPayload {
  title?: string;
  description?: string;
  categoryId?: string;
  condition?: ItemCondition;
  transactionType?: TransactionType;
  status?: Extract<ListingStatus, "ACTIVE" | "UNAVAILABLE" | "ARCHIVED">;
  price?: number | null;
  pricePerDay?: number | null;
  maxRentalDays?: number | null;
  desiredExchangeInfo?: string | null;
  latitude?: number;
  longitude?: number;
  areaName?: string;
  imageUrls?: string[];
  replaceImages?: boolean;
  files?: File[];
}

function buildListingFormData(payload: ListingMutationPayload): FormData {
  const formData = new FormData();

  if (payload.title !== undefined) formData.set("title", payload.title);
  if (payload.description !== undefined) {
    formData.set("description", payload.description);
  }
  if (payload.categoryId !== undefined) {
    formData.set("categoryId", payload.categoryId);
  }
  if (payload.condition !== undefined) {
    formData.set("condition", payload.condition);
  }
  if (payload.transactionType !== undefined) {
    formData.set("transactionType", payload.transactionType);
  }
  if (payload.status !== undefined) {
    formData.set("status", payload.status);
  }
  if (payload.price !== undefined && payload.price !== null) {
    formData.set("price", String(payload.price));
  }
  if (payload.pricePerDay !== undefined && payload.pricePerDay !== null) {
    formData.set("pricePerDay", String(payload.pricePerDay));
  }
  if (payload.maxRentalDays !== undefined && payload.maxRentalDays !== null) {
    formData.set("maxRentalDays", String(payload.maxRentalDays));
  }
  if (
    payload.desiredExchangeInfo !== undefined &&
    payload.desiredExchangeInfo !== null
  ) {
    formData.set("desiredExchangeInfo", payload.desiredExchangeInfo);
  }
  if (payload.latitude !== undefined) {
    formData.set("latitude", String(payload.latitude));
  }
  if (payload.longitude !== undefined) {
    formData.set("longitude", String(payload.longitude));
  }
  if (payload.areaName !== undefined && payload.areaName.trim() !== "") {
    formData.set("areaName", payload.areaName.trim());
  }
  if (payload.imageUrls && payload.imageUrls.length > 0) {
    formData.set("imageUrls", JSON.stringify(payload.imageUrls));
  }
  if (payload.replaceImages !== undefined) {
    formData.set("replaceImages", String(payload.replaceImages));
  }
  if (payload.files && payload.files.length > 0) {
    for (const file of payload.files) {
      formData.append("images", file);
    }
  }

  return formData;
}

export const listingsApi = {
  search(params?: SearchListingsParams) {
    return apiClient.get<SearchListingsResponse>(
      "/listings",
      params as Record<string, string | number | boolean | undefined>,
    );
  },

  getMyListings(status?: ListingStatus) {
    return apiClient.get<{ listings: Listing[] }>(
      "/listings/my-listings",
      status ? { status } : undefined,
    );
  },

  getById(id: string) {
    return apiClient.get<{ listing: Listing }>(`/listings/${id}`);
  },

  create(payload: ListingMutationPayload) {
    return apiClient.post<{ listing: Listing }>(
      "/listings",
      buildListingFormData(payload),
    );
  },

  update(id: string, payload: ListingMutationPayload) {
    if (payload.files && payload.files.length > 0) {
      return apiClient.put<{ listing: Listing }>(
        `/listings/${id}`,
        buildListingFormData(payload),
      );
    }
    const { files: _unused, ...jsonBody } = payload;
    void _unused;
    return apiClient.put<{ listing: Listing }>(`/listings/${id}`, jsonBody);
  },

  remove(id: string) {
    return apiClient.delete<{ listing: Listing }>(`/listings/${id}`);
  },
};
