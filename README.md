# shared-notes-v2 (Digital Knowledge Garden)

Production case study rebuilding [`naeimDz/shared-notes`](https://github.com/naeimDz/shared-notes) onto [`naeimDz/nextjs-mvp-template`](https://github.com/naeimDz/nextjs-mvp-template) with Server-First Next.js 16 App Router boundaries, Firebase Identity Toolkit + Firestore REST adapters, and `HttpOnly` HMAC sessions.

<a id="quick-start"></a>
## Quick Start

```bash
git clone https://github.com/naeimDz/shared-notes-v2.git
cd shared-notes-v2
cp .env.example .env.local
npm install
npm run dev
```

Set `AUTH_SECRET`, `AUTH_PROVIDER=firebase`, `FIREBASE_API_KEY`, and `FIREBASE_PROJECT_ID` in `.env.local` (plus `NEXT_PUBLIC_*` web config if enabling the Google OAuth popup).

---

<a id="benchmark"></a>
## Measured Before vs. After Benchmark

Measured on local production builds (`next start`, fresh unauthenticated contexts, `ignoreCache: true`) via Chrome DevTools and Lighthouse (`v1` Next.js 14 client Firebase SDK vs. `v2` template architecture; JS sizes in uncompressed bytes served gzipped over HTTP):

| Metric | `shared-notes` (v1 Legacy) | `shared-notes-v2` (Template) | Delta |
| --- | --- | --- | --- |
| **Landing `/` LCP** | `2,019 ms` | **`210 ms`** | **~9.6x faster (-89.6%)** |
| **Landing `/` TTFB** | `19 ms` | **`10 ms`** | **-47%** |
| **Landing `/` CLS** | `0.01` | **`0.00`** | Zero layout shift |
| **Initial JS on `/`** | `731,100 B` (`366,382 B` eager Firebase) | **`524,224 B`** (`0 B` Firebase SDK) | **-206,876 B (-28.3%)** |
| **`/login` JS Behavior** | `679,797 B` (eager Firebase init) | **`535,097 B` initial** (auth preloaded post-mount) | Zero Firebase SDK on `/` & protected routes |
| **Unauth `/dashboard`** | `200 OK` + spinner + `738,220 B` JS before redirect | **`307` server proxy redirect** to `/login` | **0 dashboard/Firebase JS shipped** |
| **Lighthouse (`/`)** | `98` A11y / `100` BP / `100` SEO | **`100` A11y / `100` BP / `100` SEO** | All core audits green |

---

<a id="architecture"></a>
## Architecture Flow

```mermaid
flowchart LR
  Req["HTTP Request"] --> Proxy["src/proxy.ts\nHMAC + Token Refresh"]
  Proxy --> RSC["Server Components\nrequirePageUser + React.cache()"]
  RSC --> Repo["Notes Repository\nFirestoreRestClient"]
  Repo --> FS["Firestore v1 REST\nCache Tags + No Client SDK"]
```

- **Static Entry & Public Notebooks:** `/` ([page.tsx](./src/app/page.tsx)) stays statically prerendered (`○`), and `/user/[uid]` ([page.tsx](./src/app/user/[uid]/page.tsx)) streams public notes via Next.js Data Cache (`revalidate: 60` + `public-notes:<uid>` tags invalidated on writes).
- **Proxy Guard & Token Refresh:** `/dashboard`, `/smartsearch`, `/admin`, `/profile`, and `/settings` are enforced in [proxy.ts](./src/proxy.ts) using `app_session` HMAC verification and automatic `upstream_rt` -> `upstream_at` refresh.
- **Template Reuse & Lazy Google Auth:** Resilience (`CircuitBreaker`, `retryWithBackoff`), `FirebaseAuthAdapter`, and `FirestoreRestClient` live in `src/core/lib/adapters/firebase/`, while [firebase-client.ts](./src/core/lib/firebase-client.ts) dynamically imports `firebase/auth` only when clicking `"Continue with Google"`.

<details>
<summary>Verification Commands</summary>

```bash
npm run typecheck   # TypeScript strict mode
npm run lint        # ESLint (Next.js core-web-vitals + TypeScript)
npm test            # Vitest (38 tests: sessions, resilience, Firebase REST Auth & Firestore, notes)
npm run build       # Production Next.js 16 build
```

</details>

## License

[MIT](./LICENSE)
