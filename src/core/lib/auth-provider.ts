import type { AuthAdapter } from '@/core/types/auth-adapter';
import { getAuthProviderName, getFirebaseConfig } from '@/env';
import { FirebaseAuthAdapter } from './adapters/firebase/firebase-auth-adapter';
import { mockAuthAdapter } from './adapters/mock-auth-adapter';

let cached: AuthAdapter | null = null;

/**
 * Single binding point for the identity backend. Features and the proxy depend on the
 * AuthAdapter port only; switching providers is a one-line env change (AUTH_PROVIDER).
 */
export function getAuthAdapter(): AuthAdapter {
  if (cached) return cached;

  switch (getAuthProviderName()) {
    case 'firebase': {
      const { apiKey } = getFirebaseConfig();
      cached = new FirebaseAuthAdapter({ apiKey });
      break;
    }
    case 'mock':
    default:
      cached = mockAuthAdapter;
  }

  return cached;
}

/** True when the active provider issues upstream credentials that must stay fresh. */
export function providerNeedsUpstream(): boolean {
  return typeof getAuthAdapter().refresh === 'function';
}
