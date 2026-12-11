/**
 * NAVIGATION INTELLIGENCE
 * 
 * Track where users go without analytics.
 */

import { getPreference, setPreference } from './preferences';

const MAX_RECENT_ROUTES = 5;

/**
 * SAVE LAST PATH
 * Remember the last page the user visited.
 */
export function saveLastPath(path: string): void {
    setPreference('lastPath', path);
}

/**
 * GET LAST PATH
 * Retrieve the last visited page.
 */
export function getLastPath(): string | null {
    return getPreference<string | null>('lastPath', null);
}

/**
 * REMEMBER LAST VISITED
 * Auto-save current path on navigation.
 */
export function rememberLastVisited(): void {
    if (typeof window === 'undefined') return;
    saveLastPath(window.location.pathname);
}

/**
 * GET RECENT ROUTES
 * Returns the last N visited routes.
 */
export function getRecentRoutes(): string[] {
    return getPreference<string[]>('recentRoutes', []);
}

/**
 * ADD TO RECENT ROUTES
 * Adds a route to the recent history (max 5).
 */
export function addToRecentRoutes(path: string): void {
    const recent = getRecentRoutes();

    // Remove duplicates
    const filtered = recent.filter(r => r !== path);

    // Add to front
    filtered.unshift(path);

    // Keep only last N
    const trimmed = filtered.slice(0, MAX_RECENT_ROUTES);

    setPreference('recentRoutes', trimmed);
}

/**
 * IS FIRST VISIT
 * Check if this is the user's first time on the site.
 */
export function isFirstVisit(): boolean {
    const hasVisited = getPreference<boolean>('hasVisited', false);

    if (!hasVisited) {
        setPreference('hasVisited', true);
        return true;
    }

    return false;
}
