# PassItOn Frontend Integration Brief & Contract (`frontend/` → `backend/`)

> **Status:** Backend is 100% implemented and verified (35 REST endpoints + WebSocket Transaction Room + 34/34 passing Jest tests).
> **Full API Reference:** [backend-api-contract.md](./backend-api-contract.md) | **Live Swagger UI (dev):** `http://localhost:5001/api-docs`

---

## 1. Environment & Connection Setup (`frontend/.env.local`)

```env
NEXT_PUBLIC_API_URL=http://localhost:5001
NEXT_PUBLIC_WS_URL=ws://localhost:5001
```

### HTTP Client Requirements
- Always send `credentials: "include"` on `fetch` (or `withCredentials: true` in Axios) so the HTTP-only `passiton_token` cookie is automatically sent and cleared across requests.
- `Authorization: Bearer <token>` is also supported (the `token` is returned alongside `user` on `register`, `login`, and `verify-otp` if you need it for SSR or WebSocket `?token=` fallback).
- Every endpoint returns:
  - Success: `{ success: true, message: string, data?: T }`
  - Error: `{ success: false, message: string, errors?: Record<string, string> }`
- **Global Error Handling in UI:**
  - `401`: Redirect to `/login` (session expired / missing).
  - `403` with `user.isVerified === false`: Redirect to `/verify-otp` modal/page.
  - `403` on `/admin/*` or `/moderation/*`: Show "Access Denied" / redirect to dashboard.
  - `400`: Map `errors` object directly to form field error messages.

---

## 2. Seeded Dev Accounts (Password: `Password123`)

| Role | Email | Capabilities |
| :--- | :--- | :--- |
| `ADMIN` | `admin@gmail.com` | Full Admin Portal (`/admin/*`), Moderation Desk, Categories, Member features |
| `OPERATOR` | `operator@gmail.com` | Moderation Desk (`/moderation/*`), Member features |
| `MEMBER` | `member@gmail.com` | Verified member (can post listings, request items, use Transaction Room, report) |

---

## 3. Core TypeScript Interfaces (Exact Backend Shapes)

```ts
export type Role = "MEMBER" | "OPERATOR" | "ADMIN";
export type UserStatus = "ACTIVE" | "FLAGGED" | "SUSPENDED";
export type ItemCondition = "NEW" | "LIKE_NEW" | "USED_FAIR";
export type TransactionType = "SALE" | "RENT" | "EXCHANGE" | "FREE";
export type ListingStatus = "ACTIVE" | "RESERVED" | "UNAVAILABLE" | "ARCHIVED" | "REMOVED_BY_MOD";
export type TransactionStatus =
  | "REQUESTED"
  | "ACCEPTED"
  | "REJECTED"
  | "IN_MEETING"
  | "COMPLETION_PENDING"
  | "COMPLETED"
  | "CANCELLED"
  | "DISPUTED";
export type MessageDeliveryStatus = "SENT" | "DELIVERED" | "READ";
export type NotificationType =
  | "NEW_REQUEST"
  | "REQUEST_ACCEPTED"
  | "REQUEST_REJECTED"
  | "NEW_MESSAGE"
  | "STATUS_CHANGED"
  | "MODERATION_ACTION";
export type ReportCategory = "PROHIBITED_ITEM" | "SUSPECTED_FRAUD" | "HARASSMENT" | "NO_SHOW";
export type ReportStatus = "PENDING" | "UNDER_REVIEW" | "RESOLVED" | "DISMISSED";
export type ModerationAction = "DISMISS" | "REMOVE_LISTING" | "FLAG_USER" | "SUSPEND_USER";

export interface User {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  role: Role;
  status: UserStatus;
  isVerified: boolean;
  latitude: number | null;
  longitude: number | null;
  areaName: string | null;
  searchRadiusKm: number; // 1–25
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
}

export interface ListingImage {
  id: string;
  imageUrl: string;
  displayOrder: number;
}

export interface Listing {
  id: string;
  ownerId: string;
  categoryId: string;
  title: string;
  description: string;
  condition: ItemCondition;
  transactionType: TransactionType;
  status: ListingStatus;
  price: number | null;
  pricePerDay: number | null;
  maxRentalDays: number | null;
  desiredExchangeInfo: string | null;
  areaName: string;
  distanceKm: number | null; // Computed via Haversine when viewer has location
  latitude?: number;  // Present ONLY for owner or ADMIN/OPERATOR
  longitude?: number; // Present ONLY for owner or ADMIN/OPERATOR
  category?: Pick<Category, "id" | "name" | "slug">;
  owner?: { id: string; fullName: string; areaName: string | null; isVerified: boolean };
  images: ListingImage[];
  createdAt: string;
  updatedAt: string;
}

export interface TransactionAuditLog {
  id: string;
  triggeringUserId: string | null; // null = system 48h auto-complete
  previousStatus: TransactionStatus | null;
  newStatus: TransactionStatus;
  note: string | null;
  createdAt: string;
}

export interface Transaction {
  id: string;
  listingId: string;
  ownerId: string;
  requesterId: string;
  transactionType: TransactionType;
  status: TransactionStatus;
  proposedRentalDays: number | null;
  rentalStartDate: string | null;
  rentalEndDate: string | null;
  offeredListingId: string | null;
  cashAgreementNote: string | null;
  rejectionReason: string | null;
  closeReason: string | null;
  meetingLocation: string | null;
  meetingScheduledAt: string | null;
  meetingLocked: boolean;
  roomClosedAt: string | null;
  ownerConfirmedAt: string | null;
  requesterConfirmedAt: string | null;
  autoCompleteAt: string | null;
  listing: Partial<Listing>;
  offeredListing: Partial<Listing> | null;
  owner: { id: string; fullName: string; areaName: string | null; isVerified: boolean };
  requester: { id: string; fullName: string; areaName: string | null; isVerified: boolean };
  auditLogs: TransactionAuditLog[];
  createdAt: string;
  updatedAt: string;
}

export interface TransactionMessage {
  id: string;
  transactionId: string;
  senderId: string;
  content: string;
  deliveryStatus: MessageDeliveryStatus;
  createdAt: string;
  sender: { id: string; fullName: string };
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedTransactionId: string | null;
  isRead: boolean;
  createdAt: string;
}
```

---

## 4. Screen-by-Screen Endpoint Mapping

### 4.1 Auth & Onboarding
- **Register Page:** `POST /api/v1/auth/register` (`fullName`, `email`, `phoneNumber`, `password` ≥ 8 chars + 1 number) → redirects to **OTP Verification Page**.
- **OTP Verification Page:**
  - `POST /api/v1/auth/verify-otp` (`{ code }`, `email` optional when cookie is present; max 5 attempts).
  - `POST /api/v1/auth/resend-otp` (`{}` or `{ email }`).
- **Login Page:** `POST /api/v1/auth/login` → route by `user.role`:
  - `ADMIN` → `/admin`
  - `OPERATOR` → `/moderation`
  - `MEMBER` (`isVerified === false`) → `/verify-otp`
  - `MEMBER` (`isVerified === true`) → `/dashboard`
- **Session Boot / Navbar:** `GET /api/v1/auth/me` & `POST /api/v1/auth/logout`.

### 4.2 Public Discovery & Listings
- **Home / Browse Items:**
  - `GET /api/v1/categories` (category chips/dropdown)
  - `GET /api/v1/listings?q=&category=&condition=&type=&minPrice=&maxPrice=&lat=&lng=&radius=&expandRadius=&page=&limit=`
  - Display `listing.areaName` and `listing.distanceKm` (e.g. `"2.3 km away"`). Include an **"Expand Radius"** toggle wired to `expandRadius=true`.
- **Listing Detail:**
  - `GET /api/v1/listings/:id`
  - **"Request Item" modal** (verified members only, hidden if `user.id === listing.ownerId` or `listing.status !== "ACTIVE"`):
    - `SALE`: requires `cashAgreementNote`
    - `RENT`: requires `proposedRentalDays` (`<= listing.maxRentalDays`), optional `rentalStartDate` & `rentalEndDate`
    - `EXCHANGE`: dropdown of requester's `ACTIVE` listings (`GET /api/v1/listings/my-listings?status=ACTIVE`) → sends `offeredListingId`
    - `FREE`: optional pickup note (`cashAgreementNote`)
    - Submits to `POST /api/v1/transactions`.
  - **"Report Listing" modal** (verified members only): `POST /api/v1/moderation/reports` (`reportedListingId`, `category`, `explanation` ≥ 20 chars).

### 4.3 Member Dashboard
- **Dashboard Overview:** `GET /api/v1/users/dashboard/summary` (shows active listings, pending requests, active transactions, and unread notification badge count).
- **Profile & Location Settings:**
  - `GET /api/v1/users/profile` & `PATCH /api/v1/users/profile`
  - `PATCH /api/v1/users/profile/location` (browser Geolocation API → `latitude`, `longitude`, slider `searchRadiusKm` 1–25; `areaName` auto-fills via Google Maps if omitted).
- **My Listings (Create / Edit / Archive):**
  - `GET /api/v1/listings/my-listings`
  - `POST /api/v1/listings` (`multipart/form-data` with `images` files — ≥ 1 photo, max 5, JPEG/PNG/WebP; supports `SALE`, `RENT`, `EXCHANGE`, `FREE`)
  - `PUT /api/v1/listings/:id` & `DELETE /api/v1/listings/:id`
- **Notifications Feed:**
  - `GET /api/v1/notifications` (`unreadOnly`, `page`, `limit` + `unreadCount`)
  - `PATCH /api/v1/notifications/:id/read`
  - `PATCH /api/v1/notifications/read-all`

### 4.4 Transactions Hub & Real-Time Transaction Room
- **Tabs:**
  - Incoming Requests: `GET /api/v1/transactions/incoming` → Owner clicks **Accept** or **Reject** (`PATCH /api/v1/transactions/:id/decision` with `{ decision: "ACCEPT" | "REJECT", rejectionReason? }`).
  - Outgoing Requests: `GET /api/v1/transactions/outgoing`
  - Transaction History: `GET /api/v1/transactions/history`
- **Active Transaction Room (`/transactions/[id]`):**
  - Fetch state & stepper (`REQUESTED → ACCEPTED → IN_MEETING → COMPLETION_PENDING → COMPLETED`): `GET /api/v1/transactions/:id`
  - Fetch past chat history: `GET /api/v1/transactions/:id/messages`
  - Connect WebSocket: `new WebSocket(`${NEXT_PUBLIC_WS_URL}/ws/transaction-room/${id}`)` (cookie auth works automatically on same-site; pass `?token=${token}` if cross-origin in dev).
    - Send message: `ws.send(JSON.stringify({ event: "send_message", data: { content } }))`
    - Mark read: `ws.send(JSON.stringify({ event: "mark_read", data: { messageIds } }))`
    - Listen for `receive_message`, `messages_read`, `room_closed` (permanently disable message input when `room_closed` arrives or `roomOpen === false`), and `error`.
  - Meeting arrangement bar: `PATCH /api/v1/transactions/:id/meeting` (`{ meetingLocation, meetingScheduledAt, lock: true }`).
  - **"Mark as Completed" button** (enable once `Date.now() >= Date.parse(meetingScheduledAt)` and current user hasn't confirmed yet): `POST /api/v1/transactions/:id/confirm-complete`.
  - **Cancel / Raise Dispute button:** `POST /api/v1/transactions/:id/cancel` (`{ type: "CANCEL" | "DISPUTE", reason }`).

### 4.5 Moderation Desk (`OPERATOR` & `ADMIN`) & Admin Portal (`ADMIN` only)
- **Moderation Desk:**
  - Queue: `GET /api/v1/moderation/reports?status=PENDING`
  - Detail: `GET /api/v1/moderation/reports/:id`
  - Resolve: `PATCH /api/v1/moderation/reports/:id/resolve` (`{ action: "DISMISS" | "REMOVE_LISTING" | "FLAG_USER" | "SUSPEND_USER", resolutionNote }`)
- **Admin Portal (`/admin/*` — strictly `ADMIN` only):**
  - Operations Dashboard (volumes + 5xx `SystemErrorLog` stack traces + audit trail): `GET /api/v1/admin/system/metrics`
  - User Role & Status Management: `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:id/roles`, `PATCH /api/v1/admin/users/:id/status`
  - Category Taxonomy Settings: `GET /api/v1/categories?includeInactive=true`, `POST /api/v1/categories`, `PATCH /api/v1/categories/:id`
