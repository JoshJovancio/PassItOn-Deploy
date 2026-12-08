import { prisma } from "../../config/db.js";

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

export const categoriesRepository = {
  findAll({ includeInactive = false } = {}) {
    return prisma.category.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { name: "asc" },
      select: categorySelect,
    });
  },

  findById(id) {
    return prisma.category.findUnique({
      where: { id },
      select: categorySelect,
    });
  },

  findByNameOrSlug({ name, slug, excludeId }) {
    const orConditions = [];
    if (name) {
      orConditions.push({ name: { equals: name, mode: "insensitive" } });
    }
    if (slug) {
      orConditions.push({ slug });
    }
    if (orConditions.length === 0) {
      return Promise.resolve(null);
    }

    return prisma.category.findFirst({
      where: {
        OR: orConditions,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: categorySelect,
    });
  },

  createWithAudit({ name, slug, adminId }) {
    return prisma.$transaction(async (tx) => {
      const category = await tx.category.create({
        data: { name, slug, isActive: true },
        select: categorySelect,
      });

      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: "CREATE_CATEGORY",
          targetType: "Category",
          targetId: category.id,
          metadata: { name, slug },
        },
      });

      return category;
    });
  },

  updateWithAudit({ id, data, adminId }) {
    return prisma.$transaction(async (tx) => {
      const category = await tx.category.update({
        where: { id },
        data,
        select: categorySelect,
      });

      await tx.adminAuditLog.create({
        data: {
          adminId,
          action: "UPDATE_CATEGORY",
          targetType: "Category",
          targetId: category.id,
          metadata: data,
        },
      });

      return category;
    });
  },
};
