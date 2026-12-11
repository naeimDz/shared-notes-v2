interface OptimisticConfig<T> {
  key: string;
  updater: (current: T | undefined) => T;
  rollbackOnFail?: boolean;
}

const optimisticCache = new Map<string, unknown>();

export function optimisticUpdate<T>(
  config: OptimisticConfig<T>,
  asyncFn: () => Promise<void>,
): { current: T; rollback: () => void } {
  const { key, updater, rollbackOnFail = true } = config;
  const original = optimisticCache.get(key) as T | undefined;
  const updated = updater(original);

  optimisticCache.set(key, updated);

  asyncFn().catch(() => {
    if (rollbackOnFail) {
      optimisticCache.set(key, original);
    }
  });

  return {
    current: updated,
    rollback: () => optimisticCache.set(key, original),
  };
}

export function setOptimisticData<T>(key: string, data: T): void {
  optimisticCache.set(key, data);
}

export function getOptimisticData<T>(key: string): T | undefined {
  return optimisticCache.get(key) as T | undefined;
}

const pendingRequests = new Map<string, Promise<unknown>>();

export async function dedupeRequest<T>(
  key: string,
  fn: () => Promise<T>,
): Promise<T> {
  const inflight = pendingRequests.get(key);
  if (inflight) {
    return inflight as Promise<T>;
  }

  const promise = fn().finally(() => {
    pendingRequests.delete(key);
  });

  pendingRequests.set(key, promise);
  return promise;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const ttlCache = new Map<string, CacheEntry<unknown>>();

function parseTTL(ttl: string): number {
  const match = ttl.match(/^(\d+)(s|m|h)$/);
  if (!match) return 300_000;

  const value = Number.parseInt(match[1], 10);
  switch (match[2]) {
    case 's':
      return value * 1000;
    case 'm':
      return value * 60_000;
    case 'h':
      return value * 3_600_000;
    default:
      return 300_000;
  }
}

export async function getCached<T>(
  key: string,
  options: { ttl: string },
  fetchFn: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const cached = ttlCache.get(key) as CacheEntry<T> | undefined;

  if (cached && now < cached.expiresAt) {
    return cached.data;
  }

  const data = await fetchFn();
  ttlCache.set(key, {
    data,
    expiresAt: now + parseTTL(options.ttl),
  });

  return data;
}

export function invalidateCache(key: string): void {
  ttlCache.delete(key);
}

export function clearAllCache(): void {
  ttlCache.clear();
  pendingRequests.clear();
  optimisticCache.clear();
}
