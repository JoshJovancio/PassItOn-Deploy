"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { transactionsApi } from "@/lib/api/transactions";
import {
  TransactionRoomSocket,
  type RoomConnectionState,
} from "@/lib/ws/transactionRoom";
import type { TransactionMessage, TransactionStatus } from "@/types/api";

export interface UseTransactionRoomOptions {
  transactionId: string;
  currentUserId?: string;
  enabled?: boolean;
}

export function useTransactionRoom({
  transactionId,
  currentUserId,
  enabled = true,
}: UseTransactionRoomOptions) {
  const [messages, setMessages] = useState<TransactionMessage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roomOpen, setRoomOpen] = useState(true);
  const [roomStatus, setRoomStatus] = useState<TransactionStatus | null>(null);
  const [connectionState, setConnectionState] =
    useState<RoomConnectionState>("connecting");

  const socketRef = useRef<TransactionRoomSocket | null>(null);

  useEffect(() => {
    if (!enabled || !transactionId) return;

    let active = true;

    async function hydrateHistory() {
      try {
        const history = await transactionsApi.listMessages(transactionId, {
          page: 1,
          limit: 100,
        });
        if (!active) return;
        setMessages(history.messages);
        setRoomOpen(history.roomOpen);
        setRoomStatus(history.status);
        setError(null);

        if (currentUserId) {
          const unreadIds = history.messages
            .filter(
              (msg) =>
                msg.senderId !== currentUserId && msg.deliveryStatus !== "READ",
            )
            .map((msg) => msg.id);
          if (unreadIds.length > 0) {
            socketRef.current?.markRead(unreadIds);
          }
        }
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load Transaction Room messages",
        );
      } finally {
        if (active) setIsLoading(false);
      }
    }

    const socket = new TransactionRoomSocket(transactionId, {
      onConnectionChange: (state) => {
        if (active) setConnectionState(state);
      },
      onMessage: (incoming) => {
        if (!active) return;
        setMessages((prev) =>
          prev.some((existing) => existing.id === incoming.id)
            ? prev
            : [...prev, incoming],
        );
        if (currentUserId && incoming.senderId !== currentUserId) {
          socket.markRead([incoming.id]);
        }
      },
      onMessagesRead: ({ messageIds }) => {
        if (!active) return;
        const idSet = new Set(messageIds);
        setMessages((prev) =>
          prev.map((msg) =>
            idSet.has(msg.id) ? { ...msg, deliveryStatus: "READ" } : msg,
          ),
        );
      },
      onRoomClosed: ({ status }) => {
        if (!active) return;
        setRoomOpen(false);
        setRoomStatus(status);
      },
      onError: (wsMessage) => {
        if (active) setError(wsMessage);
      },
    });

    socketRef.current = socket;
    socket.connect();
    void hydrateHistory();

    return () => {
      active = false;
      socket.disconnect();
      socketRef.current = null;
    };
  }, [transactionId, currentUserId, enabled]);

  const sendMessage = useCallback((content: string): boolean => {
    if (!socketRef.current) return false;
    return socketRef.current.sendMessage(content);
  }, []);

  return {
    messages,
    isLoading,
    error,
    roomOpen,
    roomStatus,
    connectionState,
    sendMessage,
  };
}
