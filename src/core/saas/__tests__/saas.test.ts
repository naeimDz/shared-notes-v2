import { describe, expect, it } from 'vitest';
import {
  AuditActions,
  CircuitBreaker,
  computeHmacSha256Hex,
  InMemoryAuditSink,
  isFeatureEnabled,
  MemoryRateLimiter,
  recordAuditEvent,
  verifyStripeWebhook,
  verifyWebhookSignature,
} from '@/core/saas';

describe('Webhook Verification', () => {
  it('verifies valid HMAC SHA-256 signatures and rejects tampered payloads', async () => {
    const secret = 'whsec_test_123456';
    const payload = JSON.stringify({ event: 'payment.succeeded', id: 'evt_1' });
    const signature = await computeHmacSha256Hex(payload, secret);

    expect(await verifyWebhookSignature(payload, signature, secret)).toBe(true);
    expect(await verifyWebhookSignature(`${payload} `, signature, secret)).toBe(false);
    expect(await verifyWebhookSignature(payload, 'deadbeef', secret)).toBe(false);
  });

  it('enforces Stripe timestamp replay window', async () => {
    const secret = 'whsec_stripe_test';
    const payload = '{"id":"evt_123"}';
    const timestamp = 1_700_000_000;
    const hex = await computeHmacSha256Hex(`${timestamp}.${payload}`, secret);
    const header = `t=${timestamp},v1=${hex}`;

    expect(
      await verifyStripeWebhook(payload, header, secret, {
        nowSeconds: timestamp + 60,
        toleranceSeconds: 300,
      }),
    ).toBe(true);

    expect(
      await verifyStripeWebhook(payload, header, secret, {
        nowSeconds: timestamp + 600,
        toleranceSeconds: 300,
      }),
    ).toBe(false);
  });
});

describe('Feature Flags', () => {
  it('denies role-restricted flags when user is absent or lacks role', () => {
    expect(isFeatureEnabled('ADVANCED_ANALYTICS', null)).toBe(false);
    expect(isFeatureEnabled('ADVANCED_ANALYTICS', { id: '1', role: 'user' })).toBe(false);
    expect(isFeatureEnabled('ADVANCED_ANALYTICS', { id: '1', role: 'admin' })).toBe(true);
  });

  it('respects global kill switches and explicit overrides', () => {
    expect(isFeatureEnabled('AI_ASSISTANT', { id: '1', role: 'admin' })).toBe(false);
    expect(
      isFeatureEnabled('AI_ASSISTANT', { id: '1', role: 'admin' }, { AI_ASSISTANT: true }),
    ).toBe(true);
  });
});

describe('CircuitBreaker & RateLimiter', () => {
  it('transitions closed -> open -> half-open -> closed', async () => {
    let clock = 1_000;
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      resetTimeoutMs: 5_000,
      now: () => clock,
    });

    await expect(
      breaker.execute(async () => {
        throw new Error('upstream 503');
      }),
    ).rejects.toThrow('upstream 503');
    expect(breaker.getState()).toBe('closed');

    await expect(
      breaker.execute(async () => {
        throw new Error('upstream 503');
      }),
    ).rejects.toThrow('upstream 503');
    expect(breaker.getState()).toBe('open');

    await expect(breaker.execute(async () => 'ok')).rejects.toThrow('Circuit breaker is OPEN');

    clock += 5_001;
    expect(breaker.getState()).toBe('half-open');
    expect(await breaker.execute(async () => 'recovered')).toBe('recovered');
    expect(breaker.getState()).toBe('closed');
  });

  it('enforces fixed-window rate limits and resets after window expires', async () => {
    let clock = 10_000;
    const limiter = new MemoryRateLimiter(() => clock);
    const config = { maxRequests: 2, windowMs: 1_000 };

    expect((await limiter.check('k1', config)).allowed).toBe(true);
    expect((await limiter.check('k1', config)).allowed).toBe(true);
    expect((await limiter.check('k1', config)).allowed).toBe(false);

    clock += 1_001;
    expect((await limiter.check('k1', config)).allowed).toBe(true);
  });
});

describe('Audit Sink', () => {
  it('records and caps recent audit events in order', async () => {
    const sink = new InMemoryAuditSink(2);
    await recordAuditEvent({ action: AuditActions.USER_LOGIN, actorEmail: 'a@example.com' }, sink);
    await recordAuditEvent({ action: AuditActions.PROFILE_UPDATED, actorEmail: 'a@example.com' }, sink);
    await recordAuditEvent({ action: AuditActions.USER_LOGOUT, actorEmail: 'a@example.com' }, sink);

    const recent = await sink.listRecent(10);
    expect(recent).toHaveLength(2);
    expect(recent[0].action).toBe(AuditActions.USER_LOGOUT);
    expect(recent[1].action).toBe(AuditActions.PROFILE_UPDATED);
  });
});
