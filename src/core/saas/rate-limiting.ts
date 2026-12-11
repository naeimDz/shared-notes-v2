export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export interface RateLimiter {
  check(key: string, config?: RateLimitConfig): Promise<RateLimitResult>;
}

interface BucketRecord {
  count: number;
  resetAt: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  maxRequests: 20,
  windowMs: 60_000,
};

/**
 * In-memory fixed-window rate limiter suitable for single-instance dev/MVP Server Actions.
 * Swap with an Upstash/Redis RateLimiter adapter for multi-instance production deployments.
 */
export class MemoryRateLimiter implements RateLimiter {
  private readonly store = new Map<string, BucketRecord>();
  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  async check(key: string, config: RateLimitConfig = DEFAULT_CONFIG): Promise<RateLimitResult> {
    const now = this.now();
    this.pruneExpired(now);

    const existing = this.store.get(key);
    if (!existing || now >= existing.resetAt) {
      const resetAt = now + config.windowMs;
      this.store.set(key, { count: 1, resetAt });
      return {
        allowed: true,
        remaining: Math.max(0, config.maxRequests - 1),
        resetAt,
      };
    }

    if (existing.count >= config.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetAt: existing.resetAt,
      };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, config.maxRequests - existing.count),
      resetAt: existing.resetAt,
    };
  }

  private pruneExpired(now: number): void {
    if (this.store.size < 500) return;
    for (const [k, record] of this.store.entries()) {
      if (now >= record.resetAt) {
        this.store.delete(k);
      }
    }
  }
}

export const rateLimiter: RateLimiter = new MemoryRateLimiter();

export const RateLimits = {
  AUTH: { maxRequests: 10, windowMs: 60_000 },
  MUTATION: { maxRequests: 20, windowMs: 60_000 },
  SEARCH: { maxRequests: 30, windowMs: 60_000 },
} as const satisfies Record<string, RateLimitConfig>;
