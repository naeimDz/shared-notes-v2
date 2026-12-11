import { clearAllPreferences } from './preferences';

interface DebugHandle {
  clearPreferences: () => void;
  dumpStorage: () => void;
  resetOnboarding: () => void;
  simulateFirstVisit: () => void;
}

export function exposeDebug(): void {
  if (typeof window === 'undefined') return;
  if (process.env.NODE_ENV !== 'development') return;

  const debugWindow = window as Window & { __DEBUG__?: DebugHandle };

  debugWindow.__DEBUG__ = {
    clearPreferences: () => {
      clearAllPreferences();
    },
    dumpStorage: () => {
      console.log('localStorage:', { ...localStorage });
      console.log('sessionStorage:', { ...sessionStorage });
    },
    resetOnboarding: () => {
      localStorage.removeItem('mvp_pref:v1:seen_onboarding-complete');
    },
    simulateFirstVisit: () => {
      localStorage.removeItem('mvp_pref:v1:hasVisited');
    },
  };
}

export function logPerformance(label: string): void {
  if (typeof window === 'undefined') return;
  if (process.env.NODE_ENV !== 'development') return;

  if ('performance' in window) {
    const entries = performance.getEntriesByType('navigation');
    console.log(`[perf] ${label}:`, entries[0]);
  }
}
