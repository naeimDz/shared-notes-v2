import { describe, expect, it, vi } from 'vitest';
import { CircuitBreaker, retryWithBackoff } from '@/core/saas';

class DomainError extends Error {}

describe('retryWithBackoff', () => {
  it('fails fast when shouldRetry rejects the error', async () => {
    const fn = vi.fn().mockRejectedValue(new DomainError('wrong password'));

    await expect(
      retryWithBackoff(fn, {
        maxRetries: 4,
        baseDelayMs: 1,
        shouldRetry: (e) => !(e instanceof DomainError),
      }),
    ).rejects.toBeInstanceOf(DomainError);

    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries transient errors up to maxRetries', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('503'))
      .mockRejectedValueOnce(new Error('503'))
      .mockResolvedValue('ok');

    await expect(retryWithBackoff(fn, { maxRetries: 3, baseDelayMs: 1, jitter: false })).resolves.toBe(
      'ok',
    );
    expect(fn).toHaveBeenCalledTimes(3);
  });
});

describe('CircuitBreaker isFailure', () => {
  it('does not open on domain errors, so bad passwords cannot lock everyone out', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      isFailure: (e) => !(e instanceof DomainError),
    });

    for (let i = 0; i < 5; i++) {
      await expect(
        breaker.execute(async () => {
          throw new DomainError('INVALID_PASSWORD');
        }),
      ).rejects.toBeInstanceOf(DomainError);
    }

    expect(breaker.getState()).toBe('closed');
    await expect(breaker.execute(async () => 'still serving')).resolves.toBe('still serving');
  });

  it('still opens on real outages', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      isFailure: (e) => !(e instanceof DomainError),
    });

    for (let i = 0; i < 2; i++) {
      await expect(
        breaker.execute(async () => {
          throw new Error('upstream 503');
        }),
      ).rejects.toThrow('upstream 503');
    }

    expect(breaker.getState()).toBe('open');
  });
});
