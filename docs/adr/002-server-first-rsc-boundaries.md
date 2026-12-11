# ADR-002: Server-First RSC Boundaries & Minimal Client Islands

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

Marking top-level pages and layouts with `'use client'` forces Next.js to ship page orchestration, auth state effects, and restricted UI branches into the client bundle, negating App Router streaming and server-side access control.

## Decision

- Keep `src/app/**/page.tsx`, `src/app/layout.tsx`, and `src/components/layout/main-layout.tsx` as React Server Components.
- Deduplicate session verification per request with `React.cache()` in `getServerUser()`.
- Restrict `'use client'` to interactive leaf components (`AuthScreen`, `Sidebar`, `ProfileForm`, `ThemeSettings`, `DangerZone`) and pass only the minimal serialized props required.

## Consequences

- **Positive:** Eliminates initial auth loading spinners, reduces client JS bundle size, and prevents unauthorized JSX from ever leaving the server.
- **Trade-off:** Interactive state (forms, theme picker, mobile drawer) must live in dedicated leaf components rather than page-level hooks.
