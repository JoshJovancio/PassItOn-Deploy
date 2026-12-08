import { z } from "zod";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../utils/validate.js";

const transactionStatusEnum = z.enum([
  "REQUESTED",
  "ACCEPTED",
  "REJECTED",
  "IN_MEETING",
  "COMPLETION_PENDING",
  "COMPLETED",
  "CANCELLED",
  "DISPUTED",
]);

const optionalInt = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return Number(val);
}, z.number().int().optional());

const isoDateString = z
  .string()
  .datetime({ offset: true, message: "Must be a valid ISO-8601 timestamp" })
  .or(
    z.string().refine((v) => !Number.isNaN(Date.parse(v)), {
      message: "Must be a valid date/timestamp",
    }),
  );

const createTransactionSchema = z
  .object({
    listingId: z
      .string({ error: "listingId is required" })
      .uuid("listingId must be a valid UUID"),
    proposedRentalDays: z.number().int().min(1).max(365).optional(),
    rentalStartDate: isoDateString.optional(),
    rentalEndDate: isoDateString.optional(),
    offeredListingId: z
      .string()
      .uuid("offeredListingId must be a valid UUID")
      .optional(),
    cashAgreementNote: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.rentalStartDate && data.rentalEndDate) {
      if (Date.parse(data.rentalEndDate) <= Date.parse(data.rentalStartDate)) {
        ctx.addIssue({
          code: "custom",
          path: ["rentalEndDate"],
          message: "rentalEndDate must be after rentalStartDate",
        });
      }
    }
  });

const decisionSchema = z
  .object({
    decision: z.enum(["ACCEPT", "REJECT"], {
      error: "decision must be ACCEPT or REJECT",
    }),
    rejectionReason: z.string().trim().max(500).optional(),
  })
  .strict();

const meetingSchema = z
  .object({
    meetingLocation: z
      .string({ error: "meetingLocation is required" })
      .trim()
      .min(2, "meetingLocation must be at least 2 characters")
      .max(255, "meetingLocation must be at most 255 characters"),
    meetingScheduledAt: isoDateString,
    lock: z.boolean().optional().default(false),
  })
  .strict();

const cancelSchema = z
  .object({
    type: z.enum(["CANCEL", "DISPUTE"]).optional().default("CANCEL"),
    reason: z
      .string({ error: "reason is required" })
      .trim()
      .min(3, "reason must be at least 3 characters")
      .max(500, "reason must be at most 500 characters"),
  })
  .strict();

const listTransactionsQuerySchema = z.object({
  status: transactionStatusEnum.optional(),
  page: optionalInt.refine((v) => v === undefined || v >= 1, {
    message: "page must be >= 1",
  }),
  limit: optionalInt.refine((v) => v === undefined || (v >= 1 && v <= 50), {
    message: "limit must be between 1 and 50",
  }),
});

const transactionIdParamSchema = z
  .object({
    id: z.string().uuid("Transaction ID must be a valid UUID"),
  })
  .strict();

export const validateCreateTransaction = validateBody(createTransactionSchema);
export const validateTransactionDecision = validateBody(decisionSchema);
export const validateTransactionMeeting = validateBody(meetingSchema);
export const validateTransactionCancel = validateBody(cancelSchema);
export const validateListTransactionsQuery = validateQuery(
  listTransactionsQuerySchema,
);
export const validateTransactionIdParam = validateParams(
  transactionIdParamSchema,
);
