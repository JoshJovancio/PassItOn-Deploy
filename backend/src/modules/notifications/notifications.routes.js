import { Router } from "express";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notifications.controller.js";
import {
  validateListNotificationsQuery,
  validateNotificationIdParam,
} from "./notifications.validator.js";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * tags:
 *   - name: Notifications
 *     description: Alert feed and unread badge management for requests, messages, and status updates
 */

/**
 * @swagger
 * /api/v1/notifications:
 *   get:
 *     summary: View user notifications (newest first) with unread badge count
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: unreadOnly
 *         schema:
 *           type: boolean
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *     responses:
 *       200:
 *         description: Notifications retrieved
 *       401:
 *         description: Authentication required
 */
router.get(
  "/",
  validateListNotificationsQuery,
  asyncHandler(listNotifications),
);

/**
 * @swagger
 * /api/v1/notifications/read-all:
 *   patch:
 *     summary: Mark all unread notifications as read
 *     tags: [Notifications]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All notifications marked as read
 */
router.patch("/read-all", asyncHandler(markAllNotificationsRead));

/**
 * @swagger
 * /api/v1/notifications/{id}/read:
 *   patch:
 *     summary: Mark a single notification as read
 *     tags: [Notifications]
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
 *         description: Notification marked as read
 *       403:
 *         description: Notification belongs to another user
 *       404:
 *         description: Notification not found
 */
router.patch(
  "/:id/read",
  validateNotificationIdParam,
  asyncHandler(markNotificationRead),
);

export default router;
