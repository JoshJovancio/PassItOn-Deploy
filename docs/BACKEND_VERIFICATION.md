# PassItOn — Backend Contract Verification

Verified against `backend/src/app.js`, `backend/src/modules/*/*.routes.js`, and `docs/contract/backend-api-contract.md`.

## Verified Conventions
- **HTTP Base URL:** `/api/v1` (Health: `GET /api/health`, Swagger: `GET /api-docs` & `GET /api-docs.json` in non-production)
- **WebSocket Path:** `/ws/transaction-room/:id`
- **Auth Transport:** HTTP-only cookie `passiton_token` (`credentials: "include"`) or `Authorization: Bearer <token>`
- **Response Envelope:**
  - Success: `{ success: true, message: string, data?: T }`
  - Error: `{ success: false, message: string, errors?: Record<string, unknown> }`

## Verified Endpoints
| Module | Endpoints Verified | Notes |
| :--- | :--- | :--- |
| `auth` | `POST /register`, `POST /login`, `POST /verify-otp`, `POST /resend-otp`, `POST /logout`, `GET /me` | 6-digit OTP; `isVerified` gates listing/transaction/report actions |
| `users` | `GET /profile`, `PATCH /profile`, `PATCH /profile/location`, `GET /dashboard/summary` | Public views expose `areaName` and `distanceKm` only (never raw `lat`/`lng`) |
| `categories` | `GET /`, `POST /` (`ADMIN`), `PATCH /:id` (`ADMIN`) | Public returns active categories |
| `listings` | `GET /`, `GET /my-listings`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` | `multipart/form-data` (`images`, 1–5 files, JPEG/PNG/WebP, max 5MB) |
| `transactions` | `POST /`, `GET /incoming`, `GET /outgoing`, `GET /history`, `GET /:id`, `PATCH /:id/decision`, `PATCH /:id/meeting`, `POST /:id/confirm-complete`, `POST /:id/cancel`, `GET /:id/messages` | Strict state machine + immutable `TransactionAuditLog` |
| `notifications` | `GET /`, `PATCH /read-all`, `PATCH /:id/read` | Returns list + `unreadCount` |
| `moderation` | `POST /reports`, `GET /reports`, `GET /reports/:id`, `PATCH /reports/:id/resolve` | `OPERATOR` and `ADMIN` for review/resolve |
| `admin` | `GET /system/metrics`, `GET /users`, `PATCH /users/:id/roles`, `PATCH /users/:id/status` | Strictly `ADMIN` only |

## Mockup Controls Excluded (No Backend Support)
- `#role-switcher` / demo account bypass (removed per security & RBAC rules)
- Wishlist / Save item heart toggle (no backend endpoint)
- Forgot password flow (no backend endpoint)
