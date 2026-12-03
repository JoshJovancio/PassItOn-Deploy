import request from "supertest";
import app from "../../src/app.js";
import { prisma, disconnectDB } from "../../src/config/db.js";
import { hashPassword } from "../../src/utils/hashPassword.js";
import { generateToken } from "../../src/utils/generateToken.js";

const RUN_ID = Date.now();
const REPORTER_EMAIL = `jest.mod.reporter.${RUN_ID}@passiton.test`;
const TARGET_EMAIL = `jest.mod.target.${RUN_ID}@passiton.test`;

describe("PassItOn Backend API — Phase 6 Moderation & Admin Portal", () => {
  let reporter;
  let targetUser;
  let reporterToken;
  let targetToken;
  let operatorToken;
  let adminToken;
  let listingId;
  const createdReportIds = [];

  beforeAll(async () => {
    const passwordHash = await hashPassword("Password123");
    const category = await prisma.category.findFirst({ where: { isActive: true } });

    [reporter, targetUser] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: "Mod Reporter",
          email: REPORTER_EMAIL,
          phoneNumber: "+628140000001",
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          isVerified: true,
          latitude: -7.7713,
          longitude: 110.3775,
          areaName: "Bulaksumur, Yogyakarta",
        },
      }),
      prisma.user.create({
        data: {
          fullName: "Mod Target User",
          email: TARGET_EMAIL,
          phoneNumber: "+628140000002",
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          isVerified: true,
          latitude: -7.78,
          longitude: 110.37,
          areaName: "Sleman, Yogyakarta",
        },
      }),
    ]);

    reporterToken = generateToken(reporter);
    targetToken = generateToken(targetUser);

    const [opLogin, adminLogin] = await Promise.all([
      request(app)
        .post("/api/v1/auth/login")
        .send({ email: "operator@gmail.com", password: "Password123" }),
      request(app)
        .post("/api/v1/auth/login")
        .send({ email: "admin@gmail.com", password: "Password123" }),
    ]);

    operatorToken = opLogin.body.data.token;
    adminToken = adminLogin.body.data.token;

    const listingRes = await request(app)
      .post("/api/v1/listings")
      .set("Authorization", `Bearer ${targetToken}`)
      .send({
        title: `Mod Reported Listing ${RUN_ID}`,
        description: "Test listing that will be reported and moderated",
        categoryId: category.id,
        condition: "USED_FAIR",
        transactionType: "SALE",
        price: 50000,
        imageUrls: ["/uploads/listings/mod-test.jpg"],
      });
    listingId = listingRes.body.data.listing.id;
  });

  afterAll(async () => {
    try {
      const userIds = [reporter.id, targetUser.id];
      await prisma.adminAuditLog.deleteMany({
        where: {
          targetId: { in: [listingId, targetUser.id, ...createdReportIds] },
        },
      });
      await prisma.notification.deleteMany({
        where: { userId: { in: userIds } },
      });
      if (createdReportIds.length > 0) {
        await prisma.report.deleteMany({
          where: { id: { in: createdReportIds } },
        });
      }
      await prisma.listingImage.deleteMany({ where: { listingId } });
      await prisma.listing.deleteMany({ where: { id: listingId } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    } finally {
      await disconnectDB();
    }
  });

  describe("Moderation Reports (/api/v1/moderation)", () => {
    let listingReportId;
    let userReportId;

    test("validates min 20-char explanation, requires target, and submits listing report", async () => {
      const shortRes = await request(app)
        .post("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${reporterToken}`)
        .send({
          reportedListingId: listingId,
          category: "PROHIBITED_ITEM",
          explanation: "Too short",
        });
      expect(shortRes.status).toBe(400);

      const noTargetRes = await request(app)
        .post("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${reporterToken}`)
        .send({
          category: "PROHIBITED_ITEM",
          explanation: "This explanation is plenty long enough but has no target.",
        });
      expect(noTargetRes.status).toBe(400);

      const okRes = await request(app)
        .post("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${reporterToken}`)
        .send({
          reportedListingId: listingId,
          category: "PROHIBITED_ITEM",
          explanation:
            "This item violates marketplace rules and should be reviewed by moderation.",
        });
      expect(okRes.status).toBe(201);
      expect(okRes.body.data.report.status).toBe("PENDING");
      expect(okRes.body.data.report.reportedUserId).toBe(targetUser.id);
      listingReportId = okRes.body.data.report.id;
      createdReportIds.push(listingReportId);
    });

    test("blocks MEMBER from moderation queue (403) and lets OPERATOR resolve with REMOVE_LISTING", async () => {
      const memberBlocked = await request(app)
        .get("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${reporterToken}`);
      expect(memberBlocked.status).toBe(403);

      const queueRes = await request(app)
        .get("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${operatorToken}`)
        .query({ status: "PENDING" });
      expect(queueRes.status).toBe(200);
      expect(queueRes.body.data.reports.map((r) => r.id)).toContain(
        listingReportId,
      );

      const resolveRes = await request(app)
        .patch(`/api/v1/moderation/reports/${listingReportId}/resolve`)
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
          action: "REMOVE_LISTING",
          resolutionNote: "Confirmed prohibited item; listing removed.",
        });
      expect(resolveRes.status).toBe(200);
      expect(resolveRes.body.data.report.status).toBe("RESOLVED");
      expect(resolveRes.body.data.report.resolutionAction).toBe(
        "REMOVE_LISTING",
      );

      // Listing is now REMOVED_BY_MOD and hidden from public GET
      const publicGet = await request(app).get(`/api/v1/listings/${listingId}`);
      expect(publicGet.status).toBe(404);

      // Re-resolving is blocked (409)
      const dupResolve = await request(app)
        .patch(`/api/v1/moderation/reports/${listingReportId}/resolve`)
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({ action: "DISMISS", resolutionNote: "Duplicate" });
      expect(dupResolve.status).toBe(409);
    });

    test("SUSPEND_USER moderation action blocks the suspended user from API access (403)", async () => {
      const repRes = await request(app)
        .post("/api/v1/moderation/reports")
        .set("Authorization", `Bearer ${reporterToken}`)
        .send({
          reportedUserId: targetUser.id,
          category: "SUSPECTED_FRAUD",
          explanation:
            "User attempted to collect advance payment off-platform in violation of PassItOn rules.",
        });
      expect(repRes.status).toBe(201);
      userReportId = repRes.body.data.report.id;
      createdReportIds.push(userReportId);

      const suspendRes = await request(app)
        .patch(`/api/v1/moderation/reports/${userReportId}/resolve`)
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
          action: "SUSPEND_USER",
          resolutionNote: "Account suspended due to confirmed fraud attempt.",
        });
      expect(suspendRes.status).toBe(200);

      // Suspended user is immediately blocked (403)
      const blockedMe = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${targetToken}`);
      expect(blockedMe.status).toBe(403);
    });
  });

  describe("Admin Portal (/api/v1/admin)", () => {
    test("strictly returns 403 Forbidden for MEMBER and OPERATOR on /api/v1/admin/*", async () => {
      const memberMetrics = await request(app)
        .get("/api/v1/admin/system/metrics")
        .set("Authorization", `Bearer ${reporterToken}`);
      expect(memberMetrics.status).toBe(403);

      const operatorMetrics = await request(app)
        .get("/api/v1/admin/system/metrics")
        .set("Authorization", `Bearer ${operatorToken}`);
      expect(operatorMetrics.status).toBe(403);

      const operatorUsers = await request(app)
        .get("/api/v1/admin/users")
        .set("Authorization", `Bearer ${operatorToken}`);
      expect(operatorUsers.status).toBe(403);
    });

    test("ADMIN views metrics & users, assigns OPERATOR role, and reactivates suspended user", async () => {
      const metricsRes = await request(app)
        .get("/api/v1/admin/system/metrics")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(metricsRes.status).toBe(200);
      expect(metricsRes.body.data.metrics.users.total).toBeGreaterThanOrEqual(3);
      expect(metricsRes.body.data.metrics).toHaveProperty("listings");
      expect(metricsRes.body.data.metrics).toHaveProperty("transactions");
      expect(metricsRes.body.data.metrics).toHaveProperty("errors");
      expect(Array.isArray(metricsRes.body.data.metrics.errors.recent)).toBe(
        true,
      );

      const usersRes = await request(app)
        .get("/api/v1/admin/users")
        .set("Authorization", `Bearer ${adminToken}`)
        .query({ q: TARGET_EMAIL });
      expect(usersRes.status).toBe(200);
      expect(usersRes.body.data.users.length).toBe(1);
      expect(usersRes.body.data.users[0].passwordHash).toBeUndefined();

      // Assign OPERATOR role
      const roleRes = await request(app)
        .patch(`/api/v1/admin/users/${targetUser.id}/roles`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ role: "OPERATOR" });
      expect(roleRes.status).toBe(200);
      expect(roleRes.body.data.user.role).toBe("OPERATOR");

      // Reactivate suspended user
      const statusRes = await request(app)
        .patch(`/api/v1/admin/users/${targetUser.id}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "ACTIVE", reason: "Appeal approved after review" });
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.user.status).toBe("ACTIVE");

      // Reactivated user can now call /me again
      const okMe = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${targetToken}`);
      expect(okMe.status).toBe(200);
    });
  });
});
