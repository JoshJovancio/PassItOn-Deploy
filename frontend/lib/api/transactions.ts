import { apiClient } from "./client";
import type {
  PaginationMeta,
  Transaction,
  TransactionMessage,
  TransactionStatus,
} from "@/types/api";

export interface PaginatedTransactions {
  transactions: Transaction[];
  pagination?: PaginationMeta;
}

export interface CreateTransactionInput {
  listingId: string;
  proposedRentalDays?: number;
  rentalStartDate?: string;
  rentalEndDate?: string;
  offeredListingId?: string;
  cashAgreementNote?: string;
}

export interface TransactionMessagesResponse {
  transactionId: string;
  status: TransactionStatus;
  roomOpen: boolean;
  roomClosedAt: string | null;
  messages: TransactionMessage[];
  pagination: PaginationMeta;
}

export const transactionsApi = {
  create(input: CreateTransactionInput) {
    return apiClient.post<{ transaction: Transaction }>("/transactions", input);
  },

  listIncoming(params?: {
    status?: TransactionStatus;
    page?: number;
    limit?: number;
  }) {
    return apiClient.get<PaginatedTransactions>(
      "/transactions/incoming",
      params,
    );
  },

  listOutgoing(params?: {
    status?: TransactionStatus;
    page?: number;
    limit?: number;
  }) {
    return apiClient.get<PaginatedTransactions>(
      "/transactions/outgoing",
      params,
    );
  },

  listHistory(params?: {
    status?: TransactionStatus;
    page?: number;
    limit?: number;
  }) {
    return apiClient.get<PaginatedTransactions>(
      "/transactions/history",
      params,
    );
  },

  getById(id: string) {
    return apiClient.get<{ transaction: Transaction }>(`/transactions/${id}`);
  },

  decide(
    id: string,
    input: { decision: "ACCEPT" | "REJECT"; rejectionReason?: string },
  ) {
    return apiClient.patch<{ transaction: Transaction }>(
      `/transactions/${id}/decision`,
      input,
    );
  },

  updateMeeting(
    id: string,
    input: {
      meetingLocation: string;
      meetingScheduledAt: string;
      lock?: boolean;
    },
  ) {
    return apiClient.patch<{ transaction: Transaction }>(
      `/transactions/${id}/meeting`,
      input,
    );
  },

  confirmComplete(id: string) {
    return apiClient.post<{ transaction: Transaction }>(
      `/transactions/${id}/confirm-complete`,
    );
  },

  cancelOrDispute(
    id: string,
    input: { type?: "CANCEL" | "DISPUTE"; reason: string },
  ) {
    return apiClient.post<{ transaction: Transaction }>(
      `/transactions/${id}/cancel`,
      input,
    );
  },

  listMessages(id: string, params?: { page?: number; limit?: number }) {
    return apiClient.get<TransactionMessagesResponse>(
      `/transactions/${id}/messages`,
      params,
    );
  },
};
