import { z } from "zod";

export const createTransactionSchema = z.object({
  listingId: z.string().uuid(),
  proposedRentalDays: z.number().int().min(1).optional(),
  rentalStartDate: z.string().optional(),
  rentalEndDate: z.string().optional(),
  offeredListingId: z.string().uuid().optional(),
  cashAgreementNote: z.string().trim().min(1).optional(),
});

export const meetingProposalSchema = z.object({
  meetingLocation: z.string().trim().min(3, "Enter a meeting location"),
  meetingScheduledAt: z.string().min(1, "Select a meeting date & time"),
});

export const chatMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(2000, "Message must be 2000 characters or fewer"),
});
