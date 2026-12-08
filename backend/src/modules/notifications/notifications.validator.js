import { z } from "zod";
import { validateParams, validateQuery } from "../../utils/validate.js";

const optionalInt = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  return Number(val);
}, z.number().int().optional());

const optionalBoolean = z.preprocess((val) => {
  if (val === "" || val === null || val === undefined) return undefined;
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "1") return true;
  if (val === "false" || val === "0") return false;
  return val;
}, z.boolean().optional());

const listNotificationsQuerySchema = z.object({
  unreadOnly: optionalBoolean,
  page: optionalInt.refine((v) => v === undefined || v >= 1, {
    message: "page must be >= 1",
  }),
  limit: optionalInt.refine((v) => v === undefined || (v >= 1 && v <= 50), {
    message: "limit must be between 1 and 50",
  }),
});

const notificationIdParamSchema = z
  .object({
    id: z.string().uuid("Notification ID must be a valid UUID"),
  })
  .strict();

export const validateListNotificationsQuery = validateQuery(
  listNotificationsQuerySchema,
);
export const validateNotificationIdParam = validateParams(
  notificationIdParamSchema,
);
