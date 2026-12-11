type NetworkInformationLike = {
  effectiveType?: string;
  rtt?: number;
};

type NavigatorWithExtras = Navigator & {
  standalone?: boolean;
  deviceMemory?: number;
  connection?: NetworkInformationLike;
  getBattery?: () => Promise<{ level: number; charging: boolean }>;
};

export type BrowserCapability =
  | 'share-api'
  | 'clipboard'
  | 'notifications'
  | 'geolocation'
  | 'vibration'
  | 'speech'
  | 'webgl'
  | 'webp'
  | 'service-worker';

export function supports(capability: BrowserCapability): boolean {
  if (typeof window === 'undefined') return false;

  switch (capability) {
    case 'share-api':
      return 'share' in navigator;
    case 'clipboard':
      return 'clipboard' in navigator;
    case 'notifications':
      return 'Notification' in window;
    case 'geolocation':
      return 'geolocation' in navigator;
    case 'vibration':
      return 'vibrate' in navigator;
    case 'speech':
      return 'speechSynthesis' in window;
    case 'webgl':
      try {
        const canvas = document.createElement('canvas');
        return Boolean(canvas.getContext('webgl') || canvas.getContext('experimental-webgl'));
      } catch {
        return false;
      }
    case 'webp':
      return document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp');
    case 'service-worker':
      return 'serviceWorker' in navigator;
  }
}

export function isInstalledPWA(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as NavigatorWithExtras;
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

export function isInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  return window.self !== window.top;
}

export function isPWAInstallable(): boolean {
  if (typeof window === 'undefined') return false;
  return 'BeforeInstallPromptEvent' in window;
}

export function isLowEndDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as NavigatorWithExtras;

  const cores = navigator.hardwareConcurrency || 4;
  if (cores <= 2) return true;

  if (nav.deviceMemory && nav.deviceMemory <= 2) return true;

  const effectiveType = nav.connection?.effectiveType;
  return effectiveType === '2g' || effectiveType === 'slow-2g';
}

export function getConnectionQuality(): 'fast' | 'slow' | 'offline' | 'unknown' {
  if (typeof navigator === 'undefined') return 'unknown';
  if (!navigator.onLine) return 'offline';

  const effectiveType = (navigator as NavigatorWithExtras).connection?.effectiveType;
  if (effectiveType === '4g') return 'fast';
  if (effectiveType === '3g' || effectiveType === '2g' || effectiveType === 'slow-2g') return 'slow';
  return 'unknown';
}

export async function getBatteryLevel(): Promise<number | null> {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as NavigatorWithExtras;
  if (typeof nav.getBattery !== 'function') return null;

  try {
    const battery = await nav.getBattery();
    return Math.round(battery.level * 100);
  } catch {
    return null;
  }
}

export function getScreenSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1920, height: 1080 };
  return { width: window.screen.width, height: window.screen.height };
}

export function isRetina(): boolean {
  if (typeof window === 'undefined') return false;
  return window.devicePixelRatio > 1;
}

export function getOrientation(): 'portrait' | 'landscape' {
  if (typeof window === 'undefined') return 'landscape';
  return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
}
