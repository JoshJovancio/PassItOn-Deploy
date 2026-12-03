import { prisma } from "../../config/db.js";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const listingInclude = {
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  owner: {
    select: {
      id: true,
      fullName: true,
      areaName: true,
      isVerified: true,
    },
  },
  images: {
    orderBy: { displayOrder: "asc" },
    select: {
      id: true,
      imageUrl: true,
      displayOrder: true,
    },
  },
};

export const listingsRepository = {
  findActiveCategoryById(categoryId) {
    return prisma.category.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true, name: true, slug: true },
    });
  },

  findById(id) {
    return prisma.listing.findFirst({
      where: {
        id,
        deletedAt: null,
      },
      include: listingInclude,
    });
  },

  findByOwner(ownerId, { status } = {}) {
    return prisma.listing.findMany({
      where: {
        ownerId,
        deletedAt: null,
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: "desc" },
      include: listingInclude,
    });
  },

  searchActive({
    q,
    category,
    condition,
    type,
    minPrice,
    maxPrice,
    boundingBox,
  }) {
    const andFilters = [{ status: "ACTIVE" }, { deletedAt: null }];

    if (q) {
      andFilters.push({
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      });
    }

    if (category) {
      if (UUID_REGEX.test(category)) {
        andFilters.push({ categoryId: category });
      } else {
        andFilters.push({ category: { slug: category.toLowerCase() } });
      }
    }

    if (condition) {
      andFilters.push({ condition });
    }

    if (type) {
      andFilters.push({ transactionType: type });
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceRange = {
        ...(minPrice !== undefined ? { gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
      };
      if (type === "RENT") {
        andFilters.push({ pricePerDay: priceRange });
      } else if (type === "SALE") {
        andFilters.push({ price: priceRange });
      } else {
        andFilters.push({
          OR: [{ price: priceRange }, { pricePerDay: priceRange }],
        });
      }
    }

    if (boundingBox) {
      andFilters.push({
        latitude: { gte: boundingBox.minLat, lte: boundingBox.maxLat },
        longitude: { gte: boundingBox.minLng, lte: boundingBox.maxLng },
      });
    }

    return prisma.listing.findMany({
      where: { AND: andFilters },
      orderBy: { createdAt: "desc" },
      include: listingInclude,
    });
  },

  createWithImages(listingData, imageUrls) {
    return prisma.listing.create({
      data: {
        ...listingData,
        images: {
          create: imageUrls.map((imageUrl, idx) => ({
            imageUrl,
            displayOrder: idx,
          })),
        },
      },
      include: listingInclude,
    });
  },

  updateWithImages(id, listingData, { newImageUrls = [], replaceImages = false }) {
    return prisma.$transaction(async (tx) => {
      if (replaceImages && newImageUrls.length > 0) {
        await tx.listingImage.deleteMany({ where: { listingId: id } });
      }

      if (newImageUrls.length > 0) {
        const existingCount = replaceImages
          ? 0
          : await tx.listingImage.count({ where: { listingId: id } });

        await tx.listingImage.createMany({
          data: newImageUrls.map((imageUrl, idx) => ({
            listingId: id,
            imageUrl,
            displayOrder: existingCount + idx,
          })),
        });
      }

      return tx.listing.update({
        where: { id },
        data: listingData,
        include: listingInclude,
      });
    });
  },

  softDelete(id) {
    return prisma.listing.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        status: "ARCHIVED",
      },
      select: {
        id: true,
        status: true,
        deletedAt: true,
      },
    });
  },
};
