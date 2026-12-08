import { z } from "zod";
import { validateBody } from "../../utils/validate.js";

const updateProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must contain at least 2 characters")
      .max(100, "Full name must contain at most 100 characters")
      .optional(),
    phoneNumber: z
      .string()
      .trim()
      .min(8, "Phone number must be at least 8 characters")
      .max(20, "Phone number must be at most 20 characters")
      .regex(/^[+\d][\d\s\-()]{7,19}$/, "Phone number format is invalid")
      .optional(),
    email: z
      .string()
      .trim()
      .email("Email must be valid")
      .max(254)
      .transform((value) => value.toLowerCase())
      .optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.fullName !== undefined ||
      data.phoneNumber !== undefined ||
      data.email !== undefined,
    { message: "At least one field (fullName, phoneNumber, email) is required" },
  );

const updateLocationSchema = z
  .object({
    latitude: z
      .number({ error: "Latitude is required and must be a number" })
      .min(-90, "Latitude must be between -90 and 90")
      .max(90, "Latitude must be between -90 and 90"),
    longitude: z
      .number({ error: "Longitude is required and must be a number" })
      .min(-180, "Longitude must be between -180 and 180")
      .max(180, "Longitude must be between -180 and 180"),
    areaName: z
      .string()
      .trim()
      .min(2, "Area name must contain at least 2 characters")
      .max(120, "Area name must contain at most 120 characters")
      .optional(),
    searchRadiusKm: z
      .number({ error: "Search radius must be an integer" })
      .int("Search radius must be a whole number")
      .min(1, "Search radius must be at least 1 km")
      .max(25, "Search radius cannot exceed 25 km")
      .optional(),
  })
  .strict();

export const validateUpdateProfile = validateBody(updateProfileSchema);
export const validateUpdateLocation = validateBody(updateLocationSchema);
