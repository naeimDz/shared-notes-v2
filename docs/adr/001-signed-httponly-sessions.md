# ADR-001: Signed HttpOnly Session Cookies Over `localStorage`

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

Storing user identity or roles in `localStorage` or unsigned client-writable `document.cookie` creates two architectural failures:
1. Edge Middleware and Server Components cannot read `localStorage`, causing loading flickers and client-only auth redirects.
2. Unsigned JSON cookies can be modified in browser DevTools to escalate roles (e.g., `user` -> `admin`).

## Decision

Sign session payloads (`sub`, `email`, `role`, `name`, `iat`, `exp`) on the server using **HMAC-SHA256** via the Web Crypto API (`src/core/lib/session.ts`) and store the token in an **`HttpOnly`, `SameSite=Lax`** cookie (`app_session`).

## Consequences

- **Positive:** Identical verification logic runs in both Edge Middleware and Node.js Server Components/Actions with zero third-party JWT dependencies.
- **Positive:** Client JavaScript cannot read or tamper with the session role.
- **Trade-off:** Stateless signed cookies remain valid until `exp` unless backed by a revocation list or database session store. Keep TTLs bounded (`7d` default) or swap in a DB-backed `AuthAdapter` when immediate session revocation is required.
