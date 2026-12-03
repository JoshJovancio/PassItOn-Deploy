# PassItOn Backend Implementation Plan

> **Goal:** Evolve the current `backend/` starter template into the full PassItOn API & WebSocket server defined in `docs/database/ERD.dbml`, `PRD_XYZ_WebApp.pdf`, `XYZ_WebAPIDesign.pdf`, and `XYZ_WebArchitecture.pdf`.

---

## Current State & Gaps Identified

Inspecting `backend/` reveals the repository was bootstrapped from a `teksid` auth template:
1. **`backend/package.json`**: Missing `"type": "module"` (required for ESM `import`/`export` in `src/`).
2. **Prisma Schema (`backend/prisma/`)**: Currently only has `User` (with `name`, `password`, `role: Moderator/Administrator/User`) instead of the 12 tables and 11 enums in `docs/database/ERD.dbml`.
3. **Auth & Branding**: Uses `teksid_token` cookie name, `TEKSID API is healthy` health message, and lacks `phoneNumber`, `isVerified`, `OtpVerification`, and location fields.
4. **Missing Modules**: `users`, `categories`, `listings`, `transactions`, `notifications`, `moderation`, `admin`, WebSocket chat server, Geo/Haversine service, SMTP email service, Object Storage upload service, and 48-hour auto-completion scheduler.

---

## Phased Implementation Plan

### Phase 1: Foundation, Config & Database Schema
- [ ] **ESM & Package Fixes**:
  - Add `"type": "module"` to `backend/package.json`.
  - Install missing runtime dependencies as needed (`ws` or `socket.io` for WebSocket, `multer` for multipart image uploads, `nodemailer` for SMTP OTP).
  - Add `backend/jsconfig.json` (`checkJs: false`) if needed to silence TS7016 hints on untyped JS packages.
- [ ] **Environment & Branding Cleanup**:
  - Update `backend/src/config/env.js` and `.env.example` with `SMTP_*`, `GOOGLE_MAPS_API_KEY`, `STORAGE_*` (S3/GCS/local bucket), and `OTP_EXPIRY_MINUTES`.
  - Rename `teksid_token` cookie → `passiton_token` in `authMiddleware.js` and `auth.controller.js`.
  - Update health check message in `backend/src/app.js` to `"PassItOn API is healthy"`.
- [ ] **Prisma Schema (`backend/prisma/`)**:
  - Replace `enum.prisma` and `auth/user.prisma` and add modular `.prisma` files matching `docs/database/ERD.dbml` (including `FREE` in `TransactionType`, `OtpVerification.attempts`, `Transaction.rentalStartDate`/`rentalEndDate`/`closeReason`, performance indexes, `onDelete` rules, partial unique index on pending requests, and `Report` target check constraint):
    - `User`, `OtpVerification`
    - `Category`, `Listing`, `ListingImage`
    - `Transaction`, `TransactionAuditLog`, `TransactionMessage`
    - `Notification`
    - `Report`, `AdminAuditLog`, `SystemErrorLog`
  - Run `npx prisma migrate dev` and `npx prisma generate`.
  - Create `backend/prisma/seed.js` for default `Category` records and an initial `ADMIN` user.
- [ ] **Global Error Logging & Middlewares**:
  - Update `errorMiddleware.js` so `5xx` errors persist to `SystemErrorLog` (`statusCode`, `method`, `path`, `message`, `stackTrace`).
  - Add `requireVerified` middleware (blocks `isVerified === false` with `403`) and `requireActiveStatus` (blocks `SUSPENDED` users with `403`).

---

### Phase 2: Auth, OTP Verification & User Profile
- [ ] **Email / SMTP Service (`src/services/emailService.js`)**:
  - Send 6-digit OTP emails (with console/dev fallback when `NODE_ENV=development`).
- [ ] **Auth Module (`src/modules/auth/`)**:
  - Update `register` to require `fullName`, `email`, `phoneNumber`, `password` (≥ 8 chars + ≥ 1 number), create `OtpVerification` (expires in 10 mins), and send OTP.
  - Implement `POST /api/v1/auth/verify-otp` and `POST /api/v1/auth/resend-otp`.
  - Align `Role` checks with `MEMBER`, `OPERATOR`, `ADMIN`.
- [ ] **Users Module (`src/modules/users/`)**:
  - `GET /api/v1/users/profile` & `PATCH /api/v1/users/profile`
  - `PATCH /api/v1/users/profile/location` (validate radius `1–25 km`; optional Google Maps reverse-geocoding for `areaName`)
  - `GET /api/v1/users/dashboard/summary` (active listings, pending requests, unread notifications count)

---

### Phase 3: Categories, Object Storage & Listings Discovery
- [ ] **Categories Module (`src/modules/categories/`)**:
  - `GET /api/v1/categories` (public, active only)
  - `POST /api/v1/categories` & `PATCH /api/v1/categories/:id` (`ADMIN` only)
- [ ] **Storage & Geo Services**:
  - `src/services/storageService.js`: Upload/delete listing photos to Object Storage (or local `uploads/` behind an abstraction for dev).
  - `src/services/geoService.js`: Haversine distance calculation in km; strips raw coordinates from public listing/user DTOs and returns `areaName` + `distanceKm`.
- [ ] **Listings Module (`src/modules/listings/`)**:
  - `POST /api/v1/listings` (verified `MEMBER`, multipart image upload ≥ 1 photo, conditional `SALE`/`RENT`/`EXCHANGE`/`FREE` validation)
  - `GET /api/v1/listings` (keyword `q`, `AND` filters for `category`, `condition`, `type`, `minPrice`/`maxPrice`, Haversine radius filter + `expandRadius` toggle)
  - `GET /api/v1/listings/my-listings`
  - `GET /api/v1/listings/:id`
  - `PUT /api/v1/listings/:id` & `DELETE /api/v1/listings/:id` (soft-delete via `deletedAt` + `ARCHIVED`)

---

### Phase 4: Transactions, Audit Log & Auto-Completion
- [ ] **Transactions Module (`src/modules/transactions/`)**:
  - `POST /api/v1/transactions` (validate `ACTIVE` listing, non-owner, no duplicate pending request, type-specific fields; lock `offeredListingId` if `EXCHANGE` if applicable)
  - `GET /api/v1/transactions/incoming`, `/outgoing`, `/history`, `/:id`
  - `PATCH /api/v1/transactions/:id/decision` (`ACCEPT` reserves listing & opens room; `REJECT` releases barter item & records optional reason)
  - `PATCH /api/v1/transactions/:id/meeting` (propose/lock `meetingLocation` & `meetingScheduledAt` → `IN_MEETING`)
  - `POST /api/v1/transactions/:id/confirm-complete` (checks `meetingScheduledAt` passed; 1st confirm → `COMPLETION_PENDING` + `autoCompleteAt = +48h`; 2nd confirm → `COMPLETED` + `roomClosedAt`)
  - `POST /api/v1/transactions/:id/cancel` (cancel/dispute + release listing back to `ACTIVE`)
  - Helper to append `TransactionAuditLog` on every transition.
- [ ] **48-Hour Auto-Complete Worker (`src/jobs/autoCompleteTransactions.js`)**:
  - Periodic interval/cron checking `status = COMPLETION_PENDING` and `autoCompleteAt <= now()`, transitioning to `COMPLETED`, closing room, and writing audit log + notifications.

---

### Phase 5: Real-Time Transaction Room (WebSocket) & Notifications
- [ ] **Notifications Module (`src/modules/notifications/`)**:
  - Internal `notificationService.create(...)` called by transaction, chat, and moderation flows.
  - `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `PATCH /api/v1/notifications/read-all`.
- [ ] **Transaction Room REST & WebSocket (`src/modules/chat/` or `transactions/`)**:
  - `GET /api/v1/transactions/:id/messages` (participant-only, paginated)
  - Attach WebSocket server in `src/server.js` handling `/ws/transaction-room/:id`:
    - Authenticate JWT on upgrade/connection and verify participant (`ownerId` / `requesterId`).
    - Reject writes if room is closed (`COMPLETED`, `CANCELLED`, `DISPUTED`).
    - Handle `send_message` → persist `TransactionMessage` → broadcast `receive_message` → trigger `NEW_MESSAGE` notification.
    - Emit `room_closed` when transaction is finalized or cancelled.

---

### Phase 6: Moderation & Admin Portal
- [ ] **Moderation Module (`src/modules/moderation/`)**:
  - `POST /api/v1/moderation/reports` (verified `MEMBER`, min 20-char explanation, `ReportCategory` enum)
  - `GET /api/v1/moderation/reports` (`OPERATOR`, `ADMIN`)
  - `PATCH /api/v1/moderation/reports/:id/resolve` (`DISMISS`, `REMOVE_LISTING`, `FLAG_USER`, `SUSPEND_USER` + `AdminAuditLog` + `Notification`)
- [ ] **Admin Module (`src/modules/admin/`)**:
  - Strict `authorizeRoles("ADMIN")` on all `/api/v1/admin/*` routes.
  - `GET /api/v1/admin/system/metrics` (platform counts + `SystemErrorLog` 5xx traces)
  - `GET /api/v1/admin/users`
  - `PATCH /api/v1/admin/users/:id/roles` & `PATCH /api/v1/admin/users/:id/status` (with `AdminAuditLog`).

---

### Phase 7: Verification & Mounting
- [ ] Mount all `/api/v1/*` routers in `backend/src/app.js`.
- [ ] Verify end-to-end flows against `PRD_XYZ_WebApp.pdf` acceptance criteria (OTP gate, Haversine filtering, transaction state transitions, 48h auto-complete, WebSocket room close, `403` on `/admin/*` for non-admins).
