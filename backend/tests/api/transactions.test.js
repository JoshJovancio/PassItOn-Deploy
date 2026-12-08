import request from "supertest";
import app from "../../src/app.js";
import { prisma, disconnectDB } from "../../src/config/db.js";
import { hashPassword } from "../../src/utils/hashPassword.js";
import { generateToken } from "../../src/utils/generateToken.js";
import { processExpiredCompletionPendingTransactions } from "../../src/jobs/autoCompleteTransactions.js";

const RUN_ID = Date.now();
const OWNER_EMAIL = `jest.tx.owner.${RUN_ID}@passiton.test`;
const REQ1_EMAIL = `jest.tx.req1.${RUN_ID}@passiton.test`;
const REQ2_EMAIL = `jest.tx.req2.${RUN_ID}@passiton.test`;

describe("PassItOn Backend API — Phase 4 Transactions & 48h Auto-Complete", () => {
  let owner;
  let req1;
  let req2;
  let ownerToken;
  let req1Token;
  let req2Token;
  let categoryId;

  const createdListingIds = [];
  const createdTransactionIds = [];

  beforeAll(async () => {
    const passwordHash = await hashPassword("Password123");
    const cat = await prisma.category.findFirst({ where: { isActive: true } });
    categoryId = cat.id;

    [owner, req1, req2] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: "Tx Owner",
          email: OWNER_EMAIL,
          phoneNumber: "+628120000001",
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
          fullName: "Tx Requester One",
          email: REQ1_EMAIL,
          phoneNumber: "+628120000002",
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          isVerified: true,
          latitude: -7.78,
          longitude: 110.37,
          areaName: "Gondokusuman, Yogyakarta",
        },
      }),
      prisma.user.create({
        data: {
          fullName: "Tx Requester Two",
          email: REQ2_EMAIL,
          phoneNumber: "+628120000003",
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          isVerified: true,
          latitude: -7.79,
          longitude: 110.36,
          areaName: "Malioboro, Yogyakarta",
        },
      }),
    ]);

    ownerToken = generateToken(owner);
    req1Token = generateToken(req1);
    req2Token = generateToken(req2);
  });

  afterAll(async () => {
    try {
      const userIds = [owner.id, req1.id, req2.id];
      await prisma.notification.deleteMany({
        where: { userId: { in: userIds } },
      });
      if (createdTransactionIds.length > 0) {
        await prisma.transactionMessage.deleteMany({
          where: { transactionId: { in: createdTransactionIds } },
        });
        await prisma.transactionAuditLog.deleteMany({
          where: { transactionId: { in: createdTransactionIds } },
        });
        await prisma.transaction.deleteMany({
          where: { id: { in: createdTransactionIds } },
        });
      }
      if (createdListingIds.length > 0) {
        await prisma.listingImage.deleteMany({
          where: { listingId: { in: createdListingIds } },
        });
        await prisma.listing.deleteMany({
          where: { id: { in: createdListingIds } },
        });
      }
      await prisma.user.deleteMany({
        where: { id: { in: userIds } },
      });
    } finally {
      await disconnectDB();
    }
  });

  const makeListing = async (token, overrides) => {
    const res = await request(app)
      .post("/api/v1/listings")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: `Tx Item ${RUN_ID}`,
        description: "Test item for transaction lifecycle",
        categoryId,
        condition: "LIKE_NEW",
        imageUrls: ["/uploads/listings/tx-test.jpg"],
        ...overrides,
      });
    expect(res.status).toBe(201);
    createdListingIds.push(res.body.data.listing.id);
    return res.body.data.listing;
  };

  test("full SALE lifecycle: guards, accept + auto-reject competing, meeting lock, dual confirmation & audit log", async () => {
    const saleListing = await makeListing(ownerToken, {
      title: `Tx Sale Guitar ${RUN_ID}`,
      transactionType: "SALE",
      price: 1200000,
    });

    // Self-request blocked (400)
    const selfReq = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        listingId: saleListing.id,
        cashAgreementNote: "Self test",
      });
    expect(selfReq.status).toBe(400);

    // Missing cashAgreementNote blocked for SALE (400)
    const missingNote = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req1Token}`)
      .send({ listingId: saleListing.id });
    expect(missingNote.status).toBe(400);

    // Requester 1 submits valid request
    const r1 = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req1Token}`)
      .send({
        listingId: saleListing.id,
        cashAgreementNote: "Will pay cash Rp 1.200.000 in person",
      });
    expect(r1.status).toBe(201);
    const tx1Id = r1.body.data.transaction.id;
    createdTransactionIds.push(tx1Id);

    // Duplicate pending request by Requester 1 blocked (409)
    const dup = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req1Token}`)
      .send({
        listingId: saleListing.id,
        cashAgreementNote: "Duplicate request",
      });
    expect(dup.status).toBe(409);

    // Requester 2 submits competing request
    const r2 = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req2Token}`)
      .send({
        listingId: saleListing.id,
        cashAgreementNote: "Competing cash offer",
      });
    expect(r2.status).toBe(201);
    const tx2Id = r2.body.data.transaction.id;
    createdTransactionIds.push(tx2Id);

    // Non-owner cannot accept (403)
    const badAccept = await request(app)
      .patch(`/api/v1/transactions/${tx1Id}/decision`)
      .set("Authorization", `Bearer ${req1Token}`)
      .send({ decision: "ACCEPT" });
    expect(badAccept.status).toBe(403);

    // Owner accepts tx1 → reserves listing & auto-rejects tx2
    const accepted = await request(app)
      .patch(`/api/v1/transactions/${tx1Id}/decision`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ decision: "ACCEPT" });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.transaction.status).toBe("ACCEPTED");
    expect(accepted.body.data.transaction.listing.status).toBe("RESERVED");

    const tx2After = await prisma.transaction.findUnique({
      where: { id: tx2Id },
    });
    expect(tx2After.status).toBe("REJECTED");

    // Non-participant (req2) cannot view tx1 (403)
    const nonParticipant = await request(app)
      .get(`/api/v1/transactions/${tx1Id}`)
      .set("Authorization", `Bearer ${req2Token}`);
    expect(nonParticipant.status).toBe(403);

    // Lock meeting with a past timestamp so post-meeting completion can be verified
    const pastTime = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const meetingLocked = await request(app)
      .patch(`/api/v1/transactions/${tx1Id}/meeting`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        meetingLocation: "Lobby Perpustakaan UGM",
        meetingScheduledAt: pastTime,
        lock: true,
      });
    expect(meetingLocked.status).toBe(200);
    expect(meetingLocked.body.data.transaction.status).toBe("IN_MEETING");
    expect(meetingLocked.body.data.transaction.meetingLocked).toBe(true);

    // First confirmation (owner) → COMPLETION_PENDING + autoCompleteAt
    const confirm1 = await request(app)
      .post(`/api/v1/transactions/${tx1Id}/confirm-complete`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(confirm1.status).toBe(200);
    expect(confirm1.body.data.transaction.status).toBe("COMPLETION_PENDING");
    expect(confirm1.body.data.transaction.autoCompleteAt).toBeTruthy();

    // Duplicate confirm by owner blocked (409)
    const dupConfirm = await request(app)
      .post(`/api/v1/transactions/${tx1Id}/confirm-complete`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(dupConfirm.status).toBe(409);

    // Second confirmation (requester) → COMPLETED + roomClosedAt
    const confirm2 = await request(app)
      .post(`/api/v1/transactions/${tx1Id}/confirm-complete`)
      .set("Authorization", `Bearer ${req1Token}`);
    expect(confirm2.status).toBe(200);
    expect(confirm2.body.data.transaction.status).toBe("COMPLETED");
    expect(confirm2.body.data.transaction.roomClosedAt).toBeTruthy();

    // Audit log reflects full progression
    const statuses = confirm2.body.data.transaction.auditLogs.map(
      (a) => a.newStatus,
    );
    expect(statuses).toEqual([
      "REQUESTED",
      "ACCEPTED",
      "IN_MEETING",
      "COMPLETION_PENDING",
      "COMPLETED",
    ]);

    // Preserved in history
    const history = await request(app)
      .get("/api/v1/transactions/history")
      .set("Authorization", `Bearer ${req1Token}`);
    expect(history.status).toBe(200);
    expect(history.body.data.transactions.map((t) => t.id)).toContain(tx1Id);
  });

  test("EXCHANGE request locks requester's barter item and REJECT releases it back to ACTIVE", async () => {
    const target = await makeListing(ownerToken, {
      title: `Tx Target Keyboard ${RUN_ID}`,
      transactionType: "EXCHANGE",
      desiredExchangeInfo: "Looking for a mechanical mouse",
    });
    const offered = await makeListing(req1Token, {
      title: `Tx Offered Mouse ${RUN_ID}`,
      transactionType: "EXCHANGE",
      desiredExchangeInfo: "Mechanical keyboard",
    });

    const reqRes = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req1Token}`)
      .send({
        listingId: target.id,
        offeredListingId: offered.id,
      });
    expect(reqRes.status).toBe(201);
    const txId = reqRes.body.data.transaction.id;
    createdTransactionIds.push(txId);

    const offeredAfterReq = await prisma.listing.findUnique({
      where: { id: offered.id },
    });
    expect(offeredAfterReq.status).toBe("RESERVED");

    const rejectRes = await request(app)
      .patch(`/api/v1/transactions/${txId}/decision`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ decision: "REJECT", rejectionReason: "Not the model I need" });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.transaction.status).toBe("REJECTED");

    const offeredAfterReject = await prisma.listing.findUnique({
      where: { id: offered.id },
    });
    expect(offeredAfterReject.status).toBe("ACTIVE");
  });

  test("FREE listing request + 48h auto-complete worker finalizes expired COMPLETION_PENDING transaction", async () => {
    const freeItem = await makeListing(ownerToken, {
      title: `Tx Free Desk Chair ${RUN_ID}`,
      transactionType: "FREE",
    });

    const reqRes = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req1Token}`)
      .send({ listingId: freeItem.id });
    expect(reqRes.status).toBe(201);
    const txId = reqRes.body.data.transaction.id;
    createdTransactionIds.push(txId);

    await request(app)
      .patch(`/api/v1/transactions/${txId}/decision`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ decision: "ACCEPT" });

    // Confirm before future meeting fails (400)
    const futureTime = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    await request(app)
      .patch(`/api/v1/transactions/${txId}/meeting`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        meetingLocation: "Faculty Gate",
        meetingScheduledAt: futureTime,
        lock: true,
      });

    const tooEarly = await request(app)
      .post(`/api/v1/transactions/${txId}/confirm-complete`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(tooEarly.status).toBe(400);

    // Move meetingScheduledAt into the past, confirm once, then backdate autoCompleteAt to simulate 48h elapsed
    await prisma.transaction.update({
      where: { id: txId },
      data: { meetingScheduledAt: new Date(Date.now() - 10_000) },
    });

    const confirmOnce = await request(app)
      .post(`/api/v1/transactions/${txId}/confirm-complete`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(confirmOnce.status).toBe(200);
    expect(confirmOnce.body.data.transaction.status).toBe("COMPLETION_PENDING");

    await prisma.transaction.update({
      where: { id: txId },
      data: { autoCompleteAt: new Date(Date.now() - 1000) },
    });

    const completedIds = await processExpiredCompletionPendingTransactions();
    expect(completedIds).toContain(txId);

    const finalized = await prisma.transaction.findUnique({
      where: { id: txId },
    });
    expect(finalized.status).toBe("COMPLETED");
    expect(finalized.roomClosedAt).toBeTruthy();
  });

  test("cancel releases reserved listing back to ACTIVE", async () => {
    const rentItem = await makeListing(ownerToken, {
      title: `Tx Rent Projector ${RUN_ID}`,
      transactionType: "RENT",
      pricePerDay: 50000,
      maxRentalDays: 7,
    });

    // Exceeding maxRentalDays blocked (400)
    const tooLong = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req1Token}`)
      .send({ listingId: rentItem.id, proposedRentalDays: 10 });
    expect(tooLong.status).toBe(400);

    const reqRes = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${req1Token}`)
      .send({ listingId: rentItem.id, proposedRentalDays: 3 });
    expect(reqRes.status).toBe(201);
    const txId = reqRes.body.data.transaction.id;
    createdTransactionIds.push(txId);

    await request(app)
      .patch(`/api/v1/transactions/${txId}/decision`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ decision: "ACCEPT" });

    const cancelRes = await request(app)
      .post(`/api/v1/transactions/${txId}/cancel`)
      .set("Authorization", `Bearer ${req1Token}`)
      .send({ type: "CANCEL", reason: "Schedule conflict, cannot meet" });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.transaction.status).toBe("CANCELLED");

    const listingAfter = await prisma.listing.findUnique({
      where: { id: rentItem.id },
    });
    expect(listingAfter.status).toBe("ACTIVE");
  });
});
