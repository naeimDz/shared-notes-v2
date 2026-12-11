import { getPreference, setPreference } from './preferences';

const SEEN_PREFIX = 'seen_';

export function hasSeen(featureKey: string): boolean {
  return getPreference<boolean>(SEEN_PREFIX + featureKey, false);
}

export function markAsSeen(featureKey: string): void {
  setPreference(SEEN_PREFIX + featureKey, true);
}

export function resetSeen(featureKey: string): void {
  setPreference(SEEN_PREFIX + featureKey, false);
}

export function saveUIState<T>(key: string, value: T): void {
  setPreference(`ui_${key}`, value);
}

export function loadUIState<T>(key: string, defaultValue?: T): T | null {
  return getPreference<T | null>(`ui_${key}`, defaultValue ?? null);
}

export const BehaviorKeys = {
  NEW_DASHBOARD: 'new-dashboard',
  WELCOME_TOOLTIP: 'welcome-tooltip',
  FEATURE_ANNOUNCEMENT: 'feature-announcement',
  ONBOARDING_COMPLETE: 'onboarding-complete',
} as const;
