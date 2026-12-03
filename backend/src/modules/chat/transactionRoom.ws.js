import { WebSocket, WebSocketServer } from "ws";
import { env } from "../../config/env.js";
import { verifyJwtAndLoadUser } from "../../middlewares/authMiddleware.js";
import { roomEvents } from "../../services/roomEvents.js";
import { chatRepository } from "./chat.repository.js";
import { isRoomOpen } from "./chat.service.js";

const ROOM_PATH_REGEX =
  /^\/ws\/transaction-room\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const parseCookieHeader = (cookieHeader = "") => {
  const cookies = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
};

const extractWsToken = (req, parsedUrl) => {
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[env.COOKIE_NAME]) {
    return cookies[env.COOKIE_NAME];
  }

  const authHeader = req.headers.authorization;
  if (authHeader) {
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length === 2 && parts[0] === "Bearer" && parts[1]) {
      return parts[1];
    }
  }

  const queryToken = parsedUrl.searchParams.get("token");
  if (queryToken) {
    return queryToken;
  }

  return null;
};

const rejectUpgrade = (socket, statusCode, message) => {
  const statusText =
    statusCode === 401
      ? "Unauthorized"
      : statusCode === 403
        ? "Forbidden"
        : statusCode === 404
          ? "Not Found"
          : "Bad Request";
  socket.write(
    `HTTP/1.1 ${statusCode} ${statusText}\r\nContent-Type: application/json\r\nConnection: close\r\n\r\n${JSON.stringify({ success: false, message })}`,
  );
  socket.destroy();
};

const sendJson = (ws, payload) => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
};

export const attachTransactionRoomWebSocket = (httpServer) => {
  const wss = new WebSocketServer({ noServer: true });
  /** @type {Map<string, Set<WebSocket>>} */
  const rooms = new Map();

  const broadcastToRoom = (transactionId, payload) => {
    const clients = rooms.get(transactionId);
    if (!clients) return;
    const serialized = JSON.stringify(payload);
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  };

  const unsubscribeRoomClosed = roomEvents.onRoomClosed(
    ({ transactionId, status, roomClosedAt }) => {
      broadcastToRoom(transactionId, {
        event: "room_closed",
        data: { transactionId, status, roomClosedAt },
      });
    },
  );

  const handleUpgrade = async (req, socket, head) => {
    try {
      const parsedUrl = new URL(req.url || "/", "http://localhost");
      const match = ROOM_PATH_REGEX.exec(parsedUrl.pathname);

      if (!match) {
        rejectUpgrade(socket, 404, "WebSocket endpoint not found");
        return;
      }

      const transactionId = match[1];
      const token = extractWsToken(req, parsedUrl);

      if (!token) {
        rejectUpgrade(socket, 401, "Authentication token is required");
        return;
      }

      let user;
      try {
        user = await verifyJwtAndLoadUser(token);
      } catch (authError) {
        rejectUpgrade(
          socket,
          authError.statusCode || 401,
          authError.message || "Unauthorized",
        );
        return;
      }

      const tx = await chatRepository.findTransactionForRoom(transactionId);
      if (!tx) {
        rejectUpgrade(socket, 404, "Transaction not found");
        return;
      }

      const isParticipant =
        tx.ownerId === user.id || tx.requesterId === user.id;
      if (!isParticipant) {
        rejectUpgrade(
          socket,
          403,
          "Only the transaction owner and requester can connect to this Transaction Room",
        );
        return;
      }

      if (tx.status === "REQUESTED" || tx.status === "REJECTED") {
        rejectUpgrade(
          socket,
          403,
          "Transaction Room is only available after a request has been accepted",
        );
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        ws.user = user;
        ws.transactionId = transactionId;
        wss.emit("connection", ws, req, tx);
      });
    } catch (error) {
      console.error("[TransactionRoomWS] Upgrade error:", error);
      rejectUpgrade(socket, 500, "Internal WebSocket error");
    }
  };

  httpServer.on("upgrade", handleUpgrade);

  wss.on("connection", (ws, _req, initialTx) => {
    const transactionId = ws.transactionId;
    const user = ws.user;

    if (!rooms.has(transactionId)) {
      rooms.set(transactionId, new Set());
    }
    rooms.get(transactionId).add(ws);

    // Inform client immediately if the room is already closed (read-only mode)
    if (!isRoomOpen(initialTx)) {
      sendJson(ws, {
        event: "room_closed",
        data: {
          transactionId,
          status: initialTx.status,
          roomClosedAt: initialTx.roomClosedAt,
        },
      });
    }

    ws.on("message", async (rawData) => {
      let parsed;
      try {
        parsed = JSON.parse(rawData.toString("utf8"));
      } catch {
        sendJson(ws, { event: "error", message: "Invalid JSON payload" });
        return;
      }

      const eventName = parsed?.event;
      const payload = parsed?.data ?? parsed;

      if (eventName === "send_message") {
        const content =
          typeof payload?.content === "string" ? payload.content.trim() : "";

        if (!content || content.length > 2000) {
          sendJson(ws, {
            event: "error",
            message: "Message content must be between 1 and 2000 characters",
          });
          return;
        }

        const latestTx =
          await chatRepository.findTransactionForRoom(transactionId);
        if (!latestTx || !isRoomOpen(latestTx)) {
          sendJson(ws, {
            event: "room_closed",
            data: {
              transactionId,
              status: latestTx?.status ?? "CLOSED",
              roomClosedAt: latestTx?.roomClosedAt ?? new Date(),
            },
          });
          sendJson(ws, {
            event: "error",
            message: "Transaction Room is permanently closed",
          });
          return;
        }

        const recipientId =
          latestTx.ownerId === user.id ? latestTx.requesterId : latestTx.ownerId;

        const roomClients = rooms.get(transactionId) ?? new Set();
        const recipientOnline = [...roomClients].some(
          (client) =>
            client.readyState === WebSocket.OPEN &&
            client.user?.id === recipientId,
        );

        const message = await chatRepository.createMessageAndNotify({
          transactionId,
          senderId: user.id,
          senderName: user.fullName,
          recipientId,
          listingTitle: latestTx.listing.title,
          content,
          deliveryStatus: recipientOnline ? "DELIVERED" : "SENT",
        });

        broadcastToRoom(transactionId, {
          event: "receive_message",
          data: message,
        });
        return;
      }

      if (eventName === "mark_read") {
        const rawIds = Array.isArray(payload?.messageIds)
          ? payload.messageIds.filter(
              (id) => typeof id === "string" && UUID_REGEX.test(id),
            )
          : [];

        const result = await chatRepository.markMessagesRead({
          transactionId,
          readerId: user.id,
          messageIds: rawIds,
        });

        if (result.count > 0) {
          broadcastToRoom(transactionId, {
            event: "messages_read",
            data: {
              transactionId,
              messageIds: rawIds,
              readBy: user.id,
              updatedCount: result.count,
            },
          });
        }
        return;
      }

      sendJson(ws, {
        event: "error",
        message: `Unsupported WebSocket event: ${String(eventName)}`,
      });
    });

    ws.on("close", () => {
      const clients = rooms.get(transactionId);
      if (!clients) return;
      clients.delete(ws);
      if (clients.size === 0) {
        rooms.delete(transactionId);
      }
    });
  });

  const close = () =>
    new Promise((resolve) => {
      unsubscribeRoomClosed();
      httpServer.off("upgrade", handleUpgrade);
      for (const client of wss.clients) {
        client.terminate();
      }
      rooms.clear();
      wss.close(() => resolve());
    });

  return { wss, close };
};
