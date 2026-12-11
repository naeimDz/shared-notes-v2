import type { UserRole } from '@/core/types/auth';

export interface FeatureFlag {
  key: string;
  enabled: boolean;
  rolloutPercentage?: number;
  allowedRoles?: readonly UserRole[];
  allowedEmails?: readonly string[];
}

export interface FeatureFlagContext {
  id?: string;
  email?: string;
  role?: UserRole;
}

export const FEATURE_FLAGS = {
  NEW_DASHBOARD: {
    key: 'new-dashboard',
    enabled: true,
    rolloutPercentage: 50,
  },
  AI_ASSISTANT: {
    key: 'ai-assistant',
    enabled: false,
  },
  ADVANCED_ANALYTICS: {
    key: 'advanced-analytics',
    enabled: true,
    allowedRoles: ['admin'],
  },
  BETA_FEATURES: {
    key: 'beta-features',
    enabled: true,
    allowedEmails: ['beta@example.com'],
  },
} as const satisfies Record<string, FeatureFlag>;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Pure, isomorphic feature flag evaluator.
 * Safe in Server Components, Server Actions, Edge, and Client Components.
 */
export function isFeatureEnabled(
  flagKey: FeatureFlagKey,
  user?: FeatureFlagContext | null,
  overrides?: Partial<Record<FeatureFlagKey, boolean>>,
): boolean {
  if (overrides && typeof overrides[flagKey] === 'boolean') {
    return overrides[flagKey] as boolean;
  }

  const flag: FeatureFlag | undefined = FEATURE_FLAGS[flagKey];
  if (!flag || !flag.enabled) return false;

  if (flag.allowedRoles) {
    if (!user?.role || !flag.allowedRoles.includes(user.role)) {
      return false;
    }
  }

  if (flag.allowedEmails) {
    const email = user?.email?.toLowerCase();
    if (!email || !flag.allowedEmails.some((allowed) => allowed.toLowerCase() === email)) {
      return false;
    }
  }

  if (flag.rolloutPercentage !== undefined) {
    if (!user?.id) return false;
    const bucket = fnv1aHash(`${flag.key}:${user.id}`) % 100;
    return bucket < flag.rolloutPercentage;
  }

  return true;
}
