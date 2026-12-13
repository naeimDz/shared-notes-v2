import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { User, UserRole } from '@/core/types/auth';
import { AuthError, type UpstreamCredentials } from '@/core/types/auth-adapter';
import {
  DEFAULT_SESSION_TTL_SECONDS,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from './session';
import {
  UPSTREAM_ACCESS_COOKIE,
  UPSTREAM_REFRESH_COOKIE,
  upstreamCookies,
} from './upstream-cookies';

/**
 * Reads and cryptographically verifies the current HttpOnly session cookie.
 * Deduplicated per-request via React.cache() for Server Components.
 */
export const getServerUser = cache(async (): Promise<User | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
});

/**
 * The provider access token (e.g. Firebase ID token) for calling private upstream APIs.
 *
 * This only reads. Refreshing is done by proxy.ts, the one place that can both mutate
 * cookies and forward the refreshed value to the rendering that follows. Returns null
 * when the provider issues no token or the session has no valid one.
 */
export const getUpstreamAccessToken = cache(async (): Promise<string | null> => {
  const cookieStore = await cookies();
  return cookieStore.get(UPSTREAM_ACCESS_COOKIE)?.value ?? null;
});

/**
 * Page-level Server Component guard.
 * Redirects unauthenticated or unauthorized visitors before rendering.
 */
export async function requirePageUser(...allowedRoles: UserRole[]): Promise<User> {
  const user = await getServerUser();

  if (!user) {
    redirect('/login');
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    redirect('/?error=unauthorized');
  }

  return user;
}

/**
 * Mutation / API boundary guard (Server Actions & Route Handlers).
 * Throws AuthError so callers return typed ActionResult / HTTP 401|403.
 */
export async function requireRole(...allowedRoles: UserRole[]): Promise<User> {
  const user = await getServerUser();

  if (!user) {
    throw new AuthError('Authentication required.', 'UNAUTHORIZED');
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    throw new AuthError(
      `Role '${user.role}' is not permitted. Required: ${allowedRoles.join(' or ')}.`,
      'FORBIDDEN',
    );
  }

  return user;
}

export async function isAdmin(): Promise<boolean> {
  const user = await getServerUser();
  return user?.role === 'admin';
}

export async function setSessionCookie(
  user: User,
  upstream?: UpstreamCredentials,
): Promise<void> {
  const token = await signSessionToken(user);
  const cookieStore = await cookies();
  const isProduction = process.env.NODE_ENV === 'production';

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
    maxAge: DEFAULT_SESSION_TTL_SECONDS,
  });

  if (upstream) {
    for (const { name, value, options } of upstreamCookies(
      upstream,
      DEFAULT_SESSION_TTL_SECONDS,
      isProduction,
    )) {
      cookieStore.set(name, value, options);
    }
  }
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(UPSTREAM_ACCESS_COOKIE);
  cookieStore.delete(UPSTREAM_REFRESH_COOKIE);
}
