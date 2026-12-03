import { Router } from "express";
import {
  getReportById,
  listReports,
  resolveReport,
  submitReport,
} from "./moderation.controller.js";
import {
  validateCreateReport,
  validateListReportsQuery,
  validateReportIdParam,
  validateResolveReport,
} from "./moderation.validator.js";
import {
  authenticate,
  requireVerified,
} from "../../middlewares/authMiddleware.js";
import { authorizeRoles } from "../../middlewares/roleMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * tags:
 *   - name: Moderation
 *     description: Member incident reporting and Operator/Admin moderation resolution
 */

/**
 * @swagger
 * /api/v1/moderation/reports:
 *   post:
 *     summary: Submit an incident report against a listing or user (Verified Members)
 *     tags: [Moderation]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [category, explanation]
 *             properties:
 *               reportedUserId:
 *                 type: string
 *                 format: uuid
 *               reportedListingId:
 *                 type: string
 *                 format: uuid
 *               category:
 *                 type: string
 *                 enum: [PROHIBITED_ITEM, SUSPECTED_FRAUD, HARASSMENT, NO_SHOW]
 *               explanation:
 *                 type: string
 *                 minLength: 20
 *                 example: This listing appears to advertise prohibited items violating marketplace rules.
 *     responses:
 *       201:
 *         description: Report submitted for review
 *       400:
 *         description: Validation failed (< 20 chars or missing target)
 *       403:
 *         description: OTP verification required
 */
router.post(
  "/reports",
  requireVerified,
  validateCreateReport,
  asyncHandler(submitReport),
);

/**
 * @swagger
 * /api/v1/moderation/reports:
 *   get:
 *     summary: View incident reports queue (Operators & Admins only)
 *     tags: [Moderation]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, UNDER_REVIEW, RESOLVED, DISMISSED]
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *           enum: [PROHIBITED_ITEM, SUSPECTED_FRAUD, HARASSMENT, NO_SHOW]
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Incident reports retrieved
 *       403:
 *         description: Operator or Admin role required
 */
router.get(
  "/reports",
  authorizeRoles("OPERATOR", "ADMIN"),
  validateListReportsQuery,
  asyncHandler(listReports),
);

/**
 * @swagger
 * /api/v1/moderation/reports/{id}:
 *   get:
 *     summary: View single report details (Operators & Admins only)
 *     tags: [Moderation]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Report retrieved
 *       403:
 *         description: Operator or Admin role required
 *       404:
 *         description: Report not found
 */
router.get(
  "/reports/:id",
  authorizeRoles("OPERATOR", "ADMIN"),
  validateReportIdParam,
  asyncHandler(getReportById),
);

/**
 * @swagger
 * /api/v1/moderation/reports/{id}/resolve:
 *   patch:
 *     summary: Resolve a report and apply moderation action (Operators & Admins only)
 *     tags: [Moderation]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [action, resolutionNote]
 *             properties:
 *               action:
 *                 type: string
 *                 enum: [DISMISS, REMOVE_LISTING, FLAG_USER, SUSPEND_USER]
 *               resolutionNote:
 *                 type: string
 *                 example: Listing removed for violating marketplace policy.
 *     responses:
 *       200:
 *         description: Moderation action applied and logged
 *       400:
 *         description: Invalid action for report target
 *       403:
 *         description: Operator or Admin role required
 *       409:
 *         description: Report already resolved
 */
router.patch(
  "/reports/:id/resolve",
  authorizeRoles("OPERATOR", "ADMIN"),
  validateReportIdParam,
  validateResolveReport,
  asyncHandler(resolveReport),
);

export default router;
