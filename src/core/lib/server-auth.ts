import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { User, UserRole } from '@/core/types/auth';
import { AuthError } from '@/core/types/auth-adapter';
import {
  DEFAULT_SESSION_TTL_SECONDS,
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
} from './session';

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
 * Page-level Server Component guard.
 * Redirects unauthenticated or unauthorized visitors before rendering.
 */
export async function requirePageUser(...allowedRoles: UserRole[]): Promise<User> {
  const user = await getServerUser();

  if (!user) {
    redirect('/');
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

export async function setSessionCookie(user: User): Promise<void> {
  const token = await signSessionToken(user);
  const cookieStore = await cookies();

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DEFAULT_SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
