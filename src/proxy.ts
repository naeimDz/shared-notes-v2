import { NextResponse, type NextRequest } from 'next/server';
import { getAuthAdapter, providerNeedsUpstream } from '@/core/lib/auth-provider';
import { DEFAULT_SESSION_TTL_SECONDS, SESSION_COOKIE_NAME, verifySessionToken } from '@/core/lib/session';
import {
  UPSTREAM_ACCESS_COOKIE,
  UPSTREAM_REFRESH_COOKIE,
  upstreamCookies,
} from '@/core/lib/upstream-cookies';
import type { UserRole } from '@/core/types/auth';

const PROTECTED_ROUTES: ReadonlyArray<{ prefix: string; roles: readonly UserRole[] }> = [
  { prefix: '/admin', roles: ['admin'] },
  { prefix: '/dashboard', roles: ['admin', 'user'] },
  { prefix: '/smartsearch', roles: ['admin', 'user'] },
  { prefix: '/settings', roles: ['admin', 'user'] },
  { prefix: '/profile', roles: ['admin', 'user'] },
];

function redirectToLogin(request: NextRequest, pathname: string, clearCookies: string[]) {
  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', pathname);
  const response = NextResponse.redirect(loginUrl);
  for (const name of clearCookies) {
    response.cookies.delete(name);
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const matched = PROTECTED_ROUTES.find((route) => pathname.startsWith(route.prefix));

  if (!matched) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = await verifySessionToken(token);

  if (!user) {
    return redirectToLogin(request, pathname, token ? [SESSION_COOKIE_NAME] : []);
  }

  if (!matched.roles.includes(user.role)) {
    return NextResponse.redirect(new URL('/?error=unauthorized', request.url));
  }

  // Providers that issue upstream credentials (Firebase ID token) need them kept fresh.
  // Refreshing here is the only place that can both set cookies and forward the new
  // value to the Server Components rendered for this same request.
  if (providerNeedsUpstream() && !request.cookies.get(UPSTREAM_ACCESS_COOKIE)?.value) {
    const refreshToken = request.cookies.get(UPSTREAM_REFRESH_COOKIE)?.value;
    const refreshed = refreshToken ? await getAuthAdapter().refresh?.(refreshToken) : null;

    if (!refreshed) {
      return redirectToLogin(request, pathname, [
        SESSION_COOKIE_NAME,
        UPSTREAM_ACCESS_COOKIE,
        UPSTREAM_REFRESH_COOKIE,
      ]);
    }

    const descriptors = upstreamCookies(
      refreshed,
      DEFAULT_SESSION_TTL_SECONDS,
      process.env.NODE_ENV === 'production',
    );

    for (const { name, value } of descriptors) {
      request.cookies.set(name, value);
    }
    const response = NextResponse.next({ request });
    for (const { name, value, options } of descriptors) {
      response.cookies.set(name, value, options);
    }
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/dashboard/:path*',
    '/smartsearch/:path*',
    '/settings/:path*',
    '/profile/:path*',
  ],
};
