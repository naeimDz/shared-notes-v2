# Security & Trust Boundaries

Security is enforced independently at three layers rather than relying on client-side UI hiding.

## 1. Edge / Proxy Boundary (`src/proxy.ts`)

- Intercepts protected prefixes (`/admin`, `/dashboard`, `/settings`, `/profile`).
- Verifies the `app_session` `HttpOnly` cookie cryptographically via `verifySessionToken()` using Web Crypto `HMAC-SHA256`.
- Malformed, expired, or forged cookies are deleted and redirected to `/` before hitting route rendering.

## 2. Server Components & Server Actions (`src/core/lib/server-auth.ts`)

- **Pages:** `requirePageUser(...roles)` verifies the signed cookie via `getServerUser()` and redirects unauthorized visitors before rendering sensitive JSX. Restricted sections (such as Admin Analytics on `/dashboard`) are gated on the server so unauthorized bundles/markup are never serialized to the client.
- **Mutations (Server Actions):** Every Server Action (`signInAction`, `signUpAction`, `updateProfile`, `deleteAccount`) is treated as a public HTTP endpoint:
  1. Validates inputs with Zod schemas.
  2. Enforces `requireRole()` inside the action itself.
  3. Applies `rateLimiter.check()`.
  4. Emits a structured `recordAuditEvent()` record.
  5. Returns a discriminated `ActionResult<T>` instead of leaking internal stack traces.

## 3. Database Boundary (`supabase/rls.sql`)

- Enables Postgres Row Level Security (`ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY`).
- Uses a `SECURITY DEFINER` helper (`public.is_admin()`) with `SET search_path = public` to avoid Postgres `42P17` infinite recursion when admin policies inspect `public.profiles`.
- Prevents role privilege escalation on `INSERT` and `UPDATE` via `WITH CHECK (auth.uid() = user_id AND role = 'user')`.

## Threat Model Notes (Default Mock Adapter)

- The built-in `MockAuthAdapter` is intended for local development and evaluation without external database setup.
- In production, set a strong 32+ character `AUTH_SECRET` (enforced by `src/env.ts`) and replace `MockAuthAdapter` with a persistent identity provider (e.g., Supabase Auth or Auth.js).
- Client-side `RoleGuard` (`src/components/role-guard.tsx`) is strictly a UI convenience wrapper and provides zero security guarantees on its own.
