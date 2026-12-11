# Architecture Overview

This template enforces a **Server-First Modular Monolith** on Next.js App Router. Every boundary is explicit so business rules, security enforcement, and infrastructure adapters remain decoupled as the application grows.

## Layer Dependency Rules

```text
app/*  -->  features/*  -->  core/*  -->  components/ui/*
```

- `src/app/`: Route segments, layouts, loading skeletons, and Server Component composition.
- `src/features/`: Vertical domain slices (`auth`, `settings`, etc.) containing Zod schemas, Server Actions, and feature-scoped client islands.
- `src/core/`: Shared infrastructure (`lib/session`, `lib/server-auth`, `lib/adapters`, `saas/`, `api/`, `browser/`, `intelligence/`, `types/`, `utils/`). Must never import from `app/` or `features/`.
- `src/components/`: Presentational primitives (`ui/`) and shared layout shells (`layout/`).

## Server vs. Client Boundaries

1. **Static-Safe `RootLayout` (`src/app/layout.tsx`):** Does not read `cookies()` or mount global session context, preserving static rendering (`○`) for `/_not-found` and any public route groups.
2. **Persistent Nested Workspace Shell (`src/app/(workspace)/layout.tsx`):** Calls `requirePageUser()` once at the Route Group boundary and mounts `MainLayout` + `Sidebar` so navigating between `/dashboard`, `/admin`, `/profile`, and `/settings` preserves the navigation shell without re-mounting.
3. **Compile-Time Server Firewall (`server-only`):** `src/core/lib/server-auth.ts` imports `server-only`, failing the build immediately if any `'use client'` module attempts to import server session guards.
4. **Server-Only Schema Validation (`useActionState`):** Forms submit directly to Server Actions (`authenticateFormAction`, `updateProfile`) so `zod` schemas execute strictly on the server and contribute 0 bytes to the client bundle.
5. **Serialized Props Minimalism:** Server Components pass only minimal fields (`Pick<User, 'name' | 'role'>`) across client leaf boundaries; pure display primitives (`Avatar`) and `RoleGuard` execute on the server without `'use client'` hydration.

## Core Infrastructure Modules

- `src/core/lib/session.ts`: Edge + Node compatible HMAC-SHA256 session signing and verification using Web Crypto.
- `src/core/lib/server-auth.ts`: `getServerUser()`, `requirePageUser()`, `requireRole()`, `setSessionCookie()`, `clearSessionCookie()`.
- `src/core/saas/`:
  - `webhooks.ts`: Constant-time HMAC SHA-256 and Stripe replay-window verification.
  - `feature-flags.ts`: Isomorphic deterministic flag evaluator (server & client safe).
  - `graceful-degradation.ts`: `CircuitBreaker`, `retryWithBackoff` (with jitter), and `withFallback`.
  - `rate-limiting.ts`: `RateLimiter` port with `MemoryRateLimiter` default (swappable for Redis/Upstash).
  - `audit-logging.ts`: `AuditSink` port with `InMemoryAuditSink` default (swappable for Postgres/Supabase).
- `src/core/api/client.ts`: Zero-dependency typed `apiFetch<T>` wrapper with `AbortController` timeout.
- `src/core/browser/` & `src/core/intelligence/`: SSR-guarded client preference, UX timing, and diagnostics helpers.
