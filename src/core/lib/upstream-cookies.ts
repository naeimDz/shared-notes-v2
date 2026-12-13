import type { UpstreamCredentials } from '@/core/types/auth-adapter';

export const UPSTREAM_ACCESS_COOKIE = 'upstream_at';
export const UPSTREAM_REFRESH_COOKIE = 'upstream_rt';

/** Refresh slightly early so a request never races the provider's expiry. */
const EXPIRY_SAFETY_MARGIN_SECONDS = 120;

export interface CookieDescriptor {
  name: string;
  value: string;
  options: {
    httpOnly: true;
    sameSite: 'lax';
    secure: boolean;
    path: '/';
    maxAge: number;
  };
}

/**
 * Pure mapping from provider credentials to cookie descriptors. Shared by server
 * actions (cookies() store) and the proxy (response cookies) so both write identical
 * attributes, and unit-testable without Next.js runtime.
 */
export function upstreamCookies(
  upstream: UpstreamCredentials,
  sessionTtlSeconds: number,
  isProduction: boolean,
): CookieDescriptor[] {
  const base = { httpOnly: true, sameSite: 'lax', secure: isProduction, path: '/' } as const;
  const descriptors: CookieDescriptor[] = [
    {
      name: UPSTREAM_ACCESS_COOKIE,
      value: upstream.accessToken,
      options: {
        ...base,
        maxAge: Math.max(60, upstream.expiresInSeconds - EXPIRY_SAFETY_MARGIN_SECONDS),
      },
    },
  ];

  if (upstream.refreshToken) {
    descriptors.push({
      name: UPSTREAM_REFRESH_COOKIE,
      value: upstream.refreshToken,
      options: { ...base, maxAge: sessionTtlSeconds },
    });
  }

  return descriptors;
}
