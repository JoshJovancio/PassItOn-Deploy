import { z } from "zod";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../utils/validate.js";

const roleEnum = z.enum(["MEMBER", "OPERATOR", "ADMIN"]);
const userStatusEnum = z.enum(["ACTIVE", "FLAGGED", "SUSPENDED"]);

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

const listUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: roleEnum.optional(),
  status: userStatusEnum.optional(),
  isVerified: optionalBoolean,
  page: optionalInt.refine((v) => v === undefined || v >= 1, {
    message: "page must be >= 1",
  }),
  limit: optionalInt.refine((v) => v === undefined || (v >= 1 && v <= 50), {
    message: "limit must be between 1 and 50",
  }),
});

const metricsQuerySchema = z.object({
  errorLimit: optionalInt.refine(
    (v) => v === undefined || (v >= 1 && v <= 100),
    { message: "errorLimit must be between 1 and 100" },
  ),
  auditLimit: optionalInt.refine(
    (v) => v === undefined || (v >= 1 && v <= 100),
    { message: "auditLimit must be between 1 and 100" },
  ),
});

const updateRoleSchema = z
  .object({
    role: roleEnum,
  })
  .strict();

const updateStatusSchema = z
  .object({
    status: userStatusEnum,
    reason: z.string().trim().max(500).optional(),
  })
  .strict();

const userIdParamSchema = z
  .object({
    id: z.string().uuid("User ID must be a valid UUID"),
  })
  .strict();

export const validateListUsersQuery = validateQuery(listUsersQuerySchema);
export const validateMetricsQuery = validateQuery(metricsQuerySchema);
export const validateUpdateUserRole = validateBody(updateRoleSchema);
export const validateUpdateUserStatus = validateBody(updateStatusSchema);
export const validateUserIdParam = validateParams(userIdParamSchema);
