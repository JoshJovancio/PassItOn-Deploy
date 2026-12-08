# PassItOn — Phased UI & Backend Integration Plan

Execute phases strictly in order. Do not begin the next phase until the current phase passes verification (`typecheck`, `lint`, and `build`).

---

## Phase 0: Discovery & Contract Verification
- Read `docs/ARCHITECTURE.md` and `docs/UI_SPEC.md`.
- Inspect Swagger docs and backend routes; fill out `docs/BACKEND_VERIFICATION.md`.
- Generate/write canonical TypeScript types (`src/types/api.ts`) and Zod schemas (`src/lib/validators/`) directly matching the verified Swagger schemas.
- **Exit Gate:** `docs/BACKEND_VERIFICATION.md` completed with zero unverified endpoints.

## Phase 1: Architecture & App Shell (Priority 1)
- Verify Next.js App Router directory structure against `docs/ARCHITECTURE.md`.
- Set up global layout: Announcement Bar, Sticky Header (Brand, Global Search, Nav, Notifications badge, User Menu), Footer, Toast Provider, and Modal Portal.
- Implement route protection & RBAC guards:
  - Unverified members redirected to `/verify-otp` for transaction/listing routes.
  - `/admin/*` restricted strictly by verified session role (`OPERATOR` for Moderation Desk, `ADMIN` for Operations/Roles/Categories); non-authorized users receive 403 UI.
- **Exit Gate:** All routes resolve, role guards enforce access without `#role-switcher` hack.

## Phase 2: Reusable UI System (Priority 2)
Build/audit shared, strictly typed primitives in `src/components/ui/` and `src/components/domain/`:
- **Primitives:** `Button` (`primary`, `secondary`, `outline`, `danger`, `sm`), `Input`, `Select`, `Textarea`, `RangeSlider`, `Badge` / `StatusPill` / `TypeTag`, `Modal`, `Toast`, `EmptyState`, `Skeleton`, `Avatar`, `Panel`, `StatCard`.
- **Domain Components:** `ProductCard`, `ProductGrid`, `FilterPanel`, `RequestRow`, `TransactionStepper` (4-stage: Requested -> Accepted -> In-Meeting -> Completed), `ChatBubble`, `NotificationItem`.
- **Exit Gate:** All components consume design tokens from `docs/UI_SPEC.md` and have zero hardcoded API calls or mock data.

## Phase 3: Data Flow Layer (Priority 3)
- Implement centralized HTTP client (`src/lib/api/client.ts`) with base URL, auth credentials/headers, typed error parsing, and 401/403 handling.
- Implement domain service modules (`auth`, `users`, `categories`, `listings`, `transactions`, `notifications`, `moderation`, `admin`).
- Implement state/caching hooks (e.g., TanStack Query / SWR or architecture-specified hooks) with proper query keys and cache invalidation on mutations.
- Implement WebSocket manager (`src/lib/ws/transactionRoom.ts`) for `/ws/transaction-room/:id` with reconnect logic, `send_message`, `receive_message`, and `room_closed` handling.
- **Exit Gate:** Clean separation — UI components never call raw `fetch` directly.

## Phase 4: Backend Feature Integration (Priority 4)
Wire features end-to-end in dependency order:
1. **Auth & OTP:** `/login`, `/register`, `/verify-otp` (6-digit OTP + resend), logout.
2. **Profile & Geolocation:** `/dashboard/profile` — account updates, browser Geolocation API coordinate capture, search radius slider (1-25 km), approximate `areaName` display only.
3. **Catalog & Discovery:** `/` (Home) and `/browse` — keyword search, multi-filter AND logic (`category`, `type`, `condition`, `maxPrice`), Haversine distance sorting, `expandRadius` toggle.
4. **Listings CRUD:** `/listings/[id]`, `/post` (create), `/listings/[id]/edit`, `/dashboard/listings` — conditional fields for `SALE` (`price`), `RENT` (`pricePerDay`, `maxRentalDays`), `EXCHANGE` (`desiredExchangeInfo`), and real photo uploads.
5. **Transactions Lifecycle:** Request submission modal (enforcing rental days / owned barter listing selector / cash agreement; blocking self-request & duplicate pending), `/dashboard/transactions` (Incoming Accept/Reject with optional reason, Outgoing, History with audit log).
6. **Transaction Room:** `/transactions/[id]` — historical messages via REST, live chat via WebSocket, meeting point/time proposal & lock (`PATCH /meeting`), dual completion confirmation (`POST /confirm-complete`), permanent input disable on `COMPLETED`/`CANCELLED`.
7. **Notifications & Moderation:** `/notifications` (list, mark one read, mark all read), Report Modal (4 PRD categories + >=20 char explanation), `/admin` (Moderation Desk + Admin Metrics/5xx logs + Role/Suspension Management + Category Taxonomy).
- **Exit Gate:** Zero mock data arrays remain; all CRUD, state transitions, and WebSocket events work against the running backend.

## Phase 5: UI Plan & Mockup Fidelity Check (Priority 5)
- Audit every route side-by-side against `passiton_mockup.html` to verify layout grids (hero, 6-col category strip, 4-col product grid, 2-col browse/dashboard/detail/room layouts), empty states, modals, and copy hierarchy.
- Verify mobile/tablet responsiveness at `1000px` and `760px` breakpoints (collapsible mobile nav, stacked grids, drawer/reordered filter panel).
- **Exit Gate:** All user journeys match the mockup structure while remaining 100% faithful to PRD validation rules.

## Phase 6: Aesthetic & Accessibility Polish (Priority 6)
- Verify typography (`DM Serif Display` for display headings, `DM Sans` for UI/body) and exact palette tokens (resolved single `:root` source of truth, no undefined CSS vars).
- Verify keyboard navigation (`Escape` closes modals, `focus-visible` outlines, OTP digit auto-advance & backspace handling, `aria-live` toasts).
- Verify image aspect ratios, lazy loading, and skeleton loaders so layout shifts (CLS) are minimized.
- **Exit Gate:** Final `typecheck`, `lint`, `build`, and manual smoke test across Member, Operator, and Admin roles pass cleanly.