import { transactionsService } from "./transactions.service.js";
import { sendSuccess } from "../../utils/apiResponse.js";

export const createTransaction = async (req, res) => {
  const transaction = await transactionsService.createRequest(
    req.user,
    req.validatedBody,
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: "Transaction request submitted successfully",
    data: { transaction },
  });
};

export const listIncomingTransactions = async (req, res) => {
  const result = await transactionsService.listIncoming(
    req.user,
    req.validatedQuery,
  );

  return sendSuccess(res, {
    message: "Incoming transaction requests retrieved",
    data: result,
  });
};

export const listOutgoingTransactions = async (req, res) => {
  const result = await transactionsService.listOutgoing(
    req.user,
    req.validatedQuery,
  );

  return sendSuccess(res, {
    message: "Outgoing transaction requests retrieved",
    data: result,
  });
};

export const listTransactionHistory = async (req, res) => {
  const result = await transactionsService.listHistory(
    req.user,
    req.validatedQuery,
  );

  return sendSuccess(res, {
    message: "Transaction history retrieved",
    data: result,
  });
};

export const getTransactionById = async (req, res) => {
  const transaction = await transactionsService.getById(
    req.validatedParams.id,
    req.user,
  );

  return sendSuccess(res, {
    message: "Transaction retrieved",
    data: { transaction },
  });
};

export const decideTransaction = async (req, res) => {
  const transaction = await transactionsService.decide(
    req.validatedParams.id,
    req.user,
    req.validatedBody,
  );

  return sendSuccess(res, {
    message:
      req.validatedBody.decision === "ACCEPT"
        ? "Transaction request accepted and Transaction Room opened"
        : "Transaction request rejected",
    data: { transaction },
  });
};

export const updateTransactionMeeting = async (req, res) => {
  const transaction = await transactionsService.updateMeeting(
    req.validatedParams.id,
    req.user,
    req.validatedBody,
  );

  return sendSuccess(res, {
    message: req.validatedBody.lock
      ? "Meeting schedule locked; transaction is now IN_MEETING"
      : "Meeting arrangement updated",
    data: { transaction },
  });
};

export const confirmTransactionComplete = async (req, res) => {
  const transaction = await transactionsService.confirmComplete(
    req.validatedParams.id,
    req.user,
  );

  return sendSuccess(res, {
    message:
      transaction.status === "COMPLETED"
        ? "Transaction completed by both parties"
        : "Completion confirmed; waiting for the other party (auto-completes in 48 hours)",
    data: { transaction },
  });
};

export const cancelOrDisputeTransaction = async (req, res) => {
  const transaction = await transactionsService.cancelOrDispute(
    req.validatedParams.id,
    req.user,
    req.validatedBody,
  );

  return sendSuccess(res, {
    message:
      transaction.status === "DISPUTED"
        ? "Transaction marked as disputed"
        : "Transaction cancelled",
    data: { transaction },
  });
};
