# PassItOn Frontend

Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS v4 frontend for the **PassItOn** local neighbourhood exchange marketplace.

## Architecture

```text
frontend/
├── app/                      # Next.js App Router pages and layouts
├── components/
│   ├── auth/                 # RouteGuard (auth, OTP verification, and role-based 403 UI)
│   ├── domain/               # ProductCard, ProductGrid, FilterPanel, RequestRow, TransactionStepper, ChatBubble, NotificationCard
│   ├── layout/               # AnnouncementBar, Header, Footer, AppShell
│   ├── providers/            # AuthProvider (session hydration & unread notification count)
│   └── ui/                   # Button, Input, Select, Textarea, RangeSlider, Badge, Modal, ToastProvider, EmptyState, Skeleton, Avatar, Panel
├── hooks/                    # useAsyncData (cache + prefix invalidation), useCategories, useTransactionRoom
├── lib/
│   ├── api/                  # Centralized HTTP client + 8 domain service modules
│   ├── validators/           # Zod form schemas aligned with backend validators
│   ├── ws/                   # TransactionRoomSocket WebSocket manager with reconnect backoff
│   ├── cn.ts                 # clsx + tailwind-merge utility
│   └── format.ts             # IDR currency, condition/status labels, distance, relative time, image URL resolver
├── modules/                  # Page feature views (auth, beranda, catalog, listings, dashboard, transactions, notifications, moderation, admin)
├── styles/globals.css        # Tailwind CSS v4 @theme inline design tokens and base accessibility rules
└── types/api.ts              # Canonical TypeScript enums and API DTOs
```

## Routes & Access Control

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Home hero, 6-column category strip, nearby listings grid, and how-it-works guide |
| `/browse` | Public | Keyword search, multi-filter AND panel, search radius slider (1 to 25 km), sorting, pagination |
| `/about` | Public | Project overview and team member directory |
| `/listings/[id]` | Public | Listing gallery, details, approximate area/distance, request modal, and report modal |
| `/login`, `/register`, `/verify-otp` | Public | Account login, registration, and 6-digit OTP verification with resend cooldown |
| `/post`, `/listings/[id]/edit` | Verified Member | Create/edit listings with conditional fields (`SALE`, `RENT`, `EXCHANGE`, `FREE`) and photo uploads |
| `/dashboard` | Authenticated | Member overview stats, pending incoming requests, and recent outgoing requests |
| `/dashboard/listings` | Verified Member | Manage owned listings (edit, delete with auto-decline of pending requests) |
| `/dashboard/transactions` | Verified Member | Incoming (Accept/Decline), Outgoing, and History with audit trails |
| `/dashboard/profile` | Authenticated | Account info, browser GPS calibration with auto-resolved area name, and default radius slider |
| `/transactions/[id]` | Verified Participant | Live WebSocket chat room, meeting proposal/lock, dual handoff confirmation, cancel/dispute |
| `/notifications` | Authenticated | Notification list with deep links, mark one read, and mark all read |
| `/admin` | `OPERATOR` / `ADMIN` | Moderation queue (`OPERATOR` & `ADMIN`); 5xx logs, audit trail, user roles/status, and category taxonomy (`ADMIN` only) |

## Design System & Accessibility

- **Typography:** `DM Serif Display` (display headings) and `DM Sans` (body and UI controls), loaded via `next/font/google`.
- **Theme Tokens (`styles/globals.css`):** Single `:root` + `@theme inline` source of truth (`--paper: #ffffff`, `--surface: #c4e7e5`, `--ink: #19244e`, `--primary: #253c96`, `--accent-yellow: #f59a1e`, `--muted: #58647d`, `--line: #d9e4e8`, `--danger: #dc2626`, `--status-danger-ink: #b91c1c`). Zero hardcoded hex colors inside components.
- **Accessibility:** Computed WCAG AA contrast (`>= 4.5:1`), `44px` minimum mobile touch targets, base-layer `cursor: pointer` / `not-allowed`, visible `focus-visible` outlines, skip-to-content link, `Escape` dismissal and focus restoration on modals, and `prefers-reduced-motion` support.

## Environment Variables

Copy `.env.example` to `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
# Optional explicit WebSocket URL (derived automatically from NEXT_PUBLIC_API_URL if omitted)
# NEXT_PUBLIC_WS_URL=ws://localhost:5000
```

## Scripts

```bash
npm run dev      # Start Next.js dev server on http://localhost:3000
npm run lint     # Run ESLint
npx tsc --noEmit # Run TypeScript typecheck
npm run build    # Build production bundle
npm run start    # Start production server
```
