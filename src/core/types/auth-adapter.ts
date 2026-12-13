import type { User, UserRole } from './auth';

/**
 * Credentials issued by an identity backend that the app must hold on the user's
 * behalf (for example a Firebase ID token used to call Firestore under security rules).
 * Adapters that authenticate without a downstream token (the mock adapter) omit it.
 */
export interface UpstreamCredentials {
  accessToken: string;
  refreshToken?: string;
  /** Lifetime of `accessToken` in seconds, as reported by the provider. */
  expiresInSeconds: number;
}

export interface AuthResult {
  user: User;
  upstream?: UpstreamCredentials;
}

/**
 * Port contract for authentication backends.
 * Adapters return a verified identity plus optional upstream credentials; persisting
 * them in HttpOnly cookies is the job of the server session layer, never the adapter.
 */
export interface AuthAdapter {
  readonly name: string;
  signIn(email: string, password: string): Promise<AuthResult>;
  signUp(email: string, password: string, name?: string): Promise<AuthResult>;
  /**
   * Exchange a token obtained by a browser-side provider flow (e.g. Google popup)
   * for a verified identity. Optional: only providers with such flows implement it.
   */
  signInWithToken?(token: string, refreshToken?: string): Promise<AuthResult>;
  /**
   * Mint a fresh access token from a refresh token. Implementing this tells the
   * session layer that upstream credentials are required for private data access.
   * Returns null when the refresh token is revoked or expired.
   */
  refresh?(refreshToken: string): Promise<UpstreamCredentials | null>;
  signOut(userId?: string): Promise<void>;
  hasRole(user: User | null, role: UserRole): boolean;
}

export type AuthErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_CREDENTIALS'
  | 'SESSION_EXPIRED'
  | 'UNAVAILABLE';

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: AuthErrorCode,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

/** Errors that mean "the provider is unhealthy" (as opposed to "the user is wrong"). */
export function isAuthOutage(error: unknown): boolean {
  return !(error instanceof AuthError) || error.code === 'UNAVAILABLE';
}
