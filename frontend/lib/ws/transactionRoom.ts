import { getAccessToken, getWsBaseUrl } from "@/lib/api/client";
import type { TransactionMessage, TransactionStatus } from "@/types/api";

export type RoomConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "closed";

export interface MessagesReadPayload {
  transactionId: string;
  messageIds: string[];
  readBy: string;
  updatedCount: number;
}

export interface RoomClosedPayload {
  transactionId: string;
  status: TransactionStatus;
  roomClosedAt: string | null;
}

export interface TransactionRoomSocketHandlers {
  onMessage?: (message: TransactionMessage) => void;
  onMessagesRead?: (payload: MessagesReadPayload) => void;
  onRoomClosed?: (payload: RoomClosedPayload) => void;
  onError?: (message: string) => void;
  onConnectionChange?: (state: RoomConnectionState) => void;
}

const MAX_RECONNECT_ATTEMPTS = 5;

export class TransactionRoomSocket {
  private readonly transactionId: string;
  private readonly handlers: TransactionRoomSocketHandlers;
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private disposed = false;
  private permanentlyClosed = false;

  constructor(
    transactionId: string,
    handlers: TransactionRoomSocketHandlers = {},
  ) {
    this.transactionId = transactionId;
    this.handlers = handlers;
  }

  connect(): void {
    if (this.disposed || typeof window === "undefined") return;

    this.clearReconnectTimer();
    this.handlers.onConnectionChange?.(
      this.reconnectAttempts > 0 ? "reconnecting" : "connecting",
    );

    const token = getAccessToken();
    const base = `${getWsBaseUrl()}/ws/transaction-room/${this.transactionId}`;
    const url = token ? `${base}?token=${encodeURIComponent(token)}` : base;

    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      if (this.disposed) {
        socket.close();
        return;
      }
      this.reconnectAttempts = 0;
      this.handlers.onConnectionChange?.(
        this.permanentlyClosed ? "closed" : "connected",
      );
    };

    socket.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as {
          event?: string;
          data?: unknown;
          message?: string;
        };

        switch (parsed.event) {
          case "receive_message":
            if (parsed.data) {
              this.handlers.onMessage?.(parsed.data as TransactionMessage);
            }
            break;
          case "messages_read":
            if (parsed.data) {
              this.handlers.onMessagesRead?.(
                parsed.data as MessagesReadPayload,
              );
            }
            break;
          case "room_closed":
            this.permanentlyClosed = true;
            this.handlers.onConnectionChange?.("closed");
            if (parsed.data) {
              this.handlers.onRoomClosed?.(parsed.data as RoomClosedPayload);
            }
            break;
          case "error":
            this.handlers.onError?.(
              parsed.message ?? "Transaction room socket error",
            );
            break;
        }
      } catch {
        // Ignore malformed non-JSON frames
      }
    };

    socket.onclose = () => {
      if (this.disposed) return;

      if (this.permanentlyClosed) {
        this.handlers.onConnectionChange?.("closed");
        return;
      }

      if (this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
        const delayMs = Math.min(1000 * 2 ** this.reconnectAttempts, 10000);
        this.reconnectAttempts += 1;
        this.handlers.onConnectionChange?.("reconnecting");
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, delayMs);
      } else {
        this.handlers.onConnectionChange?.("disconnected");
      }
    };

    socket.onerror = () => {
      // Handled by onclose reconnect lifecycle
    };
  }

  sendMessage(content: string): boolean {
    const trimmed = content.trim();
    if (
      !trimmed ||
      this.permanentlyClosed ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN
    ) {
      return false;
    }

    this.ws.send(
      JSON.stringify({
        event: "send_message",
        data: { content: trimmed },
      }),
    );
    return true;
  }

  markRead(messageIds: string[]): void {
    if (
      messageIds.length === 0 ||
      !this.ws ||
      this.ws.readyState !== WebSocket.OPEN
    ) {
      return;
    }

    this.ws.send(
      JSON.stringify({
        event: "mark_read",
        data: { messageIds },
      }),
    );
  }

  disconnect(): void {
    this.disposed = true;
    this.clearReconnectTimer();
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      if (
        this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING
      ) {
        this.ws.close();
      }
      this.ws = null;
    }
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null && typeof window !== "undefined") {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
