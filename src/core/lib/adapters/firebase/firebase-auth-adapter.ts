import type { User, UserRole } from '@/core/types/auth';
import {
  AuthError,
  isAuthOutage,
  type AuthAdapter,
  type AuthResult,
  type UpstreamCredentials,
} from '@/core/types/auth-adapter';
import { CircuitBreaker, retryWithBackoff } from '@/core/saas/graceful-degradation';

const IDENTITY_BASE = 'https://identitytoolkit.googleapis.com/v1';
const SECURE_TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';

/** Identity Toolkit error codes that prove the user (not the service) is wrong. */
const CREDENTIAL_ERRORS = [
  'INVALID_LOGIN_CREDENTIALS',
  'INVALID_PASSWORD',
  'EMAIL_NOT_FOUND',
  'INVALID_ID_TOKEN',
  'USER_DISABLED',
  'EMAIL_EXISTS',
  'WEAK_PASSWORD',
  'INVALID_EMAIL',
  'TOKEN_EXPIRED',
  'INVALID_REFRESH_TOKEN',
];

export interface FirebaseIdentityOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
  breaker?: CircuitBreaker;
}

interface IdentityAuthResponse {
  idToken: string;
  refreshToken: string;
  expiresIn: string;
  localId: string;
  email: string;
  displayName?: string;
}

interface AccountsLookupResponse {
  users?: Array<{ localId: string; email?: string; displayName?: string }>;
}

function deriveRole(email: string): UserRole {
  const normalized = email.trim().toLowerCase();
  return normalized.startsWith('admin@') || normalized.includes('+admin@') ? 'admin' : 'user';
}

function displayNameFor(displayName: string | undefined, email: string): string {
  if (displayName && displayName.trim().length > 0) return displayName.trim();
  const local = email.split('@')[0] ?? 'member';
  return local.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function toUpstream(idToken: string, refreshToken: string | undefined, expiresIn: string): UpstreamCredentials {
  return {
    accessToken: idToken,
    refreshToken,
    expiresInSeconds: Number.parseInt(expiresIn, 10) || 3600,
  };
}

/**
 * Firebase Auth over the Identity Toolkit REST API.
 *
 * Why REST and not the client SDK: the server never needs the SDK's persistence,
 * popup resolver, or IndexedDB machinery, so the template ships zero Firebase bytes
 * to the browser and keeps the API key out of client bundles.
 */
export class FirebaseAuthAdapter implements AuthAdapter {
  readonly name = 'firebase-identity-rest';

  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker: CircuitBreaker;

  constructor(options: FirebaseIdentityOptions) {
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.breaker =
      options.breaker ??
      new CircuitBreaker({
        failureThreshold: 4,
        resetTimeoutMs: 30_000,
        isFailure: isAuthOutage,
      });
  }

  private async call<T>(url: string, init: RequestInit): Promise<T> {
    return this.breaker.execute(() =>
      retryWithBackoff(
        async () => {
          let res: Response;
          try {
            res = await this.fetchImpl(url, { ...init, cache: 'no-store' });
          } catch {
            throw new AuthError('Identity provider is unreachable.', 'UNAVAILABLE');
          }

          const data = (await res.json().catch(() => ({}))) as T & {
            error?: { message?: string };
          };

          if (res.ok) return data;

          const message = data.error?.message ?? '';
          if (CREDENTIAL_ERRORS.some((code) => message.includes(code))) {
            throw new AuthError('Invalid credentials or expired token.', 'INVALID_CREDENTIALS');
          }
          if (res.status >= 500 || res.status === 429) {
            throw new AuthError('Identity provider is temporarily unavailable.', 'UNAVAILABLE');
          }
          throw new AuthError(message || 'Authentication failed.', 'UNAUTHORIZED');
        },
        {
          maxRetries: 2,
          baseDelayMs: 250,
          shouldRetry: isAuthOutage,
        },
      ),
    );
  }

  private identityCall<T>(endpoint: string, body: Record<string, unknown>): Promise<T> {
    return this.call<T>(`${IDENTITY_BASE}/${endpoint}?key=${this.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  private fromSignIn(data: IdentityAuthResponse, nameOverride?: string): AuthResult {
    const user: User = {
      id: data.localId,
      email: data.email,
      role: deriveRole(data.email),
      name: displayNameFor(nameOverride ?? data.displayName, data.email),
    };
    return { user, upstream: toUpstream(data.idToken, data.refreshToken, data.expiresIn) };
  }

  async signIn(email: string, password: string): Promise<AuthResult> {
    const data = await this.identityCall<IdentityAuthResponse>('accounts:signInWithPassword', {
      email: email.trim().toLowerCase(),
      password,
      returnSecureToken: true,
    });
    return this.fromSignIn(data);
  }

  async signUp(email: string, password: string, name?: string): Promise<AuthResult> {
    const data = await this.identityCall<IdentityAuthResponse>('accounts:signUp', {
      email: email.trim().toLowerCase(),
      password,
      returnSecureToken: true,
    });
    return this.fromSignIn(data, name);
  }

  /**
   * Verifies an ID token minted in the browser (Google popup, etc.) by asking Google
   * to resolve it. The token is only trusted after Google confirms it.
   */
  async signInWithToken(token: string, refreshToken?: string): Promise<AuthResult> {
    const data = await this.identityCall<AccountsLookupResponse>('accounts:lookup', {
      idToken: token,
    });

    const found = data.users?.[0];
    if (!found?.email) {
      throw new AuthError('Invalid Firebase token.', 'INVALID_CREDENTIALS');
    }

    const user: User = {
      id: found.localId,
      email: found.email,
      role: deriveRole(found.email),
      name: displayNameFor(found.displayName, found.email),
    };

    return {
      user,
      upstream: { accessToken: token, refreshToken, expiresInSeconds: 3600 },
    };
  }

  async refresh(refreshToken: string): Promise<UpstreamCredentials | null> {
    try {
      const data = await this.call<{
        id_token?: string;
        refresh_token?: string;
        expires_in?: string;
      }>(`${SECURE_TOKEN_URL}?key=${this.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
      });

      if (!data.id_token) return null;
      return toUpstream(data.id_token, data.refresh_token ?? refreshToken, data.expires_in ?? '3600');
    } catch (error) {
      // A revoked token is a normal outcome; an outage must surface to the caller.
      if (error instanceof AuthError && error.code !== 'UNAVAILABLE') return null;
      throw error;
    }
  }

  async signOut(): Promise<void> {
    // Cookies are cleared by server-auth; Firebase ID tokens simply expire.
  }

  hasRole(user: User | null, role: UserRole): boolean {
    return user?.role === role;
  }
}
