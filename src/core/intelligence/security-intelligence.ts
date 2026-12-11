import { getPreference, setPreference } from '@/core/browser';

let clipboardTimeout: ReturnType<typeof setTimeout> | null = null;

function parseDuration(str: string): number {
  const match = str.match(/^(\d+)(s|m)$/);
  if (!match) return 30_000;
  const value = Number.parseInt(match[1], 10);
  return match[2] === 'm' ? value * 60_000 : value * 1000;
}

export async function safeCopy(
  text: string,
  options: { expireIn?: string; onExpire?: () => void } = {},
): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    return false;
  }

  try {
    await navigator.clipboard.writeText(text);

    if (options.expireIn) {
      const ms = parseDuration(options.expireIn);
      if (clipboardTimeout) clearTimeout(clipboardTimeout);

      clipboardTimeout = setTimeout(async () => {
        try {
          await navigator.clipboard.writeText('');
        } catch {
          // Ignore clipboard write errors if tab lost focus
        }
        options.onExpire?.();
      }, ms);
    }

    return true;
  } catch {
    return false;
  }
}

export function onTabVisibilityChange(callback: (visible: boolean) => void): () => void {
  if (typeof document === 'undefined') return () => {};

  const handler = () => {
    callback(document.visibilityState === 'visible');
  };

  document.addEventListener('visibilitychange', handler);
  return () => document.removeEventListener('visibilitychange', handler);
}

export function isTabVisible(): boolean {
  if (typeof document === 'undefined') return true;
  return document.visibilityState === 'visible';
}

export function onceEver(key: string, fn: () => void): boolean {
  const done = getPreference<boolean>(`onceEver_${key}`, false);
  if (done) return false;
  fn();
  setPreference(`onceEver_${key}`, true);
  return true;
}

export function resetOnceEver(key: string): void {
  setPreference(`onceEver_${key}`, false);
}

export function maskSensitiveData(value: string, visibleChars = 4): string {
  if (value.length <= visibleChars) return '*'.repeat(value.length);
  return '*'.repeat(value.length - visibleChars) + value.slice(-visibleChars);
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  return `${local[0]}${'*'.repeat(Math.max(0, local.length - 1))}@${domain}`;
}
