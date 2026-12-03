import { prisma } from "../../config/db.js";

const messageSelect = {
  id: true,
  transactionId: true,
  senderId: true,
  content: true,
  deliveryStatus: true,
  createdAt: true,
  sender: {
    select: {
      id: true,
      fullName: true,
    },
  },
};

export const chatRepository = {
  findTransactionForRoom(transactionId) {
    return prisma.transaction.findUnique({
      where: { id: transactionId },
      select: {
        id: true,
        ownerId: true,
        requesterId: true,
        status: true,
        roomClosedAt: true,
        listing: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });
  },

  async listMessagesPaginated(transactionId, { page = 1, limit = 50 }) {
    const skip = (page - 1) * limit;
    const [messages, total] = await Promise.all([
      prisma.transactionMessage.findMany({
        where: { transactionId },
        orderBy: { createdAt: "asc" },
        skip,
        take: limit,
        select: messageSelect,
      }),
      prisma.transactionMessage.count({ where: { transactionId } }),
    ]);

    return {
      messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  createMessageAndNotify({
    transactionId,
    senderId,
    senderName,
    recipientId,
    listingTitle,
    content,
    deliveryStatus = "SENT",
  }) {
    return prisma.$transaction(async (tx) => {
      const message = await tx.transactionMessage.create({
        data: {
          transactionId,
          senderId,
          content,
          deliveryStatus,
        },
        select: messageSelect,
      });

      const preview =
        content.length > 80 ? `${content.slice(0, 77)}...` : content;

      await tx.notification.create({
        data: {
          userId: recipientId,
          type: "NEW_MESSAGE",
          title: `New message from ${senderName}`,
          body: `[${listingTitle}] ${preview}`,
          relatedTransactionId: transactionId,
        },
      });

      return message;
    });
  },

  markMessagesRead({ transactionId, readerId, messageIds }) {
    return prisma.transactionMessage.updateMany({
      where: {
        transactionId,
        senderId: { not: readerId },
        deliveryStatus: { not: "READ" },
        ...(messageIds && messageIds.length > 0
          ? { id: { in: messageIds } }
          : {}),
      },
      data: {
        deliveryStatus: "READ",
      },
    });
  },
};
