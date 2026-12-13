# shared-notes-v2 (Digital Knowledge Garden)

Rebuilt from [`naeimDz/nextjs-mvp-template`](https://github.com/naeimDz/nextjs-mvp-template) using Server-First Next.js 16 App Router boundaries, Firebase Identity Toolkit + Firestore REST adapters, and HMAC-signed `HttpOnly` sessions.

<a id="quick-start"></a>
## Quick Start

```bash
git clone https://github.com/naeimDz/shared-notes-v2.git
cd shared-notes-v2
cp .env.example .env.local
npm install
npm run dev
```

<a id="architecture"></a>
## Architecture Highlights

- **Static Public Landing & Open Notebooks:** `/` (`src/app/page.tsx`) and `/user/[uid]` (`src/app/user/[uid]/page.tsx`) render without forcing auth session cookies on `RootLayout`.
- **Nested Workspace Shell:** `/dashboard`, `/smartsearch`, `/admin`, `/profile`, and `/settings` share `src/app/(workspace)/layout.tsx` enforced by `src/proxy.ts` and `requirePageUser()`.
- **Firebase Server Adapter:** `FirebaseAuthAdapter` (`src/core/lib/adapters/firebase-auth-adapter.ts`) and `FirestoreNotesRepository` (`src/features/notes/repository.ts`) run on the server with `CircuitBreaker` + `retryWithBackoff`, while Google Sign-In (`signInWithPopup`) is dynamically imported only on click.
- **Server-Side Search & Wiki-Links:** `SmartNoteFinder` (`src/features/notes/smart-finder.ts`) and `extractWikiLinks()` (`src/features/notes/schema.ts`) execute on the server with `0` client schema/search bundle overhead.

## Verification

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## License

[MIT](./LICENSE)
