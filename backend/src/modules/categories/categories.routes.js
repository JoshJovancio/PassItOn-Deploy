import { Router } from "express";
import {
  createCategory,
  listCategories,
  updateCategory,
} from "./categories.controller.js";
import {
  validateCategoryIdParam,
  validateCreateCategory,
  validateUpdateCategory,
} from "./categories.validator.js";
import {
  authenticate,
  optionalAuthenticate,
} from "../../middlewares/authMiddleware.js";
import { authorizeRoles } from "../../middlewares/roleMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Categories
 *     description: Predefined item categories and admin taxonomy management
 */

/**
 * @swagger
 * /api/v1/categories:
 *   get:
 *     summary: Fetch active predefined item categories
 *     tags: [Categories]
 *     parameters:
 *       - in: query
 *         name: includeInactive
 *         schema:
 *           type: boolean
 *         description: Admin-only flag to include retired categories
 *     responses:
 *       200:
 *         description: Categories retrieved
 */
router.get("/", optionalAuthenticate, asyncHandler(listCategories));

/**
 * @swagger
 * /api/v1/categories:
 *   post:
 *     summary: Create a new item category (Admin only)
 *     tags: [Categories]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:
 *                 type: string
 *                 example: Musical Instruments
 *               slug:
 *                 type: string
 *                 example: musical-instruments
 *     responses:
 *       201:
 *         description: Category created successfully
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin role required
 *       409:
 *         description: Category name or slug already exists
 */
router.post(
  "/",
  authenticate,
  authorizeRoles("ADMIN"),
  validateCreateCategory,
  asyncHandler(createCategory),
);

/**
 * @swagger
 * /api/v1/categories/{id}:
 *   patch:
 *     summary: Rename or retire an item category (Admin only)
 *     tags: [Categories]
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
 *               name:
 *                 type: string
 *               slug:
 *                 type: string
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Category updated successfully
 *       403:
 *         description: Admin role required
 *       404:
 *         description: Category not found
 */
router.patch(
  "/:id",
  authenticate,
  authorizeRoles("ADMIN"),
  validateCategoryIdParam,
  validateUpdateCategory,
  asyncHandler(updateCategory),
);

export default router;
