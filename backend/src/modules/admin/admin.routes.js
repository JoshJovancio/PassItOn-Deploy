import { Router } from "express";
import {
  getSystemMetrics,
  listUsers,
  updateUserRole,
  updateUserStatus,
} from "./admin.controller.js";
import {
  validateListUsersQuery,
  validateMetricsQuery,
  validateUpdateUserRole,
  validateUpdateUserStatus,
  validateUserIdParam,
} from "./admin.validator.js";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { authorizeRoles } from "../../middlewares/roleMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

// Strictly enforce ADMIN role on all /api/v1/admin/* routes (returns 403 Forbidden for non-admins)
router.use(authenticate, authorizeRoles("ADMIN"));

/**
 * @swagger
 * tags:
 *   - name: Admin
 *     description: Platform operations dashboard, system error logs, and user role/status administration (Admin only)
 */

/**
 * @swagger
 * /api/v1/admin/system/metrics:
 *   get:
 *     summary: View active platform volumes, recent audit logs, and 5xx server error stack traces (Admin only)
 *     tags: [Admin]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: errorLimit
 *         schema:
 *           type: integer
 *           default: 25
 *       - in: query
 *         name: auditLimit
 *         schema:
 *           type: integer
 *           default: 25
 *     responses:
 *       200:
 *         description: System metrics and error logs retrieved
 *       403:
 *         description: Forbidden (Admin role required)
 */
router.get(
  "/system/metrics",
  validateMetricsQuery,
  asyncHandler(getSystemMetrics),
);

/**
 * @swagger
 * /api/v1/admin/users:
 *   get:
 *     summary: Fetch paginated list of user accounts (Admin only)
 *     tags: [Admin]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *       - in: query
 *         name: role
 *         schema:
 *           type: string
 *           enum: [MEMBER, OPERATOR, ADMIN]
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ACTIVE, FLAGGED, SUSPENDED]
 *       - in: query
 *         name: isVerified
 *         schema:
 *           type: boolean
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
 *         description: Users retrieved
 *       403:
 *         description: Forbidden (Admin role required)
 */
router.get("/users", validateListUsersQuery, asyncHandler(listUsers));

/**
 * @swagger
 * /api/v1/admin/users/{id}/roles:
 *   patch:
 *     summary: Assign or revoke OPERATOR, MEMBER, or ADMIN role (Admin only)
 *     tags: [Admin]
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
 *             required: [role]
 *             properties:
 *               role:
 *                 type: string
 *                 enum: [MEMBER, OPERATOR, ADMIN]
 *     responses:
 *       200:
 *         description: User role updated and audited
 *       400:
 *         description: Cannot demote self
 *       403:
 *         description: Forbidden (Admin role required)
 *       404:
 *         description: User not found
 */
router.patch(
  "/users/:id/roles",
  validateUserIdParam,
  validateUpdateUserRole,
  asyncHandler(updateUserRole),
);

/**
 * @swagger
 * /api/v1/admin/users/{id}/status:
 *   patch:
 *     summary: Manage user account status (ACTIVE, FLAGGED, SUSPENDED) (Admin only)
 *     tags: [Admin]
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
 *             required: [status]
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, FLAGGED, SUSPENDED]
 *               reason:
 *                 type: string
 *     responses:
 *       200:
 *         description: User status updated and audited
 *       400:
 *         description: Cannot suspend self
 *       403:
 *         description: Forbidden (Admin role required)
 *       404:
 *         description: User not found
 */
router.patch(
  "/users/:id/status",
  validateUserIdParam,
  validateUpdateUserStatus,
  asyncHandler(updateUserStatus),
);

export default router;
