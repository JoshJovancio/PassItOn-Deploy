import { Router } from "express";
import {
  cancelOrDisputeTransaction,
  confirmTransactionComplete,
  createTransaction,
  decideTransaction,
  getTransactionById,
  listIncomingTransactions,
  listOutgoingTransactions,
  listTransactionHistory,
  updateTransactionMeeting,
} from "./transactions.controller.js";
import {
  validateCreateTransaction,
  validateListTransactionsQuery,
  validateTransactionCancel,
  validateTransactionDecision,
  validateTransactionIdParam,
  validateTransactionMeeting,
} from "./transactions.validator.js";
import {
  authenticate,
  requireVerified,
} from "../../middlewares/authMiddleware.js";
import {
  getTransactionMessages,
  validateListMessagesQuery,
} from "../chat/chat.controller.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

router.use(authenticate);

/**
 * @swagger
 * tags:
 *   - name: Transactions
 *     description: Transaction request lifecycle, meeting arrangement, dual confirmation, and audit history
 */

/**
 * @swagger
 * /api/v1/transactions:
 *   post:
 *     summary: Submit a transaction request for an active listing (SALE, RENT, EXCHANGE, or FREE)
 *     tags: [Transactions]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [listingId]
 *             properties:
 *               listingId:
 *                 type: string
 *                 format: uuid
 *               proposedRentalDays:
 *                 type: integer
 *                 description: Required for RENT listings
 *               rentalStartDate:
 *                 type: string
 *                 format: date-time
 *               rentalEndDate:
 *                 type: string
 *                 format: date-time
 *               offeredListingId:
 *                 type: string
 *                 format: uuid
 *                 description: Required for EXCHANGE listings (must be requester's ACTIVE listing)
 *               cashAgreementNote:
 *                 type: string
 *                 description: Required for SALE listings; optional pickup note for FREE
 *     responses:
 *       201:
 *         description: Transaction request submitted
 *       400:
 *         description: Validation failed or self-request
 *       403:
 *         description: OTP verification required
 *       409:
 *         description: Listing unavailable or duplicate pending request
 */
router.post(
  "/",
  requireVerified,
  validateCreateTransaction,
  asyncHandler(createTransaction),
);

/**
 * @swagger
 * /api/v1/transactions/incoming:
 *   get:
 *     summary: List transaction requests received on the user's listings
 *     tags: [Transactions]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [REQUESTED, ACCEPTED, REJECTED, IN_MEETING, COMPLETION_PENDING, COMPLETED, CANCELLED, DISPUTED]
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
 *         description: Incoming requests retrieved
 */
router.get(
  "/incoming",
  requireVerified,
  validateListTransactionsQuery,
  asyncHandler(listIncomingTransactions),
);

/**
 * @swagger
 * /api/v1/transactions/outgoing:
 *   get:
 *     summary: List transaction requests submitted by the authenticated user
 *     tags: [Transactions]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [REQUESTED, ACCEPTED, REJECTED, IN_MEETING, COMPLETION_PENDING, COMPLETED, CANCELLED, DISPUTED]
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
 *         description: Outgoing requests retrieved
 */
router.get(
  "/outgoing",
  requireVerified,
  validateListTransactionsQuery,
  asyncHandler(listOutgoingTransactions),
);

/**
 * @swagger
 * /api/v1/transactions/history:
 *   get:
 *     summary: View completed, cancelled, rejected, and disputed transactions with audit logs
 *     tags: [Transactions]
 *     security:
 *       - cookieAuth: []
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [COMPLETED, CANCELLED, REJECTED, DISPUTED]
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
 *         description: Transaction history retrieved
 */
router.get(
  "/history",
  requireVerified,
  validateListTransactionsQuery,
  asyncHandler(listTransactionHistory),
);

/**
 * @swagger
 * /api/v1/transactions/{id}:
 *   get:
 *     summary: Retrieve transaction details, progression state, and audit trail
 *     tags: [Transactions]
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
 *         description: Transaction retrieved
 *       403:
 *         description: Not a participant
 *       404:
 *         description: Transaction not found
 */
router.get(
  "/:id",
  validateTransactionIdParam,
  asyncHandler(getTransactionById),
);

/**
 * @swagger
 * /api/v1/transactions/{id}/decision:
 *   patch:
 *     summary: Owner accepts or rejects a pending transaction request
 *     tags: [Transactions]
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
 *             required: [decision]
 *             properties:
 *               decision:
 *                 type: string
 *                 enum: [ACCEPT, REJECT]
 *               rejectionReason:
 *                 type: string
 *     responses:
 *       200:
 *         description: Decision applied
 *       400:
 *         description: Invalid state
 *       403:
 *         description: Only the listing owner can decide
 */
router.patch(
  "/:id/decision",
  requireVerified,
  validateTransactionIdParam,
  validateTransactionDecision,
  asyncHandler(decideTransaction),
);

/**
 * @swagger
 * /api/v1/transactions/{id}/meeting:
 *   patch:
 *     summary: Propose, update, or lock handoff meeting location and schedule
 *     tags: [Transactions]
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
 *             required: [meetingLocation, meetingScheduledAt]
 *             properties:
 *               meetingLocation:
 *                 type: string
 *                 example: Kopi Kenangan Jakal KM 5
 *               meetingScheduledAt:
 *                 type: string
 *                 format: date-time
 *               lock:
 *                 type: boolean
 *                 description: When true, locks meeting details and transitions transaction to IN_MEETING
 *     responses:
 *       200:
 *         description: Meeting updated or locked
 *       400:
 *         description: Invalid state
 *       409:
 *         description: Meeting already locked
 */
router.patch(
  "/:id/meeting",
  requireVerified,
  validateTransactionIdParam,
  validateTransactionMeeting,
  asyncHandler(updateTransactionMeeting),
);

/**
 * @swagger
 * /api/v1/transactions/{id}/confirm-complete:
 *   post:
 *     summary: Confirm transaction completion after scheduled meeting time has passed
 *     tags: [Transactions]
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
 *         description: Confirmation recorded (COMPLETION_PENDING or COMPLETED)
 *       400:
 *         description: Meeting time has not passed yet or invalid state
 *       409:
 *         description: Party already confirmed
 */
router.post(
  "/:id/confirm-complete",
  requireVerified,
  validateTransactionIdParam,
  asyncHandler(confirmTransactionComplete),
);

/**
 * @swagger
 * /api/v1/transactions/{id}/cancel:
 *   post:
 *     summary: Cancel an active transaction or raise a dispute (releases reserved listings)
 *     tags: [Transactions]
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
 *             required: [reason]
 *             properties:
 *               type:
 *                 type: string
 *                 enum: [CANCEL, DISPUTE]
 *                 default: CANCEL
 *               reason:
 *                 type: string
 *                 example: Requester did not show up at the agreed time
 *     responses:
 *       200:
 *         description: Transaction cancelled or disputed
 *       400:
 *         description: Transaction already closed
 */
router.post(
  "/:id/cancel",
  requireVerified,
  validateTransactionIdParam,
  validateTransactionCancel,
  asyncHandler(cancelOrDisputeTransaction),
);

/**
 * @swagger
 * /api/v1/transactions/{id}/messages:
 *   get:
 *     summary: Fetch paginated Transaction Room conversation history (participants only)
 *     tags: [Transactions]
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
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *     responses:
 *       200:
 *         description: Transaction Room messages retrieved
 *       403:
 *         description: Not a participant or room not yet opened
 *       404:
 *         description: Transaction not found
 */
router.get(
  "/:id/messages",
  validateTransactionIdParam,
  validateListMessagesQuery,
  asyncHandler(getTransactionMessages),
);

export default router;
