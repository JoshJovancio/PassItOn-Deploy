import { jest } from "@jest/globals";
import { extractApproximateAreaFromGeocodeResults } from "../../src/services/geoService.js";
import {
  buildOtpEmailPayload,
  emailService,
  sendViaResendApi,
} from "../../src/services/emailService.js";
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

  test("sendViaResendApi posts expected Bearer header and JSON payload to Resend HTTPS API", async () => {
    const originalFetch = global.fetch;
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: "re_mock_msg_123" }),
    });
    global.fetch = mockFetch;

    try {
      const payload = buildOtpEmailPayload({
        to: "user@example.com",
        fullName: "Jane Doe",
        code: "654321",
        expiresInMinutes: 10,
      });

      const res = await sendViaResendApi(payload, "re_test_key");

      expect(res).toEqual({
        delivered: true,
        mode: "resend",
        messageId: "re_mock_msg_123",
      });
      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toBe("https://api.resend.com/emails");
      expect(options.method).toBe("POST");
      expect(options.headers.Authorization).toBe("Bearer re_test_key");
      const sentBody = JSON.parse(options.body);
      expect(sentBody.to).toEqual(["user@example.com"]);
      expect(sentBody.text).toContain("654321");
      expect(sentBody.html).toContain("654321");
    } finally {
      global.fetch = originalFetch;
    }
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
