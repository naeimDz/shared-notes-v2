import { getPreference, setPreference } from '@/core/browser';

export interface AnalyticsEvent {
  event: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

const MAX_EVENTS = 200;

export function trackHint(event: string, metadata?: Record<string, unknown>): void {
  const events = getPreference<AnalyticsEvent[]>('softAnalytics', []);
  events.push({ event, timestamp: Date.now(), metadata });
  setPreference('softAnalytics', events.slice(-MAX_EVENTS));
}

export function getAnalyticsEvents(): AnalyticsEvent[] {
  return getPreference<AnalyticsEvent[]>('softAnalytics', []);
}

export function clearAnalytics(): void {
  setPreference('softAnalytics', []);
}

export interface FeatureUsage {
  feature: string;
  count: number;
  lastUsed: number;
  firstUsed: number;
}

export function trackFeatureUsage(feature: string): void {
  const usages = getPreference<Record<string, FeatureUsage>>('featureUsage', {});
  const now = Date.now();

  if (usages[feature]) {
    usages[feature].count += 1;
    usages[feature].lastUsed = now;
  } else {
    usages[feature] = {
      feature,
      count: 1,
      lastUsed: now,
      firstUsed: now,
    };
  }

  setPreference('featureUsage', usages);
}

export function getFeatureUsage(): FeatureUsage[] {
  const usages = getPreference<Record<string, FeatureUsage>>('featureUsage', {});
  return Object.values(usages).sort((a, b) => b.count - a.count);
}

export interface FrustrationConfig {
  rageClicks?: boolean;
  deadClicks?: boolean;
}

export interface FrustrationData {
  rageClickCount: number;
  deadClickCount: number;
  lastDetected: number;
}

const DEFAULT_FRUSTRATION: FrustrationData = {
  rageClickCount: 0,
  deadClickCount: 0,
  lastDetected: 0,
};

export function detectFrustration(config: FrustrationConfig = {}): () => void {
  if (typeof window === 'undefined') return () => {};

  const { rageClicks = true, deadClicks = true } = config;
  let clickTimestamps: number[] = [];

  const handleClick = (e: MouseEvent) => {
    if (rageClicks) {
      const now = Date.now();
      clickTimestamps = clickTimestamps.filter((t) => now - t < 1000);
      clickTimestamps.push(now);

      if (clickTimestamps.length >= 3) {
        recordFrustration('rageClick');
        trackHint('frustration-rage-click', {
          element: (e.target as HTMLElement | null)?.tagName,
        });
      }
    }

    if (deadClicks) {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const isInteractive = target.matches(
        'a, button, input, select, textarea, [role="button"]',
      );
      if (!isInteractive && target.tagName !== 'BODY') {
        recordFrustration('deadClick');
      }
    }
  };

  window.addEventListener('click', handleClick);
  return () => window.removeEventListener('click', handleClick);
}

function recordFrustration(type: 'rageClick' | 'deadClick'): void {
  const data = getPreference<FrustrationData>('frustrationData', { ...DEFAULT_FRUSTRATION });
  if (type === 'rageClick') data.rageClickCount += 1;
  if (type === 'deadClick') data.deadClickCount += 1;
  data.lastDetected = Date.now();
  setPreference('frustrationData', data);
}

export function getFrustrationData(): FrustrationData {
  return getPreference<FrustrationData>('frustrationData', { ...DEFAULT_FRUSTRATION });
}
