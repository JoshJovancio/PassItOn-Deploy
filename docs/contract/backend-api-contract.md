# PassItOn Backend API & WebSocket Contract

> **Source of truth:** Derived from `docs/database/ERD.dbml`, `docs/documents/PRD_XYZ_WebApp.pdf`, `docs/documents/XYZ_WebAPIDesign.pdf`, `docs/documents/XYZ_WebArchitecture.pdf`, and `docs/documents/XYZ_WebNavigation.pdf`, aligned with existing Express conventions in `backend/src/`.

---

## 1. General Conventions

### 1.1 Base URL & Versioning
- **HTTP Base Path:** `/api/v1`
- **Health Check:** `GET /api/health`
- **Swagger UI (non-production):** `GET /api-docs` (`GET /api-docs.json` for raw OpenAPI 3.0 spec)
- **WebSocket Path:** `/ws/transaction-room/:id` (`ws://` in dev, `wss://` in production)
- **Dev Seed Accounts (Password: `Password123`):**
  - `ADMIN`: `admin@gmail.com`
  - `OPERATOR`: `operator@gmail.com`
  - `MEMBER`: `member@gmail.com`

### 1.2 Standard Response Envelope
Matches `backend/src/utils/apiResponse.js`:

**Success:**
```json
{
  "success": true,
  "message": "Human-readable status message",
  "data": {}
}
```
*(Note: `data` is omitted when there is no payload, e.g. `logout`.)*

**Error:**
```json
{
  "success": false,
  "message": "Human-readable error message",
  "errors": {}
}
```
*(Note: `errors` is optional; used for field-level Zod validation errors or development stack details.)*

### 1.3 Authentication & Session Transport
- **JWT (`HS256`)** delivered via **HTTP-only cookie** (`passiton_token`, use `credentials: "include"` from Next.js) **or** `Authorization: Bearer <token>` header.
- Auth endpoints (`register`, `login`, `verify-otp`) set the `passiton_token` cookie **and** return `{ user, token }` in `data`.
- **Roles (`Role` enum):** `MEMBER`, `OPERATOR`, `ADMIN`.
- **Account Status (`UserStatus` enum):** `ACTIVE`, `FLAGGED`, `SUSPENDED`.
  - `SUSPENDED` users are blocked from authenticated actions (`403 Forbidden`).
- **Verification Gate (`isVerified`):**
  - Unverified `MEMBER` accounts (`isVerified === false`) can authenticate, view profile, and verify/resend OTP, **but are blocked (`403 Forbidden`)** from creating listings, submitting transaction requests, and reporting.

### 1.4 Standard HTTP Status Codes
| Code | Meaning |
| :--- | :--- |
| `200` | Success (read, update, action) |
| `201` | Resource created |
| `400` | Validation error / malformed JSON / invalid state transition |
| `401` | Missing, expired, or invalid JWT |
| `403` | Insufficient role, unverified account, suspended account, or non-participant access |
| `404` | Resource not found |
| `409` | Conflict (duplicate email, duplicate pending request, listing no longer `ACTIVE`) |
| `500` | Internal server error (logged to `SystemErrorLog`) |

---

## 2. Enums Reference (from `ERD.dbml`)

- **Role:** `MEMBER | OPERATOR | ADMIN`
- **UserStatus:** `ACTIVE | FLAGGED | SUSPENDED`
- **ItemCondition:** `NEW | LIKE_NEW | USED_FAIR`
- **TransactionType:** `SALE | RENT | EXCHANGE | FREE`
- **ListingStatus:** `ACTIVE | RESERVED | UNAVAILABLE | ARCHIVED | REMOVED_BY_MOD`
- **TransactionStatus:** `REQUESTED | ACCEPTED | REJECTED | IN_MEETING | COMPLETION_PENDING | COMPLETED | CANCELLED | DISPUTED`
- **MessageDeliveryStatus:** `SENT | DELIVERED | READ`
- **NotificationType:** `NEW_REQUEST | REQUEST_ACCEPTED | REQUEST_REJECTED | NEW_MESSAGE | STATUS_CHANGED | MODERATION_ACTION`
- **ReportCategory:** `PROHIBITED_ITEM | SUSPECTED_FRAUD | HARASSMENT | NO_SHOW`
- **ReportStatus:** `PENDING | UNDER_REVIEW | RESOLVED | DISMISSED`
- **ModerationAction:** `DISMISS | REMOVE_LISTING | FLAG_USER | SUSPEND_USER`

---

## 3. REST Endpoints

### 3.1 Categories (`/api/v1/categories`)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/categories` | Public | Fetch all active predefined item categories (`isActive: true`). |
| `POST` | `/api/v1/categories` | `ADMIN` | Create a new category (`name`, `slug`). *(Admin taxonomy management per PRD)* |
| `PATCH` | `/api/v1/categories/:id` | `ADMIN` | Rename or retire (`isActive: false`) a category without breaking existing listings. |

**`GET /api/v1/categories` Response (`200`):**
```json
{
  "success": true,
  "message": "Categories retrieved",
  "data": {
    "categories": [
      { "id": "uuid", "name": "Electronics", "slug": "electronics", "isActive": true }
    ]
  }
}
```

---

### 3.2 Authentication (`/api/v1/auth`)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a new `MEMBER` account and dispatch a 6-digit email OTP. |
| `POST` | `/api/v1/auth/login` | Public | Authenticate with email & password; sets auth cookie + returns user. |
| `POST` | `/api/v1/auth/verify-otp` | Public / Auth | Validate 6-digit OTP; marks `User.isVerified = true` and issues JWT. |
| `POST` | `/api/v1/auth/resend-otp` | Public / Auth | Generate a new 6-digit OTP (invalidating prior unused codes) and send email. |
| `POST` | `/api/v1/auth/logout` | Authenticated | Clear auth cookie. |
| `GET` | `/api/v1/auth/me` | Authenticated | Return current authenticated user profile. |

**`POST /api/v1/auth/register` Body:**
- `fullName`: `string` (non-empty)
- `email`: `string` (valid email, unique)
- `phoneNumber`: `string` (valid phone format)
- `password`: `string` (min 8 chars, at least 1 number)

**`POST /api/v1/auth/verify-otp` Body:**
- `email`: `string` (or derived from authenticated user)
- `code`: `string` (exactly 6 digits)
- **Errors:** `400` if expired, already used (`usedAt != null`), mismatched, or max verification attempts exceeded (`attempts >= 5`).

---

### 3.3 Users & Profile (`/api/v1/users`)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/profile` | Authenticated | Fetch current user's account info & location preferences. |
| `PATCH` | `/api/v1/users/profile` | Authenticated | Update `fullName`, `phoneNumber`, or `email`. |
| `PATCH` | `/api/v1/users/profile/location` | Authenticated | Set base `latitude`, `longitude`, `areaName`, and `searchRadiusKm` (`1`–`25`). |
| `GET` | `/api/v1/users/dashboard/summary` | Authenticated | Fetch counts of active listings, pending incoming/outgoing requests, and unread notifications. |

**Privacy Rule (PRD):**
- Public/other-user responses must **never** expose raw `latitude`, `longitude`, or exact street address—only `areaName` and calculated approximate distance (`distanceKm`).

**`GET /api/v1/users/dashboard/summary` Response (`200`):**
```json
{
  "success": true,
  "message": "Dashboard summary retrieved",
  "data": {
    "summary": {
      "activeListingsCount": 3,
      "reservedListingsCount": 1,
      "pendingIncomingRequestsCount": 2,
      "pendingOutgoingRequestsCount": 1,
      "activeTransactionsCount": 1,
      "unreadNotificationsCount": 4
    }
  }
}
```

**`PATCH /api/v1/users/profile/location` Body:**
- `latitude`: `number` (`-90` to `90`)
- `longitude`: `number` (`-180` to `180`)
- `areaName`: `string` (optional — auto-resolved via Google Maps Platform to approximate neighborhood/city when omitted)
- `searchRadiusKm`: `integer` (`1` to `25`, default `5`)

---

### 3.4 Listings, Search & Discovery (`/api/v1/listings`)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/listings` | Public / Optional Auth | Search & filter `ACTIVE` listings with `AND` logic + Haversine distance filtering/sorting. |
| `GET` | `/api/v1/listings/my-listings` | Authenticated | View all listings posted by the authenticated user (any status except hard-deleted). |
| `GET` | `/api/v1/listings/:id` | Public / Optional Auth | Retrieve single listing details, images, owner summary, and approximate area/distance. |
| `POST` | `/api/v1/listings` | Verified `MEMBER` | Create a new listing with ≥ 1 image uploaded to Object Storage. |
| `PUT` | `/api/v1/listings/:id` | Verified Owner | Update title, description, category, condition, pricing/rental/exchange terms, or status (`ACTIVE`/`UNAVAILABLE`/`ARCHIVED`). |
| `DELETE` | `/api/v1/listings/:id` | Verified Owner | Soft-delete (`deletedAt = now()`, `status = ARCHIVED`) an existing listing. |

**`GET /api/v1/listings` Query Parameters:**
- `q`: `string` (keyword match on `title` / `description`)
- `category`: `uuid` (categoryId) or `slug`
- `condition`: `NEW | LIKE_NEW | USED_FAIR`
- `type`: `SALE | RENT | EXCHANGE | FREE`
- `minPrice`, `maxPrice`: `number`
- `lat`, `lng`: `number` (defaults to authenticated user's saved coordinates if omitted)
- `radius`: `number` (in km; defaults to user's `searchRadiusKm` or `5`)
- `expandRadius`: `boolean` (`true` disables the max-radius cutoff while still sorting by Haversine distance)
- `page`, `limit`: pagination (default `page=1`, `limit=20`)

**`POST /api/v1/listings` Validation Rules (PRD):**
- `title`: `string` (required, max 80 chars)
- `description`: `string` (required)
- `categoryId`: `uuid` (must exist and `isActive: true`)
- `condition`: `ItemCondition`
- `transactionType`: `TransactionType`
- `images`: ≥ 1 uploaded image via `multipart/form-data` (`images` field, max 5 files, JPEG/PNG/WebP, max 5 MB each; stored in Cloudflare R2) or JSON `imageUrls` array.
- Conditional fields by `transactionType`:
  - `SALE`: `price` (`decimal >= 0`, required)
  - `RENT`: `pricePerDay` (`decimal > 0`, required), `maxRentalDays` (`int >= 1`, required)
  - `EXCHANGE`: `desiredExchangeInfo` (`string`, required)
  - `FREE`: no price, rental, or exchange fields required (`price` = `null`)
- `latitude`, `longitude`, `areaName`: optional if already configured on user profile; if `lat`/`lng` are sent without `areaName`, Google Maps reverse-geocoding auto-populates an approximate `areaName`.

**`GET /api/v1/listings` Response (`200`):**
```json
{
  "success": true,
  "message": "Listings retrieved",
  "data": {
    "listings": [],
    "pagination": { "page": 1, "limit": 20, "total": 0, "totalPages": 1 },
    "searchContext": { "hasLocation": true, "radiusKm": 5, "expandRadius": false }
  }
}
```

---

### 3.5 Transactions (`/api/v1/transactions`)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/transactions` | Verified `MEMBER` | Submit a transaction request for an `ACTIVE` listing. |
| `GET` | `/api/v1/transactions/incoming` | Verified `MEMBER` | List requests received on the user's listings. |
| `GET` | `/api/v1/transactions/outgoing` | Verified `MEMBER` | List requests submitted by the user. |
| `GET` | `/api/v1/transactions/history` | Verified `MEMBER` | View completed, cancelled, rejected, and disputed transactions + audit logs. |
| `GET` | `/api/v1/transactions/:id` | Participant (`ownerId` or `requesterId`) | Retrieve transaction detail, progression state, and `TransactionAuditLog`. |
| `PATCH` | `/api/v1/transactions/:id/decision` | Listing Owner | Accept or reject a `REQUESTED` transaction. |
| `PATCH` | `/api/v1/transactions/:id/meeting` | Participant | Propose, update, or lock handoff `meetingLocation` and `meetingScheduledAt` (moves `ACCEPTED` → `IN_MEETING` when locked). |
| `POST` | `/api/v1/transactions/:id/confirm-complete` | Participant | Confirm handoff completion (allowed after `meetingScheduledAt` has passed). |
| `POST` | `/api/v1/transactions/:id/cancel` | Participant | Cancel or raise a dispute (`CANCELLED` / `DISPUTED`); releases listing back to `ACTIVE` if applicable. |

**Transaction Business Rules & State Machine:**
1. **Create (`POST /api/v1/transactions`):**
   - Listing must be `ACTIVE` and `deletedAt === null`.
   - Requester cannot be `listing.ownerId` (`400`).
   - Block duplicate pending (`REQUESTED`) request for the same `(listingId, requesterId)` (`409`).
   - Type-specific required inputs:
     - `RENT`: `proposedRentalDays` (`1 <= proposedRentalDays <= listing.maxRentalDays`), optional `rentalStartDate` & `rentalEndDate`.
     - `EXCHANGE`: `offeredListingId` (must belong to requester and be `ACTIVE`).
     - `SALE`: `cashAgreementNote` (required).
     - `FREE`: no price/rental/barter fields required (optional pickup note).
   - Creates `TransactionAuditLog` (`previousStatus: null`, `newStatus: REQUESTED`) and `Notification` (`NEW_REQUEST`) for owner.
2. **Decision (`PATCH /api/v1/transactions/:id/decision`):**
   - Body: `{ "decision": "ACCEPT" | "REJECT", "rejectionReason"?: string }`
   - `ACCEPT`: Transaction → `ACCEPTED`; target `Listing.status` → `RESERVED`; rejects or blocks competing requests; creates `Notification` (`REQUEST_ACCEPTED`); opens Transaction Room.
   - `REJECT`: Transaction → `REJECTED`; stores optional `rejectionReason`; releases any locked `offeredListingId`; creates `Notification` (`REQUEST_REJECTED`).
3. **Completion (`POST /api/v1/transactions/:id/confirm-complete`):**
   - Requires `meetingScheduledAt` to be in the past.
   - Sets `ownerConfirmedAt` or `requesterConfirmedAt`.
   - First confirmation transitions status → `COMPLETION_PENDING` and sets `autoCompleteAt = now() + 48 hours`.
   - Second confirmation (both confirmed) OR 48-hour background job expiry without dispute transitions status → `COMPLETED`, sets `roomClosedAt = now()`, and preserves record in history.
4. **Every state change** appends an immutable `TransactionAuditLog` row (`triggeringUserId`, `previousStatus`, `newStatus`, `note`, `createdAt`).

---

### 3.6 Transaction Room & Messages (`/api/v1/transactions/:id/messages` & WebSocket)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/transactions/:id/messages` | Participant only | Fetch paginated conversation history for the Transaction Room. |

**Access Rules:**
- Only `transaction.ownerId` or `transaction.requesterId` may connect/read (`403` otherwise).
- Available once status is `ACCEPTED`, `IN_MEETING`, or `COMPLETION_PENDING`.
- Permanently read-only (sending blocked) once status is `COMPLETED`, `CANCELLED`, or `DISPUTED` (`roomClosedAt != null`).

**`GET /api/v1/transactions/:id/messages` Response (`200`):**
```json
{
  "success": true,
  "message": "Transaction Room messages retrieved",
  "data": {
    "transactionId": "uuid",
    "status": "ACCEPTED",
    "roomOpen": true,
    "roomClosedAt": null,
    "messages": [],
    "pagination": { "page": 1, "limit": 50, "total": 0, "totalPages": 1 }
  }
}
```

**WebSocket Contract (`/ws/transaction-room/:id`):**
- **Auth on Handshake:** Validates JWT from `passiton_token` cookie, `Authorization: Bearer <token>` header, or `?token=<jwt>` query param; verifies user is `ownerId` or `requesterId` (`401`/`403` on failure).
- **Wire Envelope:** Every message is JSON `{ "event": "<name>", "data": { ... } }`.
- **Inbound Events (Client → Server):**
  - `send_message`: `{ "event": "send_message", "data": { "content": "string (1-2000 chars)" } }`
    - Persists `TransactionMessage` (`deliveryStatus: "DELIVERED"` if recipient is connected, else `"SENT"`), broadcasts `receive_message` to room participants, and triggers `Notification` (`NEW_MESSAGE`) for the other participant.
  - `mark_read`: `{ "event": "mark_read", "data": { "messageIds": ["uuid"] } }` (updates `deliveryStatus` to `"READ"` and broadcasts `messages_read`).
- **Outbound Events (Server → Client):**
  - `receive_message`: `{ "event": "receive_message", "data": { "id": "uuid", "transactionId": "uuid", "senderId": "uuid", "content": "string", "deliveryStatus": "SENT | DELIVERED | READ", "createdAt": "ISO-8601", "sender": { "id": "uuid", "fullName": "string" } } }`
  - `messages_read`: `{ "event": "messages_read", "data": { "transactionId": "uuid", "messageIds": ["uuid"], "readBy": "uuid", "updatedCount": 1 } }`
  - `room_closed`: `{ "event": "room_closed", "data": { "transactionId": "uuid", "status": "COMPLETED | CANCELLED | DISPUTED", "roomClosedAt": "ISO-8601" } }`
  - `error`: `{ "event": "error", "message": "Human-readable error message" }`

---

### 3.7 Notifications (`/api/v1/notifications`)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/notifications` | Authenticated | List user's notifications (newest first) + `unreadCount`. |
| `PATCH` | `/api/v1/notifications/:id/read` | Owner of notification | Mark a single notification as read (`isRead: true`). |
| `PATCH` | `/api/v1/notifications/read-all` | Authenticated | Mark all notifications for the current user as read. |

---

### 3.8 Moderation & Incident Reports (`/api/v1/moderation`)
| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/moderation/reports` | Verified `MEMBER` | Submit a report against a listing or user. |
| `GET` | `/api/v1/moderation/reports` | `OPERATOR`, `ADMIN` | View pending/under-review/resolved reports with reported listing/user details. |
| `GET` | `/api/v1/moderation/reports/:id` | `OPERATOR`, `ADMIN` | View single incident report details. |
| `PATCH` | `/api/v1/moderation/reports/:id/resolve` | `OPERATOR`, `ADMIN` | Resolve a report with a `ModerationAction`. |

**`POST /api/v1/moderation/reports` Body:**
- `reportedUserId` (`uuid`, optional) and/or `reportedListingId` (`uuid`, optional — at least one required)
- `category`: `PROHIBITED_ITEM | SUSPECTED_FRAUD | HARASSMENT | NO_SHOW`
- `explanation`: `string` (min 20 characters per PRD)

**`PATCH /api/v1/moderation/reports/:id/resolve` Body:**
- `action`: `DISMISS | REMOVE_LISTING | FLAG_USER | SUSPEND_USER`
- `resolutionNote`: `string`
- **Side Effects:**
  - `REMOVE_LISTING`: Sets `Listing.status = REMOVED_BY_MOD`.
  - `FLAG_USER`: Sets `User.status = FLAGGED`.
  - `SUSPEND_USER`: Sets `User.status = SUSPENDED`.
  - `DISMISS`: Sets `Report.status = DISMISSED`; others set `Report.status = RESOLVED`.
  - Creates `Notification` (`MODERATION_ACTION`) and `AdminAuditLog` entry.

---

### 3.9 Administration (`/api/v1/admin`)
All `/api/v1/admin/*` routes strictly require `ADMIN` role (`403 Forbidden` for `MEMBER` and `OPERATOR`).

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/system/metrics` | `ADMIN` | View active platform volumes (users, listings, active transactions) and `SystemErrorLog` (5xx stack traces). |
| `GET` | `/api/v1/admin/users` | `ADMIN` | List/search user accounts with role, status, and verification state. |
| `PATCH` | `/api/v1/admin/users/:id/roles` | `ADMIN` | Assign or revoke `OPERATOR` / `MEMBER` / `ADMIN` role. |
| `PATCH` | `/api/v1/admin/users/:id/status` | `ADMIN` | Update user account status (`ACTIVE`, `FLAGGED`, `SUSPENDED`). |

**Auditability:** Every role or status change writes an immutable `AdminAuditLog` record (`adminId`, `action`, `targetType`, `targetId`, `metadata`).
