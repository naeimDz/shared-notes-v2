const SESSION_PREFIX = 'mvp_session:v1:';

export function sessionValue<T>(key: string, defaultValue?: T): T | null {
  if (typeof window === 'undefined') return defaultValue ?? null;

  try {
    const stored = sessionStorage.getItem(SESSION_PREFIX + key);
    return stored !== null ? (JSON.parse(stored) as T) : (defaultValue ?? null);
  } catch {
    return defaultValue ?? null;
  }
}

export function setSessionValue<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;

  try {
    sessionStorage.setItem(SESSION_PREFIX + key, JSON.stringify(value));
  } catch (error) {
    console.warn('Failed to save session value:', key, error);
  }
}

export function removeSessionValue(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(SESSION_PREFIX + key);
  } catch {
    // Ignore storage access errors
  }
}

export function isNewSession(): boolean {
  if (typeof window === 'undefined') return false;

  const marker = sessionValue<boolean>('_init');
  if (!marker) {
    setSessionValue('_init', true);
    return true;
  }
  return false;
}

export function oncePerSession(key: string, fn: () => void): void {
  if (typeof window === 'undefined') return;

  const hasRun = sessionValue<boolean>(`once_${key}`);
  if (!hasRun) {
    fn();
    setSessionValue(`once_${key}`, true);
  }
}
