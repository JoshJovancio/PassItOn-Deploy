import { chatRepository } from "./chat.repository.js";
import { AppError } from "../../utils/AppError.js";

const OPEN_ROOM_STATUSES = new Set([
  "ACCEPTED",
  "IN_MEETING",
  "COMPLETION_PENDING",
]);

const NEVER_OPENED_STATUSES = new Set(["REQUESTED", "REJECTED"]);

export const isRoomOpen = (tx) =>
  OPEN_ROOM_STATUSES.has(tx.status) && !tx.roomClosedAt;

export const chatService = {
  async getRoomMessages(transactionId, user, { page = 1, limit = 50 } = {}) {
    const tx = await chatRepository.findTransactionForRoom(transactionId);
    if (!tx) {
      throw new AppError("Transaction not found", 404);
    }

    const isParticipant =
      tx.ownerId === user.id || tx.requesterId === user.id;
    const isStaff = user.role === "ADMIN" || user.role === "OPERATOR";

    if (!isParticipant && !isStaff) {
      throw new AppError(
        "Only the transaction owner and requester can access this Transaction Room",
        403,
      );
    }

    if (NEVER_OPENED_STATUSES.has(tx.status)) {
      throw new AppError(
        "Transaction Room is only available after a request has been accepted",
        403,
      );
    }

    const { messages, pagination } = await chatRepository.listMessagesPaginated(
      transactionId,
      { page, limit },
    );

    return {
      transactionId: tx.id,
      status: tx.status,
      roomOpen: isRoomOpen(tx),
      roomClosedAt: tx.roomClosedAt,
      messages,
      pagination,
    };
  },
};
