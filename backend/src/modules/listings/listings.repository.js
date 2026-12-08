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

  async rejectPendingRequestsTx(
    tx,
    { listingId, listingTitle, actorId, reason },
  ) {
    const pending = await tx.transaction.findMany({
      where: {
        listingId,
        status: "REQUESTED",
      },
      select: {
        id: true,
        requesterId: true,
        offeredListingId: true,
      },
    });

    if (pending.length === 0) return;

    const now = new Date();
    for (const reqTx of pending) {
      await tx.transaction.update({
        where: { id: reqTx.id },
        data: {
          status: "REJECTED",
          rejectionReason: reason,
          roomClosedAt: now,
        },
      });

      await tx.transactionAuditLog.create({
        data: {
          transactionId: reqTx.id,
          triggeringUserId: actorId ?? null,
          previousStatus: "REQUESTED",
          newStatus: "REJECTED",
          note: reason,
        },
      });

      if (reqTx.offeredListingId) {
        await tx.listing.update({
          where: { id: reqTx.offeredListingId },
          data: { status: "ACTIVE" },
        });
      }

      await tx.notification.create({
        data: {
          userId: reqTx.requesterId,
          type: "REQUEST_REJECTED",
          title: "Request Closed",
          body: `Your request for "${listingTitle}" was closed because the listing is no longer available.`,
          relatedTransactionId: reqTx.id,
        },
      });
    }
  },

  updateWithImages(
    id,
    listingData,
    { newImageUrls = [], replaceImages = false, actorId, listingTitle } = {},
  ) {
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

      const updated = await tx.listing.update({
        where: { id },
        data: listingData,
        include: listingInclude,
      });

      if (
        listingData.status === "ARCHIVED" ||
        listingData.status === "UNAVAILABLE"
      ) {
        await listingsRepository.rejectPendingRequestsTx(tx, {
          listingId: id,
          listingTitle: listingTitle ?? updated.title,
          actorId,
          reason:
            listingData.status === "ARCHIVED"
              ? "Listing was archived by the owner"
              : "Listing was marked unavailable by the owner",
        });
      }

      return updated;
    });
  },

  softDelete(id, { actorId, listingTitle } = {}) {
    return prisma.$transaction(async (tx) => {
      const deleted = await tx.listing.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          status: "ARCHIVED",
        },
        select: {
          id: true,
          title: true,
          status: true,
          deletedAt: true,
        },
      });

      await listingsRepository.rejectPendingRequestsTx(tx, {
        listingId: id,
        listingTitle: listingTitle ?? deleted.title,
        actorId,
        reason: "Listing was deleted by the owner",
      });

      return {
        id: deleted.id,
        status: deleted.status,
        deletedAt: deleted.deletedAt,
      };
    });
  },
};
