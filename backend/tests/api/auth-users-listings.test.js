import request from "supertest";
import app from "../../src/app.js";
import { prisma, disconnectDB } from "../../src/config/db.js";
import { storageService } from "../../src/services/storageService.js";

const RUN_ID = Date.now();
const TEST_MEMBER_EMAIL = `jest.member.${RUN_ID}@passiton.test`;
const TEST_UNVERIFIED_EMAIL = `jest.unverified.${RUN_ID}@passiton.test`;
const TEST_CATEGORY_SLUG = `jest-cat-${RUN_ID}`;
const TEST_PASSWORD = "Password123";

// Minimal valid 1x1 PNG buffer for multipart upload tests
const TINY_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

describe("PassItOn Backend API — Phases 1–3 Integration Tests", () => {
  let memberToken;
  let unverifiedToken;
  let adminToken;
  let categoryId;
  let createdCategoryId;
  const createdListingIds = [];
  const uploadedUrlsToCleanup = [];
  const createdUserEmails = [TEST_MEMBER_EMAIL, TEST_UNVERIFIED_EMAIL];

  afterAll(async () => {
    try {
      if (createdListingIds.length > 0) {
        await prisma.listingImage.deleteMany({
          where: { listingId: { in: createdListingIds } },
        });
        await prisma.listing.deleteMany({
          where: { id: { in: createdListingIds } },
        });
      }

      if (createdCategoryId) {
        await prisma.adminAuditLog.deleteMany({
          where: { targetId: createdCategoryId },
        });
        await prisma.category.deleteMany({
          where: { id: createdCategoryId },
        });
      }

      await prisma.user.deleteMany({
        where: { email: { in: createdUserEmails } },
      });

      await Promise.all(
        uploadedUrlsToCleanup.map((url) => storageService.deleteFile(url)),
      );
    } finally {
      await disconnectDB();
    }
  });

  describe("Health & OpenAPI Docs", () => {
    test("GET /api/health returns 200 healthy", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe("ok");
    });

    test("GET /api-docs.json exposes OpenAPI paths", async () => {
      const res = await request(app).get("/api-docs.json");
      expect(res.status).toBe(200);
      expect(res.body.openapi).toBe("3.0.0");
      expect(res.body.paths["/api/v1/auth/register"]).toBeDefined();
      expect(res.body.paths["/api/v1/listings"]).toBeDefined();
      expect(res.body.paths["/api/v1/categories"]).toBeDefined();
    });
  });

  describe("Auth & OTP Flow (/api/v1/auth)", () => {
    test("rejects weak password without a number", async () => {
      const res = await request(app).post("/api/v1/auth/register").send({
        fullName: "Weak Pass",
        email: TEST_MEMBER_EMAIL,
        phoneNumber: "+628123456789",
        password: "OnlyLettersPassword",
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    test("registers new member with isVerified=false and generates 6-digit OTP", async () => {
      const res = await request(app).post("/api/v1/auth/register").send({
        fullName: "Jest Verified Member",
        email: TEST_MEMBER_EMAIL,
        phoneNumber: "+628123456789",
        password: TEST_PASSWORD,
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.isVerified).toBe(false);
      expect(res.body.data.user.role).toBe("MEMBER");
      expect(res.body.data.token).toBeTruthy();

      memberToken = res.body.data.token;
    });

    test("registers second user left unverified for verification gate tests", async () => {
      const res = await request(app).post("/api/v1/auth/register").send({
        fullName: "Jest Unverified Member",
        email: TEST_UNVERIFIED_EMAIL,
        phoneNumber: "+628123456780",
        password: TEST_PASSWORD,
      });
      expect(res.status).toBe(201);
      unverifiedToken = res.body.data.token;
    });

    test("rejects wrong OTP and increments attempts, then verifies with real OTP", async () => {
      const user = await prisma.user.findUnique({
        where: { email: TEST_MEMBER_EMAIL },
      });
      const otpRecord = await prisma.otpVerification.findFirst({
        where: { userId: user.id, usedAt: null },
        orderBy: { createdAt: "desc" },
      });
      expect(otpRecord).toBeTruthy();
      expect(otpRecord.code).toMatch(/^\d{6}$/);

      const wrongCode = otpRecord.code === "000000" ? "999999" : "000000";
      const wrongRes = await request(app)
        .post("/api/v1/auth/verify-otp")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({ code: wrongCode });
      expect(wrongRes.status).toBe(400);

      const okRes = await request(app)
        .post("/api/v1/auth/verify-otp")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({ code: otpRecord.code });
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.user.isVerified).toBe(true);
      memberToken = okRes.body.data.token;
    });

    test("logs in seeded admin and member accounts", async () => {
      const loginMember = await request(app).post("/api/v1/auth/login").send({
        email: TEST_MEMBER_EMAIL,
        password: TEST_PASSWORD,
      });
      expect(loginMember.status).toBe(200);

      const loginAdmin = await request(app).post("/api/v1/auth/login").send({
        email: "admin@gmail.com",
        password: "Password123",
      });
      expect(loginAdmin.status).toBe(200);
      expect(loginAdmin.body.data.user.role).toBe("ADMIN");
      adminToken = loginAdmin.body.data.token;
    });
  });

  describe("Users & Profile (/api/v1/users)", () => {
    test("updates profile info and geofenced location radius (1-25 km)", async () => {
      const badRadius = await request(app)
        .patch("/api/v1/users/profile/location")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({
          latitude: -7.7713,
          longitude: 110.3775,
          areaName: "Bulaksumur, Yogyakarta",
          searchRadiusKm: 50,
        });
      expect(badRadius.status).toBe(400);

      const okLoc = await request(app)
        .patch("/api/v1/users/profile/location")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({
          latitude: -7.7713,
          longitude: 110.3775,
          areaName: "Bulaksumur, Yogyakarta",
          searchRadiusKm: 5,
        });
      expect(okLoc.status).toBe(200);
      expect(okLoc.body.data.user.searchRadiusKm).toBe(5);
      expect(okLoc.body.data.user.areaName).toBe("Bulaksumur, Yogyakarta");

      const summary = await request(app)
        .get("/api/v1/users/dashboard/summary")
        .set("Authorization", `Bearer ${memberToken}`);
      expect(summary.status).toBe(200);
      expect(summary.body.data.summary).toHaveProperty("activeListingsCount");
      expect(summary.body.data.summary).toHaveProperty("unreadNotificationsCount");
    });
  });

  describe("Categories (/api/v1/categories)", () => {
    test("GET /api/v1/categories returns active seeded categories", async () => {
      const res = await request(app).get("/api/v1/categories");
      expect(res.status).toBe(200);
      expect(res.body.data.categories.length).toBeGreaterThanOrEqual(1);
      categoryId = res.body.data.categories[0].id;
    });

    test("blocks MEMBER from creating category (403) and allows ADMIN (201 + PATCH)", async () => {
      const forbidden = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({ name: `Blocked Cat ${RUN_ID}` });
      expect(forbidden.status).toBe(403);

      const created = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: `Jest Cat ${RUN_ID}`, slug: TEST_CATEGORY_SLUG });
      expect(created.status).toBe(201);
      createdCategoryId = created.body.data.category.id;

      const updated = await request(app)
        .patch(`/api/v1/categories/${createdCategoryId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ isActive: false });
      expect(updated.status).toBe(200);
      expect(updated.body.data.category.isActive).toBe(false);
    });
  });

  describe("Listings, Uploads & Geo-Discovery (/api/v1/listings)", () => {
    let saleListingId;
    let freeListingId;
    let farListingId;

    test("blocks unverified member from publishing listings (403)", async () => {
      const res = await request(app)
        .post("/api/v1/listings")
        .set("Authorization", `Bearer ${unverifiedToken}`)
        .send({
          title: "Unverified Item",
          description: "Should be blocked before publish",
          categoryId,
          condition: "NEW",
          transactionType: "FREE",
          latitude: -7.7713,
          longitude: 110.3775,
          areaName: "Yogyakarta",
          imageUrls: ["/uploads/listings/dummy.jpg"],
        });
      expect(res.status).toBe(403);
    });

    test("publishes SALE listing with multipart PNG photo upload", async () => {
      const res = await request(app)
        .post("/api/v1/listings")
        .set("Authorization", `Bearer ${memberToken}`)
        .field("title", `Jest Camera ${RUN_ID}`)
        .field("description", "Mirrorless camera in great condition for sale")
        .field("categoryId", categoryId)
        .field("condition", "LIKE_NEW")
        .field("transactionType", "SALE")
        .field("price", "4500000")
        .attach("images", TINY_PNG_BUFFER, {
          filename: "camera.png",
          contentType: "image/png",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.listing.transactionType).toBe("SALE");
      expect(res.body.data.listing.price).toBe(4500000);
      expect(res.body.data.listing.images.length).toBe(1);

      saleListingId = res.body.data.listing.id;
      createdListingIds.push(saleListingId);
      uploadedUrlsToCleanup.push(res.body.data.listing.images[0].imageUrl);
    });

    test("publishes FREE listing without requiring price/rental/exchange", async () => {
      const res = await request(app)
        .post("/api/v1/listings")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({
          title: `Jest Free Books ${RUN_ID}`,
          description: "Free computer science textbooks for pickup near campus",
          categoryId,
          condition: "USED_FAIR",
          transactionType: "FREE",
          imageUrls: ["/uploads/listings/free-books.jpg"],
        });

      expect(res.status).toBe(201);
      expect(res.body.data.listing.transactionType).toBe("FREE");
      expect(res.body.data.listing.price).toBeNull();
      freeListingId = res.body.data.listing.id;
      createdListingIds.push(freeListingId);
    });

    test("enforces conditional RENT and EXCHANGE validation rules", async () => {
      const badRent = await request(app)
        .post("/api/v1/listings")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({
          title: "Missing Rent Fields",
          description: "Missing pricePerDay and maxRentalDays",
          categoryId,
          condition: "LIKE_NEW",
          transactionType: "RENT",
          imageUrls: ["/uploads/listings/rent.jpg"],
        });
      expect(badRent.status).toBe(400);

      const badExchange = await request(app)
        .post("/api/v1/listings")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({
          title: "Missing Exchange Fields",
          description: "Missing desiredExchangeInfo",
          categoryId,
          condition: "LIKE_NEW",
          transactionType: "EXCHANGE",
          imageUrls: ["/uploads/listings/ex.jpg"],
        });
      expect(badExchange.status).toBe(400);
    });

    test("creates far listing (~20 km away) and verifies Haversine radius cutoff + expandRadius + privacy", async () => {
      const farRes = await request(app)
        .post("/api/v1/listings")
        .set("Authorization", `Bearer ${memberToken}`)
        .send({
          title: `Jest Camera Far ${RUN_ID}`,
          description: "Camera located far outside default 5km radius",
          categoryId,
          condition: "LIKE_NEW",
          transactionType: "SALE",
          price: 4200000,
          latitude: -7.95,
          longitude: 110.38,
          areaName: "Bantul South",
          imageUrls: ["/uploads/listings/far.jpg"],
        });
      expect(farRes.status).toBe(201);
      farListingId = farRes.body.data.listing.id;
      createdListingIds.push(farListingId);

      // Default 5km search around UGM (-7.7713, 110.3775) with AND filters
      const startMs = Date.now();
      const withinRes = await request(app).get("/api/v1/listings").query({
        q: `Jest Camera`,
        category: categoryId,
        condition: "LIKE_NEW",
        type: "SALE",
        lat: -7.7713,
        lng: 110.3775,
        radius: 5,
      });
      const elapsedMs = Date.now() - startMs;

      expect(withinRes.status).toBe(200);
      const withinIds = withinRes.body.data.listings.map((l) => l.id);
      expect(withinIds).toContain(saleListingId);
      expect(withinIds).not.toContain(farListingId);

      // Privacy check: raw coordinates MUST NOT appear in public search results
      const matched = withinRes.body.data.listings.find(
        (l) => l.id === saleListingId,
      );
      expect(matched.latitude).toBeUndefined();
      expect(matched.longitude).toBeUndefined();
      expect(matched.areaName).toBe("Bulaksumur, Yogyakarta");
      expect(typeof matched.distanceKm).toBe("number");

      // Expand radius includes far listing sorted after closer listing
      const expandedRes = await request(app).get("/api/v1/listings").query({
        q: `Jest Camera`,
        lat: -7.7713,
        lng: 110.3775,
        radius: 5,
        expandRadius: "true",
      });
      expect(expandedRes.status).toBe(200);
      const expandedIds = expandedRes.body.data.listings.map((l) => l.id);
      expect(expandedIds).toContain(saleListingId);
      expect(expandedIds).toContain(farListingId);
      expect(expandedIds.indexOf(saleListingId)).toBeLessThan(
        expandedIds.indexOf(farListingId),
      );

      // Log latency info (remote NeonDB RTT may vary, but verify quick query)
      expect(elapsedMs).toBeLessThan(5000);
    });

    test("updates and soft-deletes listing, hiding deleted item from public view", async () => {
      const updated = await request(app)
        .put(`/api/v1/listings/${freeListingId}`)
        .set("Authorization", `Bearer ${memberToken}`)
        .send({ title: `Jest Free Books Updated ${RUN_ID}` });
      expect(updated.status).toBe(200);
      expect(updated.body.data.listing.title).toContain("Updated");

      const mine = await request(app)
        .get("/api/v1/listings/my-listings")
        .set("Authorization", `Bearer ${memberToken}`);
      expect(mine.status).toBe(200);
      expect(mine.body.data.listings.length).toBeGreaterThanOrEqual(3);

      const deleted = await request(app)
        .delete(`/api/v1/listings/${freeListingId}`)
        .set("Authorization", `Bearer ${memberToken}`);
      expect(deleted.status).toBe(200);
      expect(deleted.body.data.listing.status).toBe("ARCHIVED");

      const afterDelete = await request(app).get(
        `/api/v1/listings/${freeListingId}`,
      );
      expect(afterDelete.status).toBe(404);
    });
  });
});
