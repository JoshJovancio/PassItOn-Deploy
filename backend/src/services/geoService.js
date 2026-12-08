import { env } from "../config/env.js";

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

/**
 * Extract ONLY an approximate area name (sublocality / locality / regency / province)
 * from Google Maps Geocoding results — never street numbers or exact street addresses.
 */
export const extractApproximateAreaFromGeocodeResults = (results = []) => {
  if (!Array.isArray(results) || results.length === 0) return null;

  const preferredTypes = [
    "sublocality_level_1",
    "sublocality",
    "locality",
    "administrative_area_level_2",
    "administrative_area_level_1",
  ];

  const collected = [];
  for (const result of results) {
    const components = result?.address_components ?? [];
    for (const type of preferredTypes) {
      const match = components.find((c) => c.types?.includes(type));
      if (match?.long_name && !collected.includes(match.long_name)) {
        collected.push(match.long_name);
      }
      if (collected.length >= 2) break;
    }
    if (collected.length >= 2) break;
  }

  return collected.length > 0 ? collected.join(", ") : null;
};

/**
 * Extract ONLY an approximate area name (suburb / neighbourhood / district / city)
 * from OpenStreetMap Nominatim reverse-geocode response — never exact street addresses.
 */
export const extractApproximateAreaFromNominatim = (data) => {
  const addr = data?.address;
  if (!addr || typeof addr !== "object") return null;

  const primary =
    addr.suburb ||
    addr.neighbourhood ||
    addr.village ||
    addr.city_district ||
    addr.town ||
    addr.hamlet;
  const secondary =
    addr.city || addr.county || addr.municipality || addr.state_district || addr.state;

  const parts = [];
  if (primary) parts.push(primary);
  if (secondary && secondary !== primary) parts.push(secondary);

  return parts.length > 0 ? parts.join(", ") : null;
};

/**
 * Reverse-geocode coordinates into an approximate public area name via Google Maps Platform,
 * with a privacy-safe OpenStreetMap Nominatim (zoom=14) fallback when Google Maps key is unset.
 * Returns null gracefully in test mode or if both lookups fail.
 */
export const reverseGeocodeAreaName = async (latitude, longitude) => {
  if (env.NODE_ENV === "test") {
    return null;
  }

  if (env.GOOGLE_MAPS_API_KEY) {
    try {
      const params = new URLSearchParams({
        latlng: `${latitude},${longitude}`,
        key: env.GOOGLE_MAPS_API_KEY,
        result_type:
          "sublocality|locality|administrative_area_level_2|administrative_area_level_1",
      });

      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`,
        { signal: AbortSignal.timeout(3000) },
      );

      if (response.ok) {
        const data = await response.json();
        if (data.status === "OK") {
          const area = extractApproximateAreaFromGeocodeResults(data.results);
          if (area) return area;
        }
      }
    } catch {
      // Fall through to Nominatim fallback
    }
  }

  try {
    const params = new URLSearchParams({
      format: "jsonv2",
      lat: String(latitude),
      lon: String(longitude),
      zoom: "14",
      addressdetails: "1",
    });

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      {
        headers: {
          "User-Agent": "PassItOn-LocalMarketplace/1.0",
          "Accept-Language": "en,id",
        },
        signal: AbortSignal.timeout(4000),
      },
    );

    if (!response.ok) return null;
    const data = await response.json();
    return extractApproximateAreaFromNominatim(data);
  } catch {
    return null;
  }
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
