import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/core/lib/session';
import type { UserRole } from '@/core/types/auth';

const PROTECTED_ROUTES: ReadonlyArray<{ prefix: string; roles: readonly UserRole[] }> = [
  { prefix: '/admin', roles: ['admin'] },
  { prefix: '/dashboard', roles: ['admin', 'user'] },
  { prefix: '/settings', roles: ['admin', 'user'] },
  { prefix: '/profile', roles: ['admin', 'user'] },
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const matched = PROTECTED_ROUTES.find((route) => pathname.startsWith(route.prefix));

  if (!matched) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = await verifySessionToken(token);

  if (!user) {
    const loginUrl = new URL('/', request.url);
    loginUrl.searchParams.set('next', pathname);
    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(SESSION_COOKIE_NAME);
    }
    return response;
  }

  if (!matched.roles.includes(user.role)) {
    return NextResponse.redirect(new URL('/?error=unauthorized', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/dashboard/:path*',
    '/settings/:path*',
    '/profile/:path*',
  ],
};
