# ADR-003: Ports & Adapters for Auth, Rate Limiting, and Audit Sinks

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

Hardcoding authentication, rate limiting, or audit logging to a single vendor (or to browser `localStorage`) couples domain logic to prototype infrastructure and breaks swap-ability when moving to production.

## Decision

Define explicit TypeScript ports (`AuthAdapter`, `RateLimiter`, `AuditSink`) in `src/core/` with zero-dependency in-memory/mock adapters wired end-to-end into Server Actions.

## Consequences

- **Positive:** The template boots out of the box with zero external credentials while exercising real Server Action pipelines, validation, and tests.
- **Positive:** Migrating to Supabase Auth, Upstash Redis, or Postgres audit tables requires swapping only the adapter binding, not feature components or routes.
- **Trade-off:** In-memory `MemoryRateLimiter` and `InMemoryAuditSink` are process-local; multi-instance serverless deployments must bind a shared store adapter.
