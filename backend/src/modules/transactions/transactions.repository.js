import { prisma } from "../../config/db.js";

const userSummarySelect = {
  id: true,
  fullName: true,
  areaName: true,
  isVerified: true,
};

const listingSummarySelect = {
  id: true,
  ownerId: true,
  title: true,
  condition: true,
  transactionType: true,
  status: true,
  price: true,
  pricePerDay: true,
  maxRentalDays: true,
  desiredExchangeInfo: true,
  areaName: true,
  images: {
    orderBy: { displayOrder: "asc" },
    take: 1,
    select: {
      id: true,
      imageUrl: true,
      displayOrder: true,
    },
  },
};

export const transactionInclude = {
  listing: { select: listingSummarySelect },
  offeredListing: { select: listingSummarySelect },
  owner: { select: userSummarySelect },
  requester: { select: userSummarySelect },
  auditLogs: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      triggeringUserId: true,
      previousStatus: true,
      newStatus: true,
      note: true,
      createdAt: true,
    },
  },
};

export const transactionsRepository = {
  findListingForRequest(listingId) {
    return prisma.listing.findFirst({
      where: { id: listingId, deletedAt: null },
      select: {
        id: true,
        ownerId: true,
        title: true,
        transactionType: true,
        status: true,
        maxRentalDays: true,
      },
    });
  },

  findPendingRequest(listingId, requesterId) {
    return prisma.transaction.findFirst({
      where: {
        listingId,
        requesterId,
        status: "REQUESTED",
      },
      select: { id: true },
    });
  },

  findById(id) {
    return prisma.transaction.findUnique({
      where: { id },
      include: transactionInclude,
    });
  },

  async findManyPaginated({ where, page = 1, limit = 20 }) {
    const skip = (page - 1) * limit;
    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip,
        take: limit,
        include: transactionInclude,
      }),
      prisma.transaction.count({ where }),
    ]);

    return {
      transactions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  createRequest({
    listingId,
    ownerId,
    requesterId,
    transactionType,
    proposedRentalDays,
    rentalStartDate,
    rentalEndDate,
    offeredListingId,
    cashAgreementNote,
    listingTitle,
    requesterName,
  }) {
    return prisma.$transaction(async (tx) => {
      if (offeredListingId) {
        await tx.listing.update({
          where: { id: offeredListingId },
          data: { status: "RESERVED" },
        });
      }

      const created = await tx.transaction.create({
        data: {
          listingId,
          ownerId,
          requesterId,
          transactionType,
          status: "REQUESTED",
          proposedRentalDays: proposedRentalDays ?? null,
          rentalStartDate: rentalStartDate ? new Date(rentalStartDate) : null,
          rentalEndDate: rentalEndDate ? new Date(rentalEndDate) : null,
          offeredListingId: offeredListingId ?? null,
          cashAgreementNote: cashAgreementNote ?? null,
          auditLogs: {
            create: {
              triggeringUserId: requesterId,
              previousStatus: null,
              newStatus: "REQUESTED",
              note: "Transaction request submitted",
            },
          },
        },
        include: transactionInclude,
      });

      await tx.notification.create({
        data: {
          userId: ownerId,
          type: "NEW_REQUEST",
          title: "New Transaction Request",
          body: `${requesterName} sent a ${transactionType.toLowerCase()} request for "${listingTitle}".`,
          relatedTransactionId: created.id,
        },
      });

      return created;
    });
  },

  acceptRequest({ transaction, actorId }) {
    return prisma.$transaction(async (tx) => {
      // Reserve target listing
      await tx.listing.update({
        where: { id: transaction.listingId },
        data: { status: "RESERVED" },
      });

      // Auto-reject competing REQUESTED transactions for the same listing
      const competing = await tx.transaction.findMany({
        where: {
          listingId: transaction.listingId,
          status: "REQUESTED",
          id: { not: transaction.id },
        },
        select: {
          id: true,
          requesterId: true,
          offeredListingId: true,
        },
      });

      const now = new Date();
      for (const other of competing) {
        await tx.transaction.update({
          where: { id: other.id },
          data: {
            status: "REJECTED",
            rejectionReason: "Owner accepted another request for this listing",
            roomClosedAt: now,
          },
        });

        await tx.transactionAuditLog.create({
          data: {
            transactionId: other.id,
            triggeringUserId: actorId,
            previousStatus: "REQUESTED",
            newStatus: "REJECTED",
            note: "Auto-rejected because another request was accepted",
          },
        });

        if (other.offeredListingId) {
          await tx.listing.update({
            where: { id: other.offeredListingId },
            data: { status: "ACTIVE" },
          });
        }

        await tx.notification.create({
          data: {
            userId: other.requesterId,
            type: "REQUEST_REJECTED",
            title: "Request Closed",
            body: `Your request for "${transaction.listing.title}" was declined because another offer was accepted.`,
            relatedTransactionId: other.id,
          },
        });
      }

      const updated = await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: "ACCEPTED",
          auditLogs: {
            create: {
              triggeringUserId: actorId,
              previousStatus: "REQUESTED",
              newStatus: "ACCEPTED",
              note: "Owner accepted the transaction request; listing reserved and Transaction Room opened",
            },
          },
        },
        include: transactionInclude,
      });

      await tx.notification.create({
        data: {
          userId: transaction.requesterId,
          type: "REQUEST_ACCEPTED",
          title: "Request Accepted",
          body: `Your request for "${transaction.listing.title}" was accepted! Open the Transaction Room to arrange the handoff.`,
          relatedTransactionId: transaction.id,
        },
      });

      return updated;
    });
  },

  rejectRequest({ transaction, actorId, rejectionReason }) {
    return prisma.$transaction(async (tx) => {
      if (transaction.offeredListingId) {
        await tx.listing.update({
          where: { id: transaction.offeredListingId },
          data: { status: "ACTIVE" },
        });
      }

      const updated = await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: "REJECTED",
          rejectionReason: rejectionReason ?? null,
          roomClosedAt: new Date(),
          auditLogs: {
            create: {
              triggeringUserId: actorId,
              previousStatus: "REQUESTED",
              newStatus: "REJECTED",
              note: rejectionReason
                ? `Request rejected: ${rejectionReason}`
                : "Request rejected by owner",
            },
          },
        },
        include: transactionInclude,
      });

      await tx.notification.create({
        data: {
          userId: transaction.requesterId,
          type: "REQUEST_REJECTED",
          title: "Request Rejected",
          body: rejectionReason
            ? `Your request for "${transaction.listing.title}" was rejected: ${rejectionReason}`
            : `Your request for "${transaction.listing.title}" was rejected by the owner.`,
          relatedTransactionId: transaction.id,
        },
      });

      return updated;
    });
  },

  updateMeeting({
    transaction,
    actorId,
    otherPartyId,
    meetingLocation,
    meetingScheduledAt,
    lock,
  }) {
    return prisma.$transaction(async (tx) => {
      const nextStatus = lock ? "IN_MEETING" : transaction.status;
      const statusChanged = nextStatus !== transaction.status;

      const updated = await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          meetingLocation,
          meetingScheduledAt: new Date(meetingScheduledAt),
          meetingLocked: lock ? true : transaction.meetingLocked,
          status: nextStatus,
          ...(statusChanged
            ? {
                auditLogs: {
                  create: {
                    triggeringUserId: actorId,
                    previousStatus: transaction.status,
                    newStatus: nextStatus,
                    note: `Meeting locked at "${meetingLocation}" for ${new Date(meetingScheduledAt).toISOString()}`,
                  },
                },
              }
            : {}),
        },
        include: transactionInclude,
      });

      await tx.notification.create({
        data: {
          userId: otherPartyId,
          type: "STATUS_CHANGED",
          title: lock ? "Meeting Schedule Locked" : "Meeting Details Proposed",
          body: lock
            ? `Handoff meeting for "${transaction.listing.title}" is locked at ${meetingLocation}.`
            : `Meeting details for "${transaction.listing.title}" were updated (${meetingLocation}).`,
          relatedTransactionId: transaction.id,
        },
      });

      return updated;
    });
  },

  confirmCompletion({
    transaction,
    actorId,
    otherPartyId,
    isOwner,
    bothConfirmed,
    autoCompleteAt,
  }) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const nextStatus = bothConfirmed ? "COMPLETED" : "COMPLETION_PENDING";

      if (bothConfirmed) {
        await tx.listing.update({
          where: { id: transaction.listingId },
          data: { status: "UNAVAILABLE" },
        });

        if (transaction.offeredListingId) {
          await tx.listing.update({
            where: { id: transaction.offeredListingId },
            data: { status: "UNAVAILABLE" },
          });
        }
      }

      const updated = await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          ...(isOwner
            ? { ownerConfirmedAt: now }
            : { requesterConfirmedAt: now }),
          status: nextStatus,
          ...(bothConfirmed ? { roomClosedAt: now } : { autoCompleteAt }),
          auditLogs: {
            create: {
              triggeringUserId: actorId,
              previousStatus: transaction.status,
              newStatus: nextStatus,
              note: bothConfirmed
                ? "Both parties confirmed completion; Transaction Room closed"
                : `${isOwner ? "Owner" : "Requester"} confirmed completion; 48h auto-complete timer started`,
            },
          },
        },
        include: transactionInclude,
      });

      await tx.notification.create({
        data: {
          userId: otherPartyId,
          type: "STATUS_CHANGED",
          title: bothConfirmed
            ? "Transaction Completed"
            : "Completion Confirmation Pending",
          body: bothConfirmed
            ? `Transaction for "${transaction.listing.title}" is now completed and archived in history.`
            : `The other party confirmed completion for "${transaction.listing.title}". Confirm or raise a dispute within 48 hours.`,
          relatedTransactionId: transaction.id,
        },
      });

      return updated;
    });
  },

  cancelOrDispute({ transaction, actorId, otherPartyId, nextStatus, reason }) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();

      // Release target listing if it was reserved by this transaction
      if (
        ["ACCEPTED", "IN_MEETING", "COMPLETION_PENDING"].includes(
          transaction.status,
        ) &&
        transaction.listing.status === "RESERVED"
      ) {
        await tx.listing.update({
          where: { id: transaction.listingId },
          data: { status: "ACTIVE" },
        });
      }

      // Release offered barter listing if locked
      if (
        transaction.offeredListingId &&
        transaction.offeredListing?.status === "RESERVED"
      ) {
        await tx.listing.update({
          where: { id: transaction.offeredListingId },
          data: { status: "ACTIVE" },
        });
      }

      const updated = await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: nextStatus,
          closeReason: reason,
          roomClosedAt: now,
          auditLogs: {
            create: {
              triggeringUserId: actorId,
              previousStatus: transaction.status,
              newStatus: nextStatus,
              note: `${nextStatus === "DISPUTED" ? "Dispute raised" : "Transaction cancelled"}: ${reason}`,
            },
          },
        },
        include: transactionInclude,
      });

      await tx.notification.create({
        data: {
          userId: otherPartyId,
          type: "STATUS_CHANGED",
          title:
            nextStatus === "DISPUTED"
              ? "Transaction Disputed"
              : "Transaction Cancelled",
          body: `Transaction for "${transaction.listing.title}" was marked ${nextStatus.toLowerCase()}: ${reason}`,
          relatedTransactionId: transaction.id,
        },
      });

      return updated;
    });
  },

  findExpiredCompletionPending(now = new Date()) {
    return prisma.transaction.findMany({
      where: {
        status: "COMPLETION_PENDING",
        autoCompleteAt: { lte: now },
      },
      include: {
        listing: { select: { id: true, title: true } },
      },
    });
  },

  autoCompleteOne(transaction) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();

      // Guard against concurrent status change
      const current = await tx.transaction.findUnique({
        where: { id: transaction.id },
        select: { status: true },
      });
      if (!current || current.status !== "COMPLETION_PENDING") {
        return null;
      }

      await tx.listing.update({
        where: { id: transaction.listingId },
        data: { status: "UNAVAILABLE" },
      });

      if (transaction.offeredListingId) {
        await tx.listing.update({
          where: { id: transaction.offeredListingId },
          data: { status: "UNAVAILABLE" },
        });
      }

      const updated = await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: "COMPLETED",
          roomClosedAt: now,
          auditLogs: {
            create: {
              triggeringUserId: null,
              previousStatus: "COMPLETION_PENDING",
              newStatus: "COMPLETED",
              note: "Auto-completed after 48-hour confirmation window elapsed without dispute",
            },
          },
        },
      });

      await tx.notification.createMany({
        data: [
          {
            userId: transaction.ownerId,
            type: "STATUS_CHANGED",
            title: "Transaction Auto-Completed",
            body: `Transaction for "${transaction.listing.title}" was automatically marked as completed after 48 hours.`,
            relatedTransactionId: transaction.id,
          },
          {
            userId: transaction.requesterId,
            type: "STATUS_CHANGED",
            title: "Transaction Auto-Completed",
            body: `Transaction for "${transaction.listing.title}" was automatically marked as completed after 48 hours.`,
            relatedTransactionId: transaction.id,
          },
        ],
      });

      return updated;
    });
  },
};
