# PassItOn

PassItOn is a local neighbourhood exchange web application for buying, renting, swapping, and gifting everyday items nearby. Listings are filtered and sorted by approximate Haversine proximity (1 to 25 km) without exposing exact home addresses, and every accepted offer opens a private real-time WebSocket Transaction Room to coordinate a safe public handoff.

## Team Members

| Name | NIM | Role | Focus |
| :--- | :--- | :--- | :--- |
| **Christania Putri Rachmadewi** | `24/532874/TK/59023` | Frontend + UI | Visual design system, Next.js App Router pages, reusable Tailwind CSS v4 components, responsive layouts, and accessibility |
| **Josh Jovancio** | `24/536680/TK/59554` | Backend Engineer + Database | Express 5 REST API, PostgreSQL + Prisma 7 schema, JWT/OTP auth, Haversine geospatial search, WebSocket Transaction Room, Cloudflare R2 storage, and moderation/admin audit pipelines |

## Tech Stack

- **Frontend (`frontend/`):** Next.js 16.5 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Zod, Lucide Icons
- **Backend (`backend/`):** Node.js (ESM), Express 5, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL (Neon), `ws` WebSocket server, Zod, Multer, Nodemailer
- **External Integrations:** Cloudflare R2 (S3-compatible listing photo storage), Google Maps Geocoding API with OpenStreetMap Nominatim fallback (approximate neighbourhood resolution), SMTP email dispatch (with console fallback in dev/test)

## Repository Structure

```text
PassItOn/
├── backend/                  # Express REST API, WebSocket room server, Prisma schema & seeds
│   ├── prisma/               # Modular Prisma schemas, migrations, seed.js & seed-demo.js
│   ├── src/                  # Modules (auth, users, categories, listings, transactions, chat, notifications, moderation, admin)
│   └── tests/                # Jest unit & integration tests
├── frontend/                 # Next.js 16 + Tailwind CSS v4 web application
│   ├── app/                  # App Router pages & layouts
│   ├── components/           # Layout shell, RouteGuard, UI primitives, and domain components
│   ├── modules/              # Feature views (auth, beranda, catalog, listings, dashboard, transactions, notifications, moderation, admin)
│   ├── lib/                  # Typed API client, domain services, Zod validators, formatters, WebSocket manager
│   └── hooks/                # Caching, categories, and live Transaction Room hooks
└── docs/                     # PRD, ERD, API contract, backend verification, and frontend implementation docs
```

## Key Features

- **Authentication & 6-Digit Email OTP:** Registration, login, HTTP-only cookie (`passiton_token`) plus Bearer fallback, 6-digit OTP verification with resend cooldown, and verification gating for creating listings, requests, and reports.
- **Proximity Search & Privacy:** Browser GPS calibration with automatic approximate neighbourhood resolution, 1 to 25 km search radius slider, multi-filter AND discovery (`category`, `type`, `condition`, `maxPrice`, `expandRadius`), and Haversine distance sorting. Exact coordinates are never exposed in public UI or public API responses.
- **Listings Lifecycle (`SALE`, `RENT`, `EXCHANGE`, `FREE`):** Conditional fields per transaction type, multi-photo uploads (1 to 5 images, JPEG/PNG/WebP, max 5 MB) stored in Cloudflare R2, owner edit/pause/archive/delete flows, and automatic rejection of pending `REQUESTED` offers if a listing is archived or deleted.
- **Transactions & Live Transaction Room:** Full state machine (`REQUESTED`, `ACCEPTED`, `REJECTED`, `IN_MEETING`, `COMPLETION_PENDING`, `COMPLETED`, `CANCELLED`, `DISPUTED`) with immutable `TransactionAuditLog`, live WebSocket chat (`/ws/transaction-room/:id`), read receipts, meeting place/time locking, dual handoff confirmation, 48-hour auto-completion worker, and permanent read-only lock once closed.
- **Notifications, Moderation & Administration:** Unread notification center, member incident reporting (4 categories, minimum 20-character explanation), `OPERATOR` Moderation Desk (`DISMISS`, `REMOVE_LISTING`, `FLAG_USER`, `SUSPEND_USER`), and `ADMIN` operations (system metrics, 5xx error logs, audit trail, user role/status management, and category taxonomy).

## Local Development Setup

### Prerequisites
- Node.js 20+
- PostgreSQL database (local or Neon)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, and optional R2 / SMTP / Google Maps keys in backend/.env
npm install
npx prisma generate
npx prisma migrate deploy
npm run seed:demo
npm run dev
```
- API health check: `http://localhost:5000/api/health` (or your configured `PORT`)
- Swagger UI (non-production): `http://localhost:5000/api-docs`

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env.local
# Set NEXT_PUBLIC_API_URL=http://localhost:5000 (matching backend PORT)
npm install
npm run dev
```
- Open `http://localhost:3000`

### 3. Seeded Demo Accounts (`npm run seed:demo`)
All seeded accounts use password **`Password123`**:
- **Member (main demo):** `member@gmail.com`
- **Neighbours:** `maya@passiton.local`, `raka@passiton.local`, `nadia@passiton.local`
- **Operator (Moderation Desk):** `operator@gmail.com`
- **Admin (Full Operations):** `admin@gmail.com`

## Verification Commands

```bash
# Backend unit tests
cd backend && npm run test:unit

# Frontend typecheck, lint, and production build
cd frontend && npx tsc --noEmit && npm run lint && npm run build
```

## Production Deployment

- **Backend (`backend/`) on Render or Railway** (required for persistent WebSocket rooms and background auto-complete job):
  - Root Directory: `backend`
  - Build Command: `npm install && npx prisma generate`
  - Start Command: `npm start`
  - Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `APP_BASE_URL`, `FRONTEND_URL`, `CORS_ORIGIN` (comma-separated exact origins without trailing slashes), Cloudflare R2 variables (including public `R2_PUBLIC_URL`), and `GOOGLE_MAPS_API_KEY`.
  - *Note on Render Free tier:* Render blocks outbound SMTP ports (`25`, `465`, `587`) on Free Web Services. Leave SMTP vars unset on Render Free to log OTPs in Render Logs, use an HTTP email API, or upgrade to a paid instance to use `SMTP_PORT=587` (`SMTP_SECURE=false`).
- **Frontend (`frontend/`) on Vercel:**
  - Root Directory: `frontend`
  - Framework Preset: Next.js
  - Set `NEXT_PUBLIC_API_URL=https://<your-backend-host>` (WebSocket `wss://` URL is derived automatically).

## Documentation Index

- [Backend API & WebSocket Contract](docs/contract/backend-api-contract.md)
- [Backend Verification Record](docs/BACKEND_VERIFICATION.md)
- [Frontend Implementation Summary](docs/FRONTEND_IMPLEMENTATION.md)
- [Frontend Package README](frontend/README.md)
- [Database ERD](docs/database/ERD.dbml)
