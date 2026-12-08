import { z } from "zod";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../utils/validate.js";

const reportCategoryEnum = z.enum([
  "PROHIBITED_ITEM",
  "SUSPECTED_FRAUD",
  "HARASSMENT",
  "NO_SHOW",
]);

const reportStatusEnum = z.enum([
  "PENDING",
  "UNDER_REVIEW",
  "RESOLVED",
  "DISMISSED",
]);

const moderationActionEnum = z.enum([
  "DISMISS",
  "REMOVE_LISTING",
  "FLAG_USER",
  "SUSPEND_USER",
]);

const optionalInt = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return Number(val);
}, z.number().int().optional());

const createReportSchema = z
  .object({
    reportedUserId: z
      .string()
      .uuid("reportedUserId must be a valid UUID")
      .optional(),
    reportedListingId: z
      .string()
      .uuid("reportedListingId must be a valid UUID")
      .optional(),
    category: reportCategoryEnum,
    explanation: z
      .string({ error: "Explanation is required" })
      .trim()
      .min(20, "Explanation must be at least 20 characters")
      .max(1000, "Explanation must be at most 1000 characters"),
  })
  .strict()
  .refine(
    (data) => Boolean(data.reportedUserId || data.reportedListingId),
    {
      message:
        "At least one target (reportedUserId or reportedListingId) is required",
    },
  );

const resolveReportSchema = z
  .object({
    action: moderationActionEnum,
    resolutionNote: z
      .string({ error: "resolutionNote is required" })
      .trim()
      .min(3, "Resolution note must be at least 3 characters")
      .max(1000, "Resolution note must be at most 1000 characters"),
  })
  .strict();

const listReportsQuerySchema = z.object({
  status: reportStatusEnum.optional(),
  category: reportCategoryEnum.optional(),
  page: optionalInt.refine((v) => v === undefined || v >= 1, {
    message: "page must be >= 1",
  }),
  limit: optionalInt.refine((v) => v === undefined || (v >= 1 && v <= 50), {
    message: "limit must be between 1 and 50",
  }),
});

const reportIdParamSchema = z
  .object({
    id: z.string().uuid("Report ID must be a valid UUID"),
  })
  .strict();

export const validateCreateReport = validateBody(createReportSchema);
export const validateResolveReport = validateBody(resolveReportSchema);
export const validateListReportsQuery = validateQuery(listReportsQuerySchema);
export const validateReportIdParam = validateParams(reportIdParamSchema);
