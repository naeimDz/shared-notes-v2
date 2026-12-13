export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitter?: boolean;
  /** Return false to fail fast (e.g. 4xx responses that a retry cannot fix). */
  shouldRetry?: (error: unknown) => boolean;
}

/**
 * Retries an async operation with exponential backoff and optional full jitter.
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    maxRetries = 3,
    baseDelayMs = 500,
    maxDelayMs = 15000,
    jitter = true,
    shouldRetry = () => true,
  } = options;

  let lastError: unknown;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (!shouldRetry(error)) {
        throw error;
      }

      if (attempt < maxRetries - 1) {
        const expDelay = Math.min(baseDelayMs * Math.pow(2, attempt), maxDelayMs);
        const delay = jitter ? Math.floor(Math.random() * expDelay) : expDelay;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Operation failed after retries');
}

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  resetTimeoutMs?: number;
  now?: () => number;
  /**
   * Decides whether an error means the upstream is unhealthy. Domain errors such as
   * wrong credentials or permission denied prove the upstream is alive and must not
   * count towards opening the circuit.
   */
  isFailure?: (error: unknown) => boolean;
}

export type CircuitState = 'closed' | 'open' | 'half-open';

/**
 * Circuit breaker to prevent cascading failures when upstream services degrade.
 */
export class CircuitBreaker {
  private failures = 0;
  private lastFailureTime = 0;
  private state: CircuitState = 'closed';
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly now: () => number;
  private readonly isFailure: (error: unknown) => boolean;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 60_000;
    this.now = options.now ?? (() => Date.now());
    this.isFailure = options.isFailure ?? (() => true);
  }

  getState(): CircuitState {
    if (this.state === 'open' && this.now() - this.lastFailureTime >= this.resetTimeoutMs) {
      return 'half-open';
    }
    return this.state;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    const currentState = this.getState();

    if (currentState === 'open') {
      throw new Error('Circuit breaker is OPEN');
    }

    if (currentState === 'half-open') {
      this.state = 'half-open';
    }

    try {
      const result = await fn();
      this.failures = 0;
      this.state = 'closed';
      return result;
    } catch (error) {
      if (!this.isFailure(error)) {
        // The upstream answered coherently; treat as a healthy round trip.
        this.failures = 0;
        this.state = 'closed';
        throw error;
      }

      this.failures++;
      this.lastFailureTime = this.now();

      if (this.state === 'half-open' || this.failures >= this.failureThreshold) {
        this.state = 'open';
      }
      throw error;
    }
  }
}

export async function withFallback<T>(
  fetchFn: () => Promise<T>,
  fallbackValue: T,
  onError?: (error: unknown) => void,
): Promise<T> {
  try {
    return await fetchFn();
  } catch (error) {
    onError?.(error);
    return fallbackValue;
  }
}
