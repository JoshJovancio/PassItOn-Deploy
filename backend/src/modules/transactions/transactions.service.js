import { transactionsRepository } from "./transactions.repository.js";
import { roomEvents } from "../../services/roomEvents.js";
import { AppError } from "../../utils/AppError.js";

const AUTO_COMPLETE_HOURS = 48;
const HISTORY_STATUSES = ["COMPLETED", "CANCELLED", "REJECTED", "DISPUTED"];

const formatListingSummary = (listing) => {
  if (!listing) return null;
  return {
    ...listing,
    price: listing.price !== null ? Number(listing.price) : null,
    pricePerDay:
      listing.pricePerDay !== null ? Number(listing.pricePerDay) : null,
  };
};

const toTransactionDto = (tx) => ({
  ...tx,
  listing: formatListingSummary(tx.listing),
  offeredListing: formatListingSummary(tx.offeredListing),
});

const assertParticipant = (transaction, user) => {
  const isOwner = transaction.ownerId === user.id;
  const isRequester = transaction.requesterId === user.id;
  if (!isOwner && !isRequester) {
    throw new AppError(
      "You do not have permission to access this transaction",
      403,
    );
  }
  return {
    isOwner,
    isRequester,
    otherPartyId: isOwner ? transaction.requesterId : transaction.ownerId,
  };
};

export const transactionsService = {
  async createRequest(requester, payload) {
    const listing = await transactionsRepository.findListingForRequest(
      payload.listingId,
    );

    if (!listing) {
      throw new AppError("Listing not found", 404);
    }

    if (listing.status !== "ACTIVE") {
      throw new AppError(
        `Cannot request a listing that is currently ${listing.status}`,
        409,
      );
    }

    if (listing.ownerId === requester.id) {
      throw new AppError(
        "You cannot submit a transaction request for your own listing",
        400,
      );
    }

    const duplicate = await transactionsRepository.findPendingRequest(
      listing.id,
      requester.id,
    );
    if (duplicate) {
      throw new AppError(
        "You already have a pending request for this listing",
        409,
      );
    }

    // Enforce transaction-type-specific inputs per PRD
    if (listing.transactionType === "SALE") {
      if (!payload.cashAgreementNote || payload.cashAgreementNote.length < 2) {
        throw new AppError(
          "Cash settlement agreement note is required for SALE requests",
          400,
          { cashAgreementNote: "Cash agreement note is required" },
        );
      }
    } else if (listing.transactionType === "RENT") {
      if (!payload.proposedRentalDays) {
        throw new AppError(
          "proposedRentalDays is required for RENT requests",
          400,
          { proposedRentalDays: "Proposed rental duration is required" },
        );
      }
      if (
        listing.maxRentalDays &&
        payload.proposedRentalDays > listing.maxRentalDays
      ) {
        throw new AppError(
          `Proposed rental days (${payload.proposedRentalDays}) exceeds owner's maximum (${listing.maxRentalDays} days)`,
          400,
          {
            proposedRentalDays: `Cannot exceed ${listing.maxRentalDays} days`,
          },
        );
      }
    } else if (listing.transactionType === "EXCHANGE") {
      if (!payload.offeredListingId) {
        throw new AppError(
          "offeredListingId from your active inventory is required for EXCHANGE requests",
          400,
          { offeredListingId: "Offered barter listing is required" },
        );
      }
      if (payload.offeredListingId === listing.id) {
        throw new AppError("Cannot offer the target listing itself", 400);
      }
      const offered = await transactionsRepository.findListingForRequest(
        payload.offeredListingId,
      );
      if (!offered || offered.ownerId !== requester.id) {
        throw new AppError(
          "Offered barter listing must belong to your inventory",
          400,
          { offeredListingId: "Invalid offered listing" },
        );
      }
      if (offered.status !== "ACTIVE") {
        throw new AppError(
          "Offered barter listing must currently be ACTIVE",
          409,
          { offeredListingId: "Offered listing is not available" },
        );
      }
    }
    // FREE: no price/rental/barter fields required (optional cashAgreementNote as pickup note)

    const created = await transactionsRepository.createRequest({
      listingId: listing.id,
      ownerId: listing.ownerId,
      requesterId: requester.id,
      transactionType: listing.transactionType,
      proposedRentalDays:
        listing.transactionType === "RENT" ? payload.proposedRentalDays : null,
      rentalStartDate:
        listing.transactionType === "RENT" ? payload.rentalStartDate : null,
      rentalEndDate:
        listing.transactionType === "RENT" ? payload.rentalEndDate : null,
      offeredListingId:
        listing.transactionType === "EXCHANGE"
          ? payload.offeredListingId
          : null,
      cashAgreementNote: payload.cashAgreementNote ?? null,
      listingTitle: listing.title,
      requesterName: requester.fullName,
    });

    return toTransactionDto(created);
  },

  async listIncoming(user, query) {
    const result = await transactionsRepository.findManyPaginated({
      where: {
        ownerId: user.id,
        ...(query.status ? { status: query.status } : {}),
      },
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });

    return {
      ...result,
      transactions: result.transactions.map(toTransactionDto),
    };
  },

  async listOutgoing(user, query) {
    const result = await transactionsRepository.findManyPaginated({
      where: {
        requesterId: user.id,
        ...(query.status ? { status: query.status } : {}),
      },
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });

    return {
      ...result,
      transactions: result.transactions.map(toTransactionDto),
    };
  },

  async listHistory(user, query) {
    const statusFilter = query.status
      ? HISTORY_STATUSES.includes(query.status)
        ? query.status
        : { in: [] }
      : { in: HISTORY_STATUSES };

    const result = await transactionsRepository.findManyPaginated({
      where: {
        OR: [{ ownerId: user.id }, { requesterId: user.id }],
        status: statusFilter,
      },
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });

    return {
      ...result,
      transactions: result.transactions.map(toTransactionDto),
    };
  },

  async getById(id, user) {
    const tx = await transactionsRepository.findById(id);
    if (!tx) {
      throw new AppError("Transaction not found", 404);
    }

    const isStaff = user.role === "ADMIN" || user.role === "OPERATOR";
    if (!isStaff) {
      assertParticipant(tx, user);
    }

    return toTransactionDto(tx);
  },

  async decide(id, owner, { decision, rejectionReason }) {
    const tx = await transactionsRepository.findById(id);
    if (!tx) {
      throw new AppError("Transaction not found", 404);
    }

    if (tx.ownerId !== owner.id) {
      throw new AppError(
        "Only the listing owner can accept or reject this request",
        403,
      );
    }

    if (tx.status !== "REQUESTED") {
      throw new AppError(
        `Cannot ${decision.toLowerCase()} a transaction in ${tx.status} state`,
        400,
      );
    }

    if (decision === "ACCEPT") {
      if (tx.listing.status !== "ACTIVE") {
        throw new AppError(
          "Listing is no longer ACTIVE and cannot be reserved",
          409,
        );
      }
      const updated = await transactionsRepository.acceptRequest({
        transaction: tx,
        actorId: owner.id,
      });
      return toTransactionDto(updated);
    }

    const updated = await transactionsRepository.rejectRequest({
      transaction: tx,
      actorId: owner.id,
      rejectionReason,
    });
    return toTransactionDto(updated);
  },

  async updateMeeting(id, user, { meetingLocation, meetingScheduledAt, lock }) {
    const tx = await transactionsRepository.findById(id);
    if (!tx) {
      throw new AppError("Transaction not found", 404);
    }

    const { otherPartyId } = assertParticipant(tx, user);

    if (!["ACCEPTED", "IN_MEETING"].includes(tx.status)) {
      throw new AppError(
        `Meeting arrangement is only allowed in ACCEPTED or IN_MEETING state (current: ${tx.status})`,
        400,
      );
    }

    if (tx.meetingLocked) {
      throw new AppError(
        "Meeting arrangement has already been locked and cannot be modified",
        409,
      );
    }

    const updated = await transactionsRepository.updateMeeting({
      transaction: tx,
      actorId: user.id,
      otherPartyId,
      meetingLocation,
      meetingScheduledAt,
      lock,
    });

    return toTransactionDto(updated);
  },

  async confirmComplete(id, user) {
    const tx = await transactionsRepository.findById(id);
    if (!tx) {
      throw new AppError("Transaction not found", 404);
    }

    const { isOwner, otherPartyId } = assertParticipant(tx, user);

    if (!["IN_MEETING", "COMPLETION_PENDING"].includes(tx.status)) {
      throw new AppError(
        `Cannot confirm completion in ${tx.status} state. Lock the meeting first.`,
        400,
      );
    }

    if (!tx.meetingScheduledAt) {
      throw new AppError(
        "Meeting schedule must be set before confirming completion",
        400,
      );
    }

    if (tx.meetingScheduledAt.getTime() > Date.now()) {
      throw new AppError(
        "Completion can only be confirmed after the scheduled meeting timestamp has passed",
        400,
      );
    }

    if (isOwner && tx.ownerConfirmedAt) {
      throw new AppError("You have already confirmed completion", 409);
    }

    if (!isOwner && tx.requesterConfirmedAt) {
      throw new AppError("You have already confirmed completion", 409);
    }

    const bothConfirmed = isOwner
      ? Boolean(tx.requesterConfirmedAt)
      : Boolean(tx.ownerConfirmedAt);

    const autoCompleteAt = new Date(
      Date.now() + AUTO_COMPLETE_HOURS * 60 * 60 * 1000,
    );

    const updated = await transactionsRepository.confirmCompletion({
      transaction: tx,
      actorId: user.id,
      otherPartyId,
      isOwner,
      bothConfirmed,
      autoCompleteAt,
    });

    if (bothConfirmed) {
      roomEvents.emitRoomClosed({
        transactionId: updated.id,
        status: updated.status,
        roomClosedAt: updated.roomClosedAt,
      });
    }

    return toTransactionDto(updated);
  },

  async cancelOrDispute(id, user, { type, reason }) {
    const tx = await transactionsRepository.findById(id);
    if (!tx) {
      throw new AppError("Transaction not found", 404);
    }

    const { otherPartyId } = assertParticipant(tx, user);

    if (HISTORY_STATUSES.includes(tx.status)) {
      throw new AppError(
        `Transaction is already closed with status ${tx.status}`,
        400,
      );
    }

    const nextStatus = type === "DISPUTE" ? "DISPUTED" : "CANCELLED";

    if (nextStatus === "DISPUTED" && tx.status === "REQUESTED") {
      throw new AppError(
        "Cannot dispute an unaccepted request; cancel it instead",
        400,
      );
    }

    const updated = await transactionsRepository.cancelOrDispute({
      transaction: tx,
      actorId: user.id,
      otherPartyId,
      nextStatus,
      reason,
    });

    roomEvents.emitRoomClosed({
      transactionId: updated.id,
      status: updated.status,
      roomClosedAt: updated.roomClosedAt,
    });

    return toTransactionDto(updated);
  },
};
