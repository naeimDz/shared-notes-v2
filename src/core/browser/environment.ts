/**
 * ENVIRONMENT AWARENESS
 * 
 * Detect user's locale, timezone, and accessibility preferences.
 */

/**
 * GET USER LOCALE
 * Returns the user's browser locale (e.g., 'en-US', 'fr-FR', 'ar-DZ').
 */
export function getUserLocale(): string {
    if (typeof window === 'undefined') return 'en-US';
    return navigator.language || 'en-US';
}

/**
 * GET TIMEZONE
 * Returns the user's timezone (e.g., 'Africa/Algiers').
 */
export function getTimezone(): string {
    if (typeof window === 'undefined') return 'UTC';
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * PREFERS REDUCED MOTION
 * Check if user prefers reduced animations (accessibility).
 */
export function prefersReducedMotion(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * PREFERS DARK MODE
 * Check if user's OS is in dark mode.
 */
export function prefersDarkMode(): boolean {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * IS MOBILE
 * Simple mobile detection.
 */
export function isMobile(): boolean {
    if (typeof window === 'undefined') return false;
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/**
 * GET DEVICE TYPE
 */
export function getDeviceType(): 'mobile' | 'tablet' | 'desktop' {
    if (typeof window === 'undefined') return 'desktop';

    const width = window.innerWidth;
    if (width < 768) return 'mobile';
    if (width < 1024) return 'tablet';
    return 'desktop';
}
