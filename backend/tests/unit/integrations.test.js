import { extractApproximateAreaFromGeocodeResults } from "../../src/services/geoService.js";
import { emailService } from "../../src/services/emailService.js";
import { storageService } from "../../src/services/storageService.js";

describe("Phase 7 external integration adapters (test-safe mode)", () => {
  test("extractApproximateAreaFromGeocodeResults strips exact street numbers/routes and returns approximate area", () => {
    const googleMockResults = [
      {
        address_components: [
          { long_name: "42", types: ["street_number"] },
          { long_name: "Jl. Kaliurang", types: ["route"] },
          {
            long_name: "Caturtunggal",
            types: ["sublocality_level_1", "sublocality", "political"],
          },
          {
            long_name: "Sleman Regency",
            types: ["administrative_area_level_2", "political"],
          },
          {
            long_name: "Special Region of Yogyakarta",
            types: ["administrative_area_level_1", "political"],
          },
        ],
      },
    ];

    const area = extractApproximateAreaFromGeocodeResults(googleMockResults);
    expect(area).toBe("Caturtunggal, Sleman Regency");
    expect(area).not.toContain("42");
    expect(area).not.toContain("Kaliurang");
  });

  test("emailService uses safe console mode under NODE_ENV=test", async () => {
    expect(emailService.getMode()).toBe("console");
    const result = await emailService.sendOtpEmail({
      to: "unit@passiton.test",
      fullName: "Unit User",
      code: "123456",
      expiresInMinutes: 10,
    });
    expect(result.mode).toBe("console");
    expect(result.delivered).toBe(false);
  });

  test("storageService uses local driver under NODE_ENV=test and cleans up files", async () => {
    expect(storageService.getDriver()).toBe("local");
    const url = await storageService.uploadFile({
      originalname: "test.png",
      mimetype: "image/png",
      buffer: Buffer.from("fake-image-bytes"),
    });
    expect(url).toMatch(/^\/uploads\/listings\/.+\.png$/);
    await storageService.deleteFile(url);
  });
});
