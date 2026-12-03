import { Router } from "express";
import {
  getCurrentUser,
  login,
  logout,
  register,
  resendOtp,
  verifyOtp,
} from "./auth.controller.js";
import {
  validateLogin,
  validateRegister,
  validateResendOtp,
  validateVerifyOtp,
} from "./auth.validator.js";
import {
  authenticate,
  optionalAuthenticate,
} from "../../middlewares/authMiddleware.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

/**
 * @swagger
 * tags:
 *   - name: Auth
 *     description: Registration, 6-digit OTP verification, and session authentication
 */

/**
 * @swagger
 * /api/v1/auth/register:
 *   post:
 *     summary: Register a new MEMBER account and dispatch a 6-digit OTP
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName, email, phoneNumber, password]
 *             properties:
 *               fullName:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *                 example: Budi Santoso
 *               email:
 *                 type: string
 *                 format: email
 *                 example: budi@example.com
 *               phoneNumber:
 *                 type: string
 *                 example: "+6281234567890"
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 description: Minimum 8 characters with at least one number
 *                 example: Secret123
 *     responses:
 *       201:
 *         description: Registration successful; OTP generated
 *       400:
 *         description: Request validation failed
 *       409:
 *         description: Email is already registered
 */
router.post("/register", validateRegister, asyncHandler(register));

/**
 * @swagger
 * /api/v1/auth/login:
 *   post:
 *     summary: Authenticate with email and password
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: member@passiton.local
 *               password:
 *                 type: string
 *                 example: Member1234
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid email or password
 *       403:
 *         description: Account is suspended
 */
router.post("/login", validateLogin, asyncHandler(login));

/**
 * @swagger
 * /api/v1/auth/verify-otp:
 *   post:
 *     summary: Validate 6-digit email OTP to activate listing and transaction permissions
 *     tags: [Auth]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *       - {}
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Optional if already authenticated via cookie or Bearer token
 *                 example: budi@example.com
 *               code:
 *                 type: string
 *                 pattern: "^\\d{6}$"
 *                 example: "123456"
 *     responses:
 *       200:
 *         description: Account verified successfully
 *       400:
 *         description: Invalid, expired, or max-attempts exceeded OTP
 *       404:
 *         description: Account not found
 */
router.post(
  "/verify-otp",
  optionalAuthenticate,
  validateVerifyOtp,
  asyncHandler(verifyOtp),
);

/**
 * @swagger
 * /api/v1/auth/resend-otp:
 *   post:
 *     summary: Invalidate previous unused OTPs and dispatch a fresh 6-digit OTP
 *     tags: [Auth]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *       - {}
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 description: Optional if already authenticated via cookie or Bearer token
 *                 example: budi@example.com
 *     responses:
 *       200:
 *         description: New 6-digit OTP issued
 *       400:
 *         description: Account already verified or missing email
 *       404:
 *         description: Account not found
 */
router.post(
  "/resend-otp",
  optionalAuthenticate,
  validateResendOtp,
  asyncHandler(resendOtp),
);

/**
 * @swagger
 * /api/v1/auth/logout:
 *   post:
 *     summary: Clear authentication cookie
 *     tags: [Auth]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logout successful
 *       401:
 *         description: Authentication required
 */
router.post("/logout", authenticate, asyncHandler(logout));

/**
 * @swagger
 * /api/v1/auth/me:
 *   get:
 *     summary: Retrieve currently authenticated user
 *     tags: [Auth]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user retrieved
 *       401:
 *         description: Authentication required
 */
router.get("/me", authenticate, asyncHandler(getCurrentUser));

export default router;
