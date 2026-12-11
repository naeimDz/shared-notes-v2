const STORAGE_PREFIX = 'mvp_pref:v1:';

export function getPreference<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;

  try {
    const stored = localStorage.getItem(STORAGE_PREFIX + key);
    return stored !== null ? (JSON.parse(stored) as T) : defaultValue;
  } catch {
    return defaultValue;
  }
}

export function setPreference<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (error) {
    console.warn('Failed to save preference:', key, error);
  }
}

export function removePreference(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_PREFIX + key);
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
}

export function clearAllPreferences(): void {
  if (typeof window === 'undefined') return;

  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(STORAGE_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage access errors
  }
}

export const PreferenceKeys = {
  THEME: 'theme',
  SIDEBAR_COLLAPSED: 'sidebarCollapsed',
  LANGUAGE: 'language',
  TABLE_PAGE_SIZE: 'tablePageSize',
  LAST_VISITED_TAB: 'lastVisitedTab',
} as const;
