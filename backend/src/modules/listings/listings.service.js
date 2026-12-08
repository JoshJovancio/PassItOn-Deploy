import { listingsRepository } from "./listings.repository.js";
import {
  calculateHaversineDistanceKm,
  getBoundingBox,
  reverseGeocodeAreaName,
  toListingDto,
} from "../../services/geoService.js";
import { storageService } from "../../services/storageService.js";
import { AppError } from "../../utils/AppError.js";

const normalizeTypeFields = (transactionType, input) => {
  if (transactionType === "SALE") {
    if (input.price === undefined || input.price === null || input.price < 0) {
      throw new AppError("Price (>= 0) is required for SALE listings", 400, {
        price: "Price (>= 0) is required for SALE listings",
      });
    }
    return {
      price: input.price,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: null,
    };
  }

  if (transactionType === "RENT") {
    if (
      input.pricePerDay === undefined ||
      input.pricePerDay === null ||
      input.pricePerDay <= 0
    ) {
      throw new AppError(
        "Price per day (> 0) is required for RENT listings",
        400,
        { pricePerDay: "Price per day (> 0) is required" },
      );
    }
    if (
      input.maxRentalDays === undefined ||
      input.maxRentalDays === null ||
      input.maxRentalDays < 1
    ) {
      throw new AppError(
        "Maximum rental days (>= 1) is required for RENT listings",
        400,
        { maxRentalDays: "Maximum rental days (>= 1) is required" },
      );
    }
    return {
      price: null,
      pricePerDay: input.pricePerDay,
      maxRentalDays: input.maxRentalDays,
      desiredExchangeInfo: null,
    };
  }

  if (transactionType === "EXCHANGE") {
    if (!input.desiredExchangeInfo || input.desiredExchangeInfo.trim().length < 2) {
      throw new AppError(
        "Desired item or category in return is required for EXCHANGE listings",
        400,
        { desiredExchangeInfo: "Desired exchange info is required" },
      );
    }
    return {
      price: null,
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: input.desiredExchangeInfo.trim(),
    };
  }

  // FREE
  return {
    price: null,
    pricePerDay: null,
    maxRentalDays: null,
    desiredExchangeInfo: null,
  };
};

export const listingsService = {
  async search(query, viewerUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const expandRadius = query.expandRadius ?? false;

    const viewerLat =
      query.lat !== undefined ? query.lat : (viewerUser?.latitude ?? null);
    const viewerLng =
      query.lng !== undefined ? query.lng : (viewerUser?.longitude ?? null);
    const hasLocation =
      typeof viewerLat === "number" && typeof viewerLng === "number";

    const radiusKm = query.radius ?? viewerUser?.searchRadiusKm ?? 5;

    const boundingBox =
      hasLocation && !expandRadius
        ? getBoundingBox(viewerLat, viewerLng, radiusKm)
        : null;

    const candidates = await listingsRepository.searchActive({
      q: query.q,
      category: query.category,
      condition: query.condition,
      type: query.type,
      minPrice: query.minPrice,
      maxPrice: query.maxPrice,
      boundingBox,
    });

    let results = candidates.map((item) => {
      const distanceKm = hasLocation
        ? calculateHaversineDistanceKm(
            viewerLat,
            viewerLng,
            item.latitude,
            item.longitude,
          )
        : null;
      return { item, distanceKm };
    });

    if (hasLocation) {
      if (!expandRadius) {
        results = results.filter((entry) => entry.distanceKm <= radiusKm);
      }
      results.sort((a, b) => a.distanceKm - b.distanceKm);
    }

    const total = results.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const paginated = results.slice(start, start + limit).map(({ item }) =>
      toListingDto(item, {
        viewerLat,
        viewerLng,
        includeExactCoordinates: false,
      }),
    );

    return {
      listings: paginated,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
      searchContext: {
        hasLocation,
        radiusKm,
        expandRadius,
      },
    };
  },

  async getMyListings(user, query) {
    const listings = await listingsRepository.findByOwner(user.id, {
      status: query.status,
    });

    return listings.map((item) =>
      toListingDto(item, {
        viewerLat: user.latitude,
        viewerLng: user.longitude,
        includeExactCoordinates: true,
      }),
    );
  },

  async getById(id, viewerUser) {
    const listing = await listingsRepository.findById(id);
    if (!listing) {
      throw new AppError("Listing not found", 404);
    }

    const isOwner = viewerUser?.id === listing.ownerId;
    const isStaff =
      viewerUser?.role === "ADMIN" || viewerUser?.role === "OPERATOR";

    if (listing.status === "REMOVED_BY_MOD" && !isOwner && !isStaff) {
      throw new AppError("Listing not found", 404);
    }

    return toListingDto(listing, {
      viewerLat: viewerUser?.latitude ?? null,
      viewerLng: viewerUser?.longitude ?? null,
      includeExactCoordinates: isOwner || isStaff,
    });
  },

  async create(user, payload, uploadedFiles = []) {
    const category = await listingsRepository.findActiveCategoryById(
      payload.categoryId,
    );
    if (!category) {
      throw new AppError("Selected category does not exist or is inactive", 400, {
        categoryId: "Invalid or inactive category",
      });
    }

    const hasExplicitCoords =
      payload.latitude !== undefined && payload.longitude !== undefined;
    const latitude = hasExplicitCoords ? payload.latitude : user.latitude;
    const longitude = hasExplicitCoords ? payload.longitude : user.longitude;

    let areaName = payload.areaName;
    if (!areaName && hasExplicitCoords) {
      areaName = await reverseGeocodeAreaName(latitude, longitude);
    }
    if (!areaName) {
      areaName = user.areaName;
    }
    if (
      !areaName &&
      latitude !== null &&
      latitude !== undefined &&
      longitude !== null &&
      longitude !== undefined
    ) {
      areaName = await reverseGeocodeAreaName(latitude, longitude);
    }

    if (
      latitude === null ||
      latitude === undefined ||
      longitude === null ||
      longitude === undefined ||
      !areaName
    ) {
      throw new AppError(
        "Listing location (latitude, longitude, areaName) is required. Provide them or configure your profile location first.",
        400,
      );
    }

    const uploadedUrls = await storageService.uploadFiles(uploadedFiles);
    const allImageUrls = [...uploadedUrls, ...(payload.imageUrls ?? [])];

    if (allImageUrls.length === 0) {
      throw new AppError("At least 1 listing photo is required", 400, {
        images: "Upload at least 1 photo",
      });
    }

    if (allImageUrls.length > 5) {
      throw new AppError("A listing can have at most 5 photos", 400, {
        images: "Maximum 5 photos allowed",
      });
    }

    const typeFields = normalizeTypeFields(payload.transactionType, payload);

    const listing = await listingsRepository.createWithImages(
      {
        ownerId: user.id,
        categoryId: payload.categoryId,
        title: payload.title,
        description: payload.description,
        condition: payload.condition,
        transactionType: payload.transactionType,
        status: "ACTIVE",
        latitude,
        longitude,
        areaName,
        ...typeFields,
      },
      allImageUrls,
    );

    return toListingDto(listing, {
      viewerLat: user.latitude,
      viewerLng: user.longitude,
      includeExactCoordinates: true,
    });
  },

  async update(id, user, payload, uploadedFiles = []) {
    const existing = await listingsRepository.findById(id);
    if (!existing) {
      throw new AppError("Listing not found", 404);
    }

    if (existing.ownerId !== user.id) {
      throw new AppError("You do not have permission to edit this listing", 403);
    }

    if (existing.status === "REMOVED_BY_MOD") {
      throw new AppError(
        "This listing was removed by moderation and cannot be edited",
        403,
      );
    }

    if (existing.status === "RESERVED") {
      throw new AppError(
        "Cannot edit a listing while it is reserved for an active transaction",
        409,
      );
    }

    if (payload.categoryId) {
      const category = await listingsRepository.findActiveCategoryById(
        payload.categoryId,
      );
      if (!category) {
        throw new AppError(
          "Selected category does not exist or is inactive",
          400,
          { categoryId: "Invalid or inactive category" },
        );
      }
    }

    const nextTransactionType =
      payload.transactionType ?? existing.transactionType;

    const mergedTypeInput = {
      price:
        payload.price !== undefined
          ? payload.price
          : existing.price !== null
            ? Number(existing.price)
            : undefined,
      pricePerDay:
        payload.pricePerDay !== undefined
          ? payload.pricePerDay
          : existing.pricePerDay !== null
            ? Number(existing.pricePerDay)
            : undefined,
      maxRentalDays:
        payload.maxRentalDays !== undefined
          ? payload.maxRentalDays
          : existing.maxRentalDays,
      desiredExchangeInfo:
        payload.desiredExchangeInfo !== undefined
          ? payload.desiredExchangeInfo
          : existing.desiredExchangeInfo,
    };

    const typeFields = normalizeTypeFields(nextTransactionType, mergedTypeInput);

    const uploadedUrls = await storageService.uploadFiles(uploadedFiles);
    const newImageUrls = [...uploadedUrls, ...(payload.imageUrls ?? [])];
    const replaceImages = payload.replaceImages ?? false;

    let resolvedUpdateAreaName = payload.areaName;
    if (
      resolvedUpdateAreaName === undefined &&
      payload.latitude !== undefined &&
      payload.longitude !== undefined
    ) {
      const geocoded = await reverseGeocodeAreaName(
        payload.latitude,
        payload.longitude,
      );
      if (geocoded) {
        resolvedUpdateAreaName = geocoded;
      }
    }

    const updateData = {
      ...(payload.title !== undefined ? { title: payload.title } : {}),
      ...(payload.description !== undefined
        ? { description: payload.description }
        : {}),
      ...(payload.categoryId !== undefined
        ? { categoryId: payload.categoryId }
        : {}),
      ...(payload.condition !== undefined
        ? { condition: payload.condition }
        : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.latitude !== undefined ? { latitude: payload.latitude } : {}),
      ...(payload.longitude !== undefined
        ? { longitude: payload.longitude }
        : {}),
      ...(resolvedUpdateAreaName !== undefined
        ? { areaName: resolvedUpdateAreaName }
        : {}),
      transactionType: nextTransactionType,
      ...typeFields,
    };

    const updated = await listingsRepository.updateWithImages(id, updateData, {
      newImageUrls,
      replaceImages,
      actorId: user.id,
      listingTitle: payload.title ?? existing.title,
    });

    if (replaceImages && newImageUrls.length > 0) {
      await Promise.all(
        existing.images.map((img) => storageService.deleteFile(img.imageUrl)),
      );
    }

    return toListingDto(updated, {
      viewerLat: user.latitude,
      viewerLng: user.longitude,
      includeExactCoordinates: true,
    });
  },

  async remove(id, user) {
    const existing = await listingsRepository.findById(id);
    if (!existing) {
      throw new AppError("Listing not found", 404);
    }

    if (existing.ownerId !== user.id) {
      throw new AppError(
        "You do not have permission to delete this listing",
        403,
      );
    }

    if (existing.status === "RESERVED") {
      throw new AppError(
        "Cannot delete a listing while it is reserved for an active transaction",
        409,
      );
    }

    return listingsRepository.softDelete(id, {
      actorId: user.id,
      listingTitle: existing.title,
    });
  },
};
