import {
  calculateHaversineDistanceKm,
  getBoundingBox,
  toListingDto,
} from "../../src/services/geoService.js";

describe("geoService unit tests", () => {
  test("calculates 0 km for identical coordinates", () => {
    const dist = calculateHaversineDistanceKm(
      -7.7713,
      110.3775,
      -7.7713,
      110.3775,
    );
    expect(dist).toBe(0);
  });

  test("calculates accurate distance between UGM and Malioboro (~2.8 km)", () => {
    const dist = calculateHaversineDistanceKm(
      -7.7713,
      110.3775,
      -7.7926,
      110.3658,
    );
    expect(dist).toBeGreaterThan(2.4);
    expect(dist).toBeLessThan(3.2);
  });

  test("bounding box contains points within the given radius", () => {
    const box = getBoundingBox(-7.7713, 110.3775, 5);
    expect(-7.7926).toBeGreaterThanOrEqual(box.minLat);
    expect(-7.7926).toBeLessThanOrEqual(box.maxLat);
    expect(110.3658).toBeGreaterThanOrEqual(box.minLng);
    expect(110.3658).toBeLessThanOrEqual(box.maxLng);
  });

  test("toListingDto strips raw coordinates for public viewers", () => {
    const mockListing = {
      id: "00000000-0000-0000-0000-000000000001",
      ownerId: "00000000-0000-0000-0000-000000000002",
      categoryId: "00000000-0000-0000-0000-000000000003",
      title: "Desk Lamp",
      description: "Warm LED lamp",
      condition: "LIKE_NEW",
      transactionType: "SALE",
      status: "ACTIVE",
      price: "150000.00",
      pricePerDay: null,
      maxRentalDays: null,
      desiredExchangeInfo: null,
      latitude: -7.7713,
      longitude: 110.3775,
      areaName: "Bulaksumur, Yogyakarta",
      createdAt: new Date(),
      updatedAt: new Date(),
      images: [
        { id: "img-2", imageUrl: "/uploads/2.jpg", displayOrder: 1 },
        { id: "img-1", imageUrl: "/uploads/1.jpg", displayOrder: 0 },
      ],
    };

    const publicDto = toListingDto(mockListing, {
      viewerLat: -7.7926,
      viewerLng: 110.3658,
      includeExactCoordinates: false,
    });

    expect(publicDto.latitude).toBeUndefined();
    expect(publicDto.longitude).toBeUndefined();
    expect(publicDto.areaName).toBe("Bulaksumur, Yogyakarta");
    expect(publicDto.distanceKm).toBeGreaterThan(2.4);
    expect(publicDto.price).toBe(150000);
    expect(publicDto.images[0].displayOrder).toBe(0);

    const ownerDto = toListingDto(mockListing, {
      includeExactCoordinates: true,
    });
    expect(ownerDto.latitude).toBe(-7.7713);
    expect(ownerDto.longitude).toBe(110.3775);
  });
});
