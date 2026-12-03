import { Router } from "express";
import {
  getDashboardSummary,
  getProfile,
  updateLocation,
  updateProfile,
} from "./users.controller.js";
import {
  validateUpdateLocation,
  validateUpdateProfile,
} from "./users.validator.js";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * tags:
 *   - name: Users
 *     description: User profile, geofenced location radius, and dashboard summary
 */

/**
 * @swagger
 * /api/v1/users/profile:
 *   get:
 *     summary: Fetch authenticated user's profile and location settings
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Profile retrieved
 *       401:
 *         description: Authentication required
 */
router.get("/profile", asyncHandler(getProfile));

/**
 * @swagger
 * /api/v1/users/profile:
 *   patch:
 *     summary: Update fullName, phoneNumber, or email
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: Budi Santoso
 *               phoneNumber:
 *                 type: string
 *                 example: "+6281234567891"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: budi.new@example.com
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *       400:
 *         description: Request validation failed
 *       401:
 *         description: Authentication required
 *       409:
 *         description: Email is already in use
 */
router.patch("/profile", validateUpdateProfile, asyncHandler(updateProfile));

/**
 * @swagger
 * /api/v1/users/profile/location:
 *   patch:
 *     summary: Set base coordinates, approximate areaName, and preferred search radius (1-25 km)
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [latitude, longitude]
 *             properties:
 *               latitude:
 *                 type: number
 *                 minimum: -90
 *                 maximum: 90
 *                 example: -7.7713
 *               longitude:
 *                 type: number
 *                 minimum: -180
 *                 maximum: 180
 *                 example: 110.3775
 *               areaName:
 *                 type: string
 *                 example: Bulaksumur, Yogyakarta
 *               searchRadiusKm:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 25
 *                 example: 10
 *     responses:
 *       200:
 *         description: Location and search radius updated successfully
 *       400:
 *         description: Request validation failed
 *       401:
 *         description: Authentication required
 */
router.patch(
  "/profile/location",
  validateUpdateLocation,
  asyncHandler(updateLocation),
);

/**
 * @swagger
 * /api/v1/users/dashboard/summary:
 *   get:
 *     summary: Fetch counts of active listings, pending requests, active transactions, and unread notifications
 *     tags: [Users]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard summary retrieved
 *       401:
 *         description: Authentication required
 */
router.get("/dashboard/summary", asyncHandler(getDashboardSummary));

export default router;
