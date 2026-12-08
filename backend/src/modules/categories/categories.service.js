import { categoriesRepository } from "./categories.repository.js";
import { AppError } from "../../utils/AppError.js";

const toSlug = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const categoriesService = {
  list({ includeInactive = false } = {}) {
    return categoriesRepository.findAll({ includeInactive });
  },

  async create({ name, slug }, adminId) {
    const resolvedSlug = slug || toSlug(name);

    if (!resolvedSlug) {
      throw new AppError("Unable to derive a valid slug from category name", 400);
    }

    const existing = await categoriesRepository.findByNameOrSlug({
      name,
      slug: resolvedSlug,
    });

    if (existing) {
      throw new AppError(
        "A category with this name or slug already exists",
        409,
      );
    }

    return categoriesRepository.createWithAudit({
      name,
      slug: resolvedSlug,
      adminId,
    });
  },

  async update(id, payload, adminId) {
    const existing = await categoriesRepository.findById(id);
    if (!existing) {
      throw new AppError("Category not found", 404);
    }

    if (payload.name || payload.slug) {
      const conflict = await categoriesRepository.findByNameOrSlug({
        name: payload.name,
        slug: payload.slug,
        excludeId: id,
      });

      if (conflict) {
        throw new AppError(
          "Another category with this name or slug already exists",
          409,
        );
      }
    }

    return categoriesRepository.updateWithAudit({
      id,
      data: payload,
      adminId,
    });
  },
};
