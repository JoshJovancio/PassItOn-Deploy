import { z } from "zod";
import { validateBody, validateParams } from "../../utils/validate.js";

const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const createCategorySchema = z
  .object({
    name: z
      .string({ error: "Category name is required" })
      .trim()
      .min(2, "Category name must be at least 2 characters")
      .max(60, "Category name must be at most 60 characters"),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens")
      .max(80)
      .optional(),
  })
  .strict();

const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Category name must be at least 2 characters")
      .max(60, "Category name must be at most 60 characters")
      .optional(),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(slugRegex, "Slug must be lowercase alphanumeric with hyphens")
      .max(80)
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.name !== undefined ||
      data.slug !== undefined ||
      data.isActive !== undefined,
    { message: "At least one field (name, slug, isActive) is required" },
  );

const categoryIdParamSchema = z
  .object({
    id: z.string().uuid("Category ID must be a valid UUID"),
  })
  .strict();

export const validateCreateCategory = validateBody(createCategorySchema);
export const validateUpdateCategory = validateBody(updateCategorySchema);
export const validateCategoryIdParam = validateParams(categoryIdParamSchema);
