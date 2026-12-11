export type SafeResult<T> = [T, null] | [null, Error];

export async function safeAsync<T>(promise: Promise<T>): Promise<SafeResult<T>> {
  try {
    const data = await promise;
    return [data, null];
  } catch (error) {
    return [null, error instanceof Error ? error : new Error(String(error))];
  }
}

export function safeTry<T>(fn: () => T): SafeResult<T> {
  try {
    return [fn(), null];
  } catch (error) {
    return [null, error instanceof Error ? error : new Error(String(error))];
  }
}

const warnedKeys = new Set<string>();

export function warnOnce(key: string, message: string): void {
  if (process.env.NODE_ENV !== 'development') return;
  if (warnedKeys.has(key)) return;
  warnedKeys.add(key);
  console.warn(`[dev] ${message}`);
}

export function assert(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export function isDefined<T>(value: T | null | undefined): value is T {
  return value !== null && value !== undefined;
}

export function isString(value: unknown): value is string {
  return typeof value === 'string';
}

export function isNumber(value: unknown): value is number {
  return typeof value === 'number' && !Number.isNaN(value);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function markStart(label: string): void {
  if (typeof performance === 'undefined') return;
  performance.mark(`${label}-start`);
}

export function markEnd(label: string): number {
  if (typeof performance === 'undefined') return 0;
  performance.mark(`${label}-end`);
  const measure = performance.measure(label, `${label}-start`, `${label}-end`);
  return measure.duration;
}
