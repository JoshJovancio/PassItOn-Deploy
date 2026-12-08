import { z } from "zod";

export const itemConditionSchema = z.enum(["NEW", "LIKE_NEW", "USED_FAIR"]);
export const transactionTypeSchema = z.enum(["SALE", "RENT", "EXCHANGE", "FREE"]);

export const listingFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(80, "Title must be 80 characters or fewer"),
    description: z.string().trim().min(1, "Description is required"),
    categoryId: z.string().uuid("Select a valid category"),
    condition: itemConditionSchema,
    transactionType: transactionTypeSchema,
    price: z.number().min(0, "Price cannot be negative").nullable().optional(),
    pricePerDay: z
      .number()
      .positive("Daily rental price must be greater than 0")
      .nullable()
      .optional(),
    maxRentalDays: z
      .number()
      .int()
      .min(1, "Max rental days must be at least 1")
      .nullable()
      .optional(),
    desiredExchangeInfo: z.string().trim().nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.transactionType === "SALE" && (data.price === null || data.price === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["price"],
        message: "Price is required for sale listings",
      });
    }
    if (data.transactionType === "RENT") {
      if (data.pricePerDay === null || data.pricePerDay === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pricePerDay"],
          message: "Price per day is required for rental listings",
        });
      }
      if (data.maxRentalDays === null || data.maxRentalDays === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["maxRentalDays"],
          message: "Max rental days is required for rental listings",
        });
      }
    }
    if (
      data.transactionType === "EXCHANGE" &&
      (!data.desiredExchangeInfo || data.desiredExchangeInfo.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["desiredExchangeInfo"],
        message: "Describe what you would like in exchange",
      });
    }
  });

export const reportFormSchema = z.object({
  category: z.enum([
    "PROHIBITED_ITEM",
    "SUSPECTED_FRAUD",
    "HARASSMENT",
    "NO_SHOW",
  ]),
  explanation: z
    .string()
    .trim()
    .min(20, "Explanation must be at least 20 characters"),
});

export type ListingFormInput = z.infer<typeof listingFormSchema>;
export type ReportFormInput = z.infer<typeof reportFormSchema>;
