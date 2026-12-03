const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Calculate great-circle distance between two coordinates in kilometers using Haversine formula.
 */
export const calculateHaversineDistanceKm = (lat1, lon1, lat2, lon2) => {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const radLat1 = toRadians(lat1);
  const radLat2 = toRadians(lat2);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
};

/**
 * Compute an approximate lat/lng bounding box for fast SQL index pre-filtering.
 */
export const getBoundingBox = (lat, lon, radiusKm) => {
  const latDelta = radiusKm / 111.32;
  const cosLat = Math.max(Math.cos(toRadians(lat)), 0.01);
  const lonDelta = radiusKm / (111.32 * cosLat);

  return {
    minLat: Math.max(-90, lat - latDelta),
    maxLat: Math.min(90, lat + latDelta),
    minLng: Math.max(-180, lon - lonDelta),
    maxLng: Math.min(180, lon + lonDelta),
  };
};

const toNumberOrNull = (val) => {
  if (val === null || val === undefined) {
    return null;
  }
  return Number(val);
};

/**
 * Format a Listing record into an API DTO, stripping raw coordinates from non-owners
 * to satisfy PassItOn's location privacy requirement.
 */
export const toListingDto = (
  listing,
  { viewerLat = null, viewerLng = null, includeExactCoordinates = false } = {},
) => {
  const hasViewerCoords =
    typeof viewerLat === "number" &&
    typeof viewerLng === "number" &&
    !Number.isNaN(viewerLat) &&
    !Number.isNaN(viewerLng);

  const distanceKm = hasViewerCoords
    ? calculateHaversineDistanceKm(
        viewerLat,
        viewerLng,
        listing.latitude,
        listing.longitude,
      )
    : null;

  const dto = {
    id: listing.id,
    ownerId: listing.ownerId,
    categoryId: listing.categoryId,
    title: listing.title,
    description: listing.description,
    condition: listing.condition,
    transactionType: listing.transactionType,
    status: listing.status,
    price: toNumberOrNull(listing.price),
    pricePerDay: toNumberOrNull(listing.pricePerDay),
    maxRentalDays: listing.maxRentalDays,
    desiredExchangeInfo: listing.desiredExchangeInfo,
    areaName: listing.areaName,
    distanceKm,
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
    ...(listing.category ? { category: listing.category } : {}),
    ...(listing.owner
      ? {
          owner: {
            id: listing.owner.id,
            fullName: listing.owner.fullName,
            areaName: listing.owner.areaName,
            isVerified: listing.owner.isVerified,
          },
        }
      : {}),
    ...(listing.images
      ? {
          images: listing.images
            .slice()
            .sort((a, b) => a.displayOrder - b.displayOrder)
            .map((img) => ({
              id: img.id,
              imageUrl: img.imageUrl,
              displayOrder: img.displayOrder,
            })),
        }
      : {}),
  };

  if (includeExactCoordinates) {
    dto.latitude = listing.latitude;
    dto.longitude = listing.longitude;
  }

  return dto;
};
