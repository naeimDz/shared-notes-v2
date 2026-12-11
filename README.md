# Next.js App Router Architecture Template

A Server-First Next.js 16 and React 19 foundation with HMAC-signed `HttpOnly` sessions, explicit Server/Client boundaries, and swappable infrastructure ports.

<a id="quick-start"></a>
## Quick Start

```bash
git clone https://github.com/naeimDz/nextjs-mvp-template.git
cd nextjs-mvp-template
cp .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000` and sign in with `admin@example.com` (`admin`) or `user@example.com` (`user`) using any password of 6+ characters.

---

<a id="system-boundaries"></a>
## System Boundaries

```mermaid
flowchart LR
  Req["HTTP Request"] --> Proxy["Request Proxy\nHMAC Verify"]
  Proxy --> RSC["Server Components\nrequirePageUser"]
  RSC --> Islands["Client Leaves"]
  Islands --> Actions["Server Actions\nrequireRole + Zod"]
  Actions --> Ports["Ports & Adapters\nAuth / RateLimit / Audit"]
  Ports --> DB["Postgres RLS / Mock"]
```

Authorization is enforced independently at three boundaries:

1. **Request Proxy (`src/proxy.ts`):** Verifies the `app_session` `HttpOnly` cookie (`HMAC-SHA256` via Web Crypto) on protected prefixes before route rendering and strips malformed or expired cookies.
2. **Server Components & Actions (`src/core/lib/server-auth.ts`):** `getServerUser()` deduplicates verification per request with `React.cache()`. Pages enforce `requirePageUser()`; mutations enforce `requireRole()`, Zod validation, rate limits, audit events, and return a typed `ActionResult<T>`.
3. **Database RLS (`supabase/rls.sql`):** Delegates admin checks to a `SECURITY DEFINER` `public.is_admin()` helper (avoiding `42P17` policy recursion) and locks `role = 'user'` on self-writes.

---

<a id="structure"></a>
## Structure & Ports

```text
src/
├── app/
│   ├── (workspace)/       # Persistent Server Layout + routes (/dashboard, /admin, /profile, /settings)
│   ├── api/health/        # Liveness probe endpoint
│   ├── layout.tsx         # Static-safe RootLayout (zero cookies() cascade)
│   └── page.tsx           # Server entry & progressive-enhancement auth
├── components/
│   ├── layout/            # Server MainLayout + Client Sidebar leaf
│   └── ui/                # Server-safe & restrained UI primitives
├── core/
│   ├── api/               # Zero-dependency typed fetch wrapper (AbortController timeout)
│   ├── browser/           # SSR-safe storage & viewport utilities
│   ├── intelligence/      # Request dedup, TTL cache, UX timing helpers
│   ├── lib/               # HMAC session, server-only auth guards, adapters
│   ├── saas/              # Constant-time webhooks, feature flags, circuit breaker, rate limit, audit sink
│   ├── types/             # ActionResult<T>, User, AuthAdapter contracts
│   └── utils/             # Pure formatting & error normalization helpers
├── features/
│   ├── auth/              # useActionState Server Actions, Zod schemas, AuthScreen
│   └── settings/          # Role-guarded profile/account Server Actions & forms
├── env.ts                 # Zod runtime environment validation
└── proxy.ts               # Next.js 16 request proxy (HMAC cookie verification)
```

- **Auth & Infrastructure Ports:** `AuthAdapter`, `RateLimiter`, and `AuditSink` ship with zero-dependency local implementations (`MockAuthAdapter`, `MemoryRateLimiter`, `InMemoryAuditSink`) and swap to Supabase, Auth.js, or Redis without changing route components.
- **Surface Discipline:** Layouts and pages execute on the server with minimal serialized props (`Pick<User, 'name' | 'role'>`). Interactive state is isolated in leaf components using a two-neutral warm-paper/slate palette, hairline borders, and `tabular-nums` data presentation.

---

<a id="documentation"></a>
## Architecture Decisions & Verification

- [Architecture Overview](./docs/architecture.md)
- [Security & Threat Model](./docs/security-model.md)
- [ADR-001: Signed HttpOnly Sessions](./docs/adr/001-signed-httponly-sessions.md)
- [ADR-002: Server-First RSC Boundaries](./docs/adr/002-server-first-rsc-boundaries.md)
- [ADR-003: Ports & Adapters for Infrastructure](./docs/adr/003-ports-and-adapters-auth.md)

<details>
<summary>Verification Commands & Scope Boundaries</summary>

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint (Next.js core-web-vitals + TypeScript)
npm test            # Vitest unit suite (sessions, webhooks, flags, circuit breaker, utils)
npm run build       # Production Next.js build
```

- **Process-local defaults:** `MemoryRateLimiter` and `InMemoryAuditSink` are process-local; bind Redis/Upstash and Postgres sinks before multi-instance deployment.
- **Demo credential adapter:** `MockAuthAdapter` maps `admin@*` and `user@*` identities deterministically for local development; bind a persistent identity provider before production.

</details>

## License

[MIT](./LICENSE)
