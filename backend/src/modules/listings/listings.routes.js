import { Router } from "express";
import {
  createListing,
  deleteListing,
  getListingById,
  getMyListings,
  searchListings,
  updateListing,
} from "./listings.controller.js";
import {
  validateCreateListing,
  validateListingIdParam,
  validateMyListingsQuery,
  validateSearchListingsQuery,
  validateUpdateListing,
} from "./listings.validator.js";
import {
  authenticate,
  optionalAuthenticate,
  requireVerified,
} from "../../middlewares/authMiddleware.js";
import { uploadListingImages } from "../../middlewares/uploadMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Listings
 *     description: Item listing CRUD, keyword search, AND filtering, and Haversine geo-discovery
 */

/**
 * @swagger
 * /api/v1/listings:
 *   get:
 *     summary: Search and filter active listings with AND logic and Haversine proximity sorting
 *     tags: [Listings]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema:
 *           type: string
 *         description: Keyword search on title and description
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Category UUID or slug
 *       - in: query
 *         name: condition
 *         schema:
 *           type: string
 *           enum: [NEW, LIKE_NEW, USED_FAIR]
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [SALE, RENT, EXCHANGE, FREE]
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *       - in: query
 *         name: lat
 *         schema:
 *           type: number
 *       - in: query
 *         name: lng
 *         schema:
 *           type: number
 *       - in: query
 *         name: radius
 *         schema:
 *           type: number
 *         description: Search radius in km (defaults to user profile radius or 5 km)
 *       - in: query
 *         name: expandRadius
 *         schema:
 *           type: boolean
 *         description: Disable max radius cutoff while keeping Haversine distance sort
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
 *         description: Filtered listings sorted by proximity (never exposes raw owner coordinates)
 */
router.get(
  "/",
  optionalAuthenticate,
  validateSearchListingsQuery,
  asyncHandler(searchListings),
);

/**
 * @swagger
 * /api/v1/listings/my-listings:
 *   get:
 *     summary: Retrieve all listings posted by the authenticated user
 *     tags: [Listings]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [ACTIVE, RESERVED, UNAVAILABLE, ARCHIVED, REMOVED_BY_MOD]
 *     responses:
 *       200:
 *         description: User listings retrieved
 *       401:
 *         description: Authentication required
 */
router.get(
  "/my-listings",
  authenticate,
  validateMyListingsQuery,
  asyncHandler(getMyListings),
);

/**
 * @swagger
 * /api/v1/listings/{id}:
 *   get:
 *     summary: Retrieve single listing details with approximate area and distance
 *     tags: [Listings]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Listing retrieved
 *       404:
 *         description: Listing not found
 */
router.get(
  "/:id",
  optionalAuthenticate,
  validateListingIdParam,
  asyncHandler(getListingById),
);

/**
 * @swagger
 * /api/v1/listings:
 *   post:
 *     summary: Publish a new item listing (SALE, RENT, EXCHANGE, or FREE)
 *     tags: [Listings]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [title, description, categoryId, condition, transactionType]
 *             properties:
 *               title:
 *                 type: string
 *                 maxLength: 80
 *               description:
 *                 type: string
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               condition:
 *                 type: string
 *                 enum: [NEW, LIKE_NEW, USED_FAIR]
 *               transactionType:
 *                 type: string
 *                 enum: [SALE, RENT, EXCHANGE, FREE]
 *               price:
 *                 type: number
 *               pricePerDay:
 *                 type: number
 *               maxRentalDays:
 *                 type: integer
 *               desiredExchangeInfo:
 *                 type: string
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *               areaName:
 *                 type: string
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, description, categoryId, condition, transactionType, imageUrls]
 *             properties:
 *               title:
 *                 type: string
 *                 example: Canon EOS M50 Mirrorless Camera
 *               description:
 *                 type: string
 *                 example: Lightly used camera with kit lens and original charger.
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               condition:
 *                 type: string
 *                 enum: [NEW, LIKE_NEW, USED_FAIR]
 *               transactionType:
 *                 type: string
 *                 enum: [SALE, RENT, EXCHANGE, FREE]
 *               price:
 *                 type: number
 *                 example: 5500000
 *               pricePerDay:
 *                 type: number
 *               maxRentalDays:
 *                 type: integer
 *               desiredExchangeInfo:
 *                 type: string
 *               latitude:
 *                 type: number
 *                 example: -7.7713
 *               longitude:
 *                 type: number
 *                 example: 110.3775
 *               areaName:
 *                 type: string
 *                 example: Bulaksumur, Yogyakarta
 *               imageUrls:
 *                 type: array
 *                 items:
 *                   type: string
 *                 example: ["/uploads/listings/sample.jpg"]
 *     responses:
 *       201:
 *         description: Listing published successfully
 *       400:
 *         description: Validation failed or missing photo
 *       403:
 *         description: OTP verification required
 */
router.post(
  "/",
  authenticate,
  requireVerified,
  uploadListingImages,
  validateCreateListing,
  asyncHandler(createListing),
);

/**
 * @swagger
 * /api/v1/listings/{id}:
 *   put:
 *     summary: Edit an existing listing owned by the authenticated user
 *     tags: [Listings]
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
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               categoryId:
 *                 type: string
 *                 format: uuid
 *               condition:
 *                 type: string
 *                 enum: [NEW, LIKE_NEW, USED_FAIR]
 *               transactionType:
 *                 type: string
 *                 enum: [SALE, RENT, EXCHANGE, FREE]
 *               status:
 *                 type: string
 *                 enum: [ACTIVE, UNAVAILABLE, ARCHIVED]
 *               price:
 *                 type: number
 *               pricePerDay:
 *                 type: number
 *               maxRentalDays:
 *                 type: integer
 *               desiredExchangeInfo:
 *                 type: string
 *     responses:
 *       200:
 *         description: Listing updated successfully
 *       403:
 *         description: Forbidden (not owner or removed by moderation)
 *       404:
 *         description: Listing not found
 *       409:
 *         description: Listing is currently reserved
 */
router.put(
  "/:id",
  authenticate,
  requireVerified,
  validateListingIdParam,
  uploadListingImages,
  validateUpdateListing,
  asyncHandler(updateListing),
);

/**
 * @swagger
 * /api/v1/listings/{id}:
 *   delete:
 *     summary: Soft-delete / archive an existing listing owned by the authenticated user
 *     tags: [Listings]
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
 *         description: Listing archived successfully
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Listing not found
 *       409:
 *         description: Listing is currently reserved
 */
router.delete(
  "/:id",
  authenticate,
  requireVerified,
  validateListingIdParam,
  asyncHandler(deleteListing),
);

export default router;
