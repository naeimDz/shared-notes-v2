# Engineering Task Prompts

## Add a New Protected Feature Slice

```text
src/features/<feature>/
├── schema.ts          # Zod input schemas
├── actions.ts         # 'use server' handlers returning ActionResult<T>
├── components/        # Interactive 'use client' leaf components only
└── __tests__/         # Vitest unit tests
```

Every Server Action in `actions.ts` must follow this order:
1. `requireRole(...)` inside `try/catch` (returning `actionErr('UNAUTHORIZED' | 'FORBIDDEN', ...)`).
2. `rateLimiter.check(...)` (returning `actionErr('RATE_LIMITED', ...)`).
3. `schema.safeParse(...)` (returning `actionErr('VALIDATION_ERROR', ..., fieldErrors)`).
4. Execute adapter/domain mutation + `recordAuditEvent(...)`.
5. `revalidatePath(...)` and return `actionOk(data, message)`.

## Add a New Protected Route

1. Add route prefix and allowed roles to `PROTECTED_ROUTES` and `config.matcher` in `src/proxy.ts`.
2. In `src/app/<route>/page.tsx` (Server Component), call `const user = await requirePageUser('admin')` (or `('admin', 'user')`) at the top of the component.
3. Pass only minimal primitive/subset props to any client island.
