import http from "node:http";
import request from "supertest";
import WebSocket from "ws";
import app from "../../src/app.js";
import { prisma, disconnectDB } from "../../src/config/db.js";
import { hashPassword } from "../../src/utils/hashPassword.js";
import { generateToken } from "../../src/utils/generateToken.js";
import { attachTransactionRoomWebSocket } from "../../src/modules/chat/transactionRoom.ws.js";

const RUN_ID = Date.now();
const OWNER_EMAIL = `jest.chat.owner.${RUN_ID}@passiton.test`;
const REQ_EMAIL = `jest.chat.req.${RUN_ID}@passiton.test`;
const OUTSIDER_EMAIL = `jest.chat.outsider.${RUN_ID}@passiton.test`;

const waitForNextJsonMessage = (ws, timeoutMs = 5000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Timed out waiting for WebSocket message")),
      timeoutMs,
    );
    ws.once("message", (raw) => {
      clearTimeout(timer);
      resolve(JSON.parse(raw.toString("utf8")));
    });
  });

const connectWs = (url, headers = {}) =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { headers });
    ws.once("open", () => resolve(ws));
    ws.once("unexpected-response", (_req, res) => {
      reject(Object.assign(new Error(`HTTP ${res.statusCode}`), { statusCode: res.statusCode }));
    });
    ws.once("error", reject);
  });

describe("PassItOn Backend API — Phase 5 Notifications & WebSocket Transaction Room", () => {
  let httpServer;
  let wsController;
  let wsBaseUrl;
  let owner;
  let requester;
  let outsider;
  let ownerToken;
  let reqToken;
  let outsiderToken;
  let listingId;
  let transactionId;

  beforeAll(async () => {
    httpServer = http.createServer(app);
    wsController = attachTransactionRoomWebSocket(httpServer);

    await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const { port } = httpServer.address();
    wsBaseUrl = `ws://127.0.0.1:${port}`;

    const passwordHash = await hashPassword("Password123");
    const category = await prisma.category.findFirst({ where: { isActive: true } });

    [owner, requester, outsider] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: "Chat Owner",
          email: OWNER_EMAIL,
          phoneNumber: "+628130000001",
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
          fullName: "Chat Requester",
          email: REQ_EMAIL,
          phoneNumber: "+628130000002",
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
          fullName: "Chat Outsider",
          email: OUTSIDER_EMAIL,
          phoneNumber: "+628130000003",
          passwordHash,
          role: "MEMBER",
          status: "ACTIVE",
          isVerified: true,
        },
      }),
    ]);

    ownerToken = generateToken(owner);
    reqToken = generateToken(requester);
    outsiderToken = generateToken(outsider);

    const listingRes = await request(app)
      .post("/api/v1/listings")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        title: `Chat Room Item ${RUN_ID}`,
        description: "Item for WebSocket transaction room testing",
        categoryId: category.id,
        condition: "LIKE_NEW",
        transactionType: "FREE",
        imageUrls: ["/uploads/listings/chat-item.jpg"],
      });
    listingId = listingRes.body.data.listing.id;

    const txRes = await request(app)
      .post("/api/v1/transactions")
      .set("Authorization", `Bearer ${reqToken}`)
      .send({ listingId });
    transactionId = txRes.body.data.transaction.id;
  });

  afterAll(async () => {
    try {
      if (wsController) {
        await wsController.close();
      }
      if (httpServer) {
        await new Promise((resolve) => httpServer.close(resolve));
      }

      const userIds = [owner.id, requester.id, outsider.id];
      await prisma.notification.deleteMany({
        where: { userId: { in: userIds } },
      });
      await prisma.transactionMessage.deleteMany({
        where: { transactionId },
      });
      await prisma.transactionAuditLog.deleteMany({
        where: { transactionId },
      });
      await prisma.transaction.deleteMany({
        where: { id: transactionId },
      });
      await prisma.listingImage.deleteMany({
        where: { listingId },
      });
      await prisma.listing.deleteMany({
        where: { id: listingId },
      });
      await prisma.user.deleteMany({
        where: { id: { in: userIds } },
      });
    } finally {
      await disconnectDB();
    }
  });

  test("rejects room access before acceptance, and manages notifications feed/read/read-all", async () => {
    // Room not open yet in REQUESTED state (403)
    const beforeAccept = await request(app)
      .get(`/api/v1/transactions/${transactionId}/messages`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(beforeAccept.status).toBe(403);

    // Owner should have NEW_REQUEST unread notification
    const notifRes = await request(app)
      .get("/api/v1/notifications")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);
    const notifId = notifRes.body.data.notifications[0].id;

    // Outsider cannot mark owner's notification read (403)
    const badMark = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(badMark.status).toBe(403);

    // Owner marks single notification read
    const markOne = await request(app)
      .patch(`/api/v1/notifications/${notifId}/read`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(markOne.status).toBe(200);
    expect(markOne.body.data.notification.isRead).toBe(true);

    // Accept transaction to open room
    const acceptRes = await request(app)
      .patch(`/api/v1/transactions/${transactionId}/decision`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ decision: "ACCEPT" });
    expect(acceptRes.status).toBe(200);

    // Requester marks all read
    const markAll = await request(app)
      .patch("/api/v1/notifications/read-all")
      .set("Authorization", `Bearer ${reqToken}`);
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.updatedCount).toBeGreaterThanOrEqual(1);
  });

  test("WebSocket enforces auth & participant isolation, persists messages, marks read, and locks on room_closed", async () => {
    // 1. Unauthenticated upgrade rejected (401)
    await expect(
      connectWs(`${wsBaseUrl}/ws/transaction-room/${transactionId}`),
    ).rejects.toMatchObject({ statusCode: 401 });

    // 2. Non-participant upgrade rejected (403)
    await expect(
      connectWs(
        `${wsBaseUrl}/ws/transaction-room/${transactionId}?token=${outsiderToken}`,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });

    // 3. Owner and requester connect
    const ownerWs = await connectWs(
      `${wsBaseUrl}/ws/transaction-room/${transactionId}`,
      { Authorization: `Bearer ${ownerToken}` },
    );
    const reqWs = await connectWs(
      `${wsBaseUrl}/ws/transaction-room/${transactionId}?token=${reqToken}`,
    );

    try {
      // 4. Owner sends a message -> both receive receive_message with DELIVERED status
      const ownerRecvPromise = waitForNextJsonMessage(ownerWs);
      const reqRecvPromise = waitForNextJsonMessage(reqWs);

      ownerWs.send(
        JSON.stringify({
          event: "send_message",
          data: { content: "Hi! Let's meet at UGM library gate at 3 PM." },
        }),
      );

      const [ownerMsg, reqMsg] = await Promise.all([
        ownerRecvPromise,
        reqRecvPromise,
      ]);
      expect(ownerMsg.event).toBe("receive_message");
      expect(reqMsg.event).toBe("receive_message");
      expect(reqMsg.data.content).toContain("UGM library gate");
      expect(reqMsg.data.deliveryStatus).toBe("DELIVERED");
      const sentMessageId = reqMsg.data.id;

      // 5. Requester marks message read -> broadcast messages_read & DB updated
      const readBroadcastPromise = waitForNextJsonMessage(ownerWs);
      reqWs.send(
        JSON.stringify({
          event: "mark_read",
          data: { messageIds: [sentMessageId] },
        }),
      );
      const readEvent = await readBroadcastPromise;
      expect(readEvent.event).toBe("messages_read");
      expect(readEvent.data.updatedCount).toBe(1);

      // 6. REST GET messages returns history for participant and 403 for outsider
      const historyRes = await request(app)
        .get(`/api/v1/transactions/${transactionId}/messages`)
        .set("Authorization", `Bearer ${reqToken}`);
      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.roomOpen).toBe(true);
      expect(historyRes.body.data.messages.length).toBe(1);
      expect(historyRes.body.data.messages[0].deliveryStatus).toBe("READ");

      const outsiderHistory = await request(app)
        .get(`/api/v1/transactions/${transactionId}/messages`)
        .set("Authorization", `Bearer ${outsiderToken}`);
      expect(outsiderHistory.status).toBe(403);

      // 7. Cancel transaction via REST -> connected sockets immediately receive room_closed
      const roomClosedPromise = waitForNextJsonMessage(reqWs);
      const cancelRes = await request(app)
        .post(`/api/v1/transactions/${transactionId}/cancel`)
        .set("Authorization", `Bearer ${ownerToken}`)
        .send({ type: "CANCEL", reason: "Testing room close broadcast" });
      expect(cancelRes.status).toBe(200);

      const closedEvent = await roomClosedPromise;
      expect(closedEvent.event).toBe("room_closed");
      expect(closedEvent.data.status).toBe("CANCELLED");

      // 8. Sending message after room_closed is rejected and not persisted
      const errOrClosePromise = waitForNextJsonMessage(ownerWs);
      ownerWs.send(
        JSON.stringify({
          event: "send_message",
          data: { content: "Message after close should be blocked" },
        }),
      );
      const afterCloseEvent = await errOrClosePromise;
      expect(["room_closed", "error"]).toContain(afterCloseEvent.event);

      const countInDb = await prisma.transactionMessage.count({
        where: { transactionId },
      });
      expect(countInDb).toBe(1);
    } finally {
      ownerWs.terminate();
      reqWs.terminate();
    }
  });
});
