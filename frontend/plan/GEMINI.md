# PassItOn — Agent Operating Guide

## Mission
Integrate the PassItOn Next.js frontend with the existing Express + PostgreSQL (Prisma) backend while preserving the visual direction of `passiton_mockup.html` and strictly obeying the PRD and live Swagger contract.

## Mandatory Pre-Flight Protocol (DO NOT SKIP)
Before editing or creating any application code, you MUST:
1. Read all files inside `docs/` (starting with `docs/ARCHITECTURE.md`, `docs/UI_SPEC.md`, and `docs/INTEGRATION_PLAN.md`).
2. Inspect the backend Swagger/OpenAPI specification and actual Express route/controller files.
3. Complete `docs/BACKEND_VERIFICATION.md` with verified endpoints, request/response DTOs, enum values, auth headers, and WebSocket events.
4. Present a concise execution plan and wait for confirmation before modifying files if any Swagger contract conflicts with `docs/UI_SPEC.md`.

## Priority Order (Strict Hierarchy)
When making trade-offs or sequencing work, follow this exact priority order:
1. **Architecture** — Respect folder boundaries, Server vs. Client component splits, API client abstraction, and auth/RBAC middleware defined in `docs/ARCHITECTURE.md`.
2. **Reusable UI** — Build/refine shared primitives (`Button`, `Input`, `Select`, `Textarea`, `Modal`, `Toast`, `Badge`, `ProductCard`, `EmptyState`, `StatusStepper`) before building page-specific views.
3. **Data Flow** — Typed API client, auth session/token lifecycle, query/mutation hooks, optimistic/loading/error states, and WebSocket room state.
4. **Backend Integration** — Wire real REST endpoints and WebSocket events from Swagger; remove all hardcoded mock arrays and fake delays.
5. **UI Plan (Mockup Alignment)** — Map every screen and user flow from `passiton_mockup.html` onto Next.js routes, resolving any PRD-vs-mockup conflicts in favor of the Backend/PRD contract.
6. **Aesthetic Polish** — Typography (`DM Serif Display` + `DM Sans`), color tokens, spacing, responsive breakpoints, focus states, and micro-interactions.

## Conflict Resolution Rule
If `passiton_mockup.html` disagrees with the verified Swagger/Prisma backend:
- **Backend/Swagger ALWAYS wins** for field names, enum values, validation rules, roles, and state transitions.
- **Mockup wins** for layout structure, visual hierarchy, color palette, and copy tone.
- Never invent undocumented endpoints. If a mockup control has no backend support (e.g., Save/Wishlist, Forgot Password), flag it in `docs/BACKEND_VERIFICATION.md` instead of silently faking persistence.

## Hard Guardrails
- NEVER read, print, commit, or modify `.env` files or secrets (use `.env.example` only).
- NEVER expose raw `latitude`/`longitude` or exact addresses in public UI components or logs.
- NEVER keep the mockup's client-side `#role-switcher` or "Continue with demo account" bypass in production routes.
- NEVER hardcode hex colors inside feature components — use CSS variables / Tailwind theme tokens defined in `docs/UI_SPEC.md`.
- Every interactive state must handle: `loading`, `empty`, `error`, `disabled`, and `success`.
- After every phase, run typecheck, lint, and build commands and report results before moving to the next phase.