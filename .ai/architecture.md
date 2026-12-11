# Project Architecture Guide

## Boundary Map

```text
Request
  -> src/proxy.ts (Next.js 16 request proxy: HMAC verification on protected routes)
  -> src/app/* (Server Components: getServerUser / requirePageUser)
  -> src/features/*/actions.ts (Zod + requireRole + rateLimiter + auditSink -> ActionResult<T>)
  -> src/core/* (Session, Ports/Adapters, Resilience, Utils)
  -> src/components/* (UI primitives + MainLayout + Sidebar client leaf)
```

## Module Dependency Rules

- `src/app/` may import from `features/`, `core/`, `components/`.
- `src/features/` may import from `core/`, `components/`.
- `src/core/` may only import from `core/` and `src/env.ts` (never `features/` or `app/`).
- `src/components/ui/` must remain self-contained primitives.

## Security Enforcement

1. **Proxy (`src/proxy.ts`):** Verifies `app_session` with `verifySessionToken()`. Rejects tampered/expired tokens before page rendering.
2. **Pages (`src/core/lib/server-auth.ts`):** `requirePageUser(...roles)` enforces access at the RSC boundary.
3. **Mutations (`src/features/*/actions.ts`):** `requireRole(...roles)` throws `AuthError` mapped into `ActionResult<T>`.
4. **Database (`supabase/rls.sql`):** Uses `SECURITY DEFINER` `public.is_admin()` to avoid RLS recursion and locks `role = 'user'` on user self-writes.
