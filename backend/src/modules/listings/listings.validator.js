import { z } from "zod";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../utils/validate.js";

const itemConditionEnum = z.enum(["NEW", "LIKE_NEW", "USED_FAIR"]);
const transactionTypeEnum = z.enum(["SALE", "RENT", "EXCHANGE", "FREE"]);
const ownerEditableStatusEnum = z.enum(["ACTIVE", "UNAVAILABLE", "ARCHIVED"]);
const listingStatusEnum = z.enum([
  "ACTIVE",
  "RESERVED",
  "UNAVAILABLE",
  "ARCHIVED",
  "REMOVED_BY_MOD",
]);

const optionalCoercedNumber = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return Number(val);
}, z.number().finite().optional());

const optionalCoercedInt = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return Number(val);
}, z.number().int().optional());

const optionalBoolean = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return val;
}, z.boolean().optional());

const imageUrlsField = z
  .preprocess((val) => {
    if (val === undefined || val === null || val === "") return undefined;
    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        return [val];
      }
    }
    return val;
  }, z.array(z.string().trim().min(1).max(1000)).max(5).optional());

const createListingSchema = z
  .object({
    title: z
      .string({ error: "Item title is required" })
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(80, "Title must be at most 80 characters"),
    description: z
      .string({ error: "Description is required" })
      .trim()
      .min(5, "Description must be at least 5 characters")
      .max(2000, "Description must be at most 2000 characters"),
    categoryId: z
      .string({ error: "Category is required" })
      .uuid("Category ID must be a valid UUID"),
    condition: itemConditionEnum,
    transactionType: transactionTypeEnum,
    price: optionalCoercedNumber,
    pricePerDay: optionalCoercedNumber,
    maxRentalDays: optionalCoercedInt,
    desiredExchangeInfo: z.string().trim().max(1000).optional(),
    latitude: optionalCoercedNumber,
    longitude: optionalCoercedNumber,
    areaName: z.string().trim().min(2).max(120).optional(),
    imageUrls: imageUrlsField,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.latitude !== undefined &&
      (data.latitude < -90 || data.latitude > 90)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["latitude"],
        message: "Latitude must be between -90 and 90",
      });
    }
    if (
      data.longitude !== undefined &&
      (data.longitude < -180 || data.longitude > 180)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["longitude"],
        message: "Longitude must be between -180 and 180",
      });
    }

    if (data.transactionType === "SALE") {
      if (data.price === undefined || data.price < 0) {
        ctx.addIssue({
          code: "custom",
          path: ["price"],
          message: "Price (>= 0) is required for SALE listings",
        });
      }
    } else if (data.transactionType === "RENT") {
      if (data.pricePerDay === undefined || data.pricePerDay <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["pricePerDay"],
          message: "Price per day (> 0) is required for RENT listings",
        });
      }
      if (data.maxRentalDays === undefined || data.maxRentalDays < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["maxRentalDays"],
          message: "Maximum rental days (>= 1) is required for RENT listings",
        });
      }
    } else if (data.transactionType === "EXCHANGE") {
      if (!data.desiredExchangeInfo || data.desiredExchangeInfo.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["desiredExchangeInfo"],
          message:
            "Desired item or category in return is required for EXCHANGE listings",
        });
      }
    }
  });

const updateListingSchema = z
  .object({
    title: z.string().trim().min(3).max(80).optional(),
    description: z.string().trim().min(5).max(2000).optional(),
    categoryId: z.string().uuid("Category ID must be a valid UUID").optional(),
    condition: itemConditionEnum.optional(),
    transactionType: transactionTypeEnum.optional(),
    status: ownerEditableStatusEnum.optional(),
    price: optionalCoercedNumber,
    pricePerDay: optionalCoercedNumber,
    maxRentalDays: optionalCoercedInt,
    desiredExchangeInfo: z.string().trim().max(1000).optional(),
    latitude: optionalCoercedNumber,
    longitude: optionalCoercedNumber,
    areaName: z.string().trim().min(2).max(120).optional(),
    imageUrls: imageUrlsField,
    replaceImages: optionalBoolean,
  })
  .strict();

const searchListingsQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: z.string().trim().max(80).optional(),
    condition: itemConditionEnum.optional(),
    type: transactionTypeEnum.optional(),
    minPrice: optionalCoercedNumber,
    maxPrice: optionalCoercedNumber,
    lat: optionalCoercedNumber,
    lng: optionalCoercedNumber,
    radius: optionalCoercedNumber,
    expandRadius: optionalBoolean,
    page: optionalCoercedInt,
    limit: optionalCoercedInt,
  })
  .superRefine((q, ctx) => {
    if (q.lat !== undefined && (q.lat < -90 || q.lat > 90)) {
      ctx.addIssue({
        code: "custom",
        path: ["lat"],
        message: "lat must be between -90 and 90",
      });
    }
    if (q.lng !== undefined && (q.lng < -180 || q.lng > 180)) {
      ctx.addIssue({
        code: "custom",
        path: ["lng"],
        message: "lng must be between -180 and 180",
      });
    }
    if (q.radius !== undefined && (q.radius <= 0 || q.radius > 100)) {
      ctx.addIssue({
        code: "custom",
        path: ["radius"],
        message: "radius must be between 0 and 100 km",
      });
    }
    if (q.page !== undefined && q.page < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["page"],
        message: "page must be >= 1",
      });
    }
    if (q.limit !== undefined && (q.limit < 1 || q.limit > 50)) {
      ctx.addIssue({
        code: "custom",
        path: ["limit"],
        message: "limit must be between 1 and 50",
      });
    }
  });

const myListingsQuerySchema = z.object({
  status: listingStatusEnum.optional(),
});

const listingIdParamSchema = z
  .object({
    id: z.string().uuid("Listing ID must be a valid UUID"),
  })
  .strict();

export const validateCreateListing = validateBody(createListingSchema);
export const validateUpdateListing = validateBody(updateListingSchema);
export const validateSearchListingsQuery = validateQuery(
  searchListingsQuerySchema,
);
export const validateMyListingsQuery = validateQuery(myListingsQuerySchema);
export const validateListingIdParam = validateParams(listingIdParamSchema);
