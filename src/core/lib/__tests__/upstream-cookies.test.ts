import { describe, expect, it } from 'vitest';
import {
  UPSTREAM_ACCESS_COOKIE,
  UPSTREAM_REFRESH_COOKIE,
  upstreamCookies,
} from '@/core/lib/upstream-cookies';

describe('upstreamCookies', () => {
  it('applies expiry safety margin and HttpOnly attributes', () => {
    const cookies = upstreamCookies(
      {
        accessToken: 'id-token-abc',
        refreshToken: 'refresh-token-xyz',
        expiresInSeconds: 3600,
      },
      60 * 60 * 24 * 7,
      true,
    );

    expect(cookies).toHaveLength(2);
    expect(cookies[0]).toEqual({
      name: UPSTREAM_ACCESS_COOKIE,
      value: 'id-token-abc',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        path: '/',
        maxAge: 3480,
      },
    });
    expect(cookies[1]).toEqual({
      name: UPSTREAM_REFRESH_COOKIE,
      value: 'refresh-token-xyz',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        path: '/',
        maxAge: 604800,
      },
    });
  });

  it('clamps short-lived access tokens to at least 60 seconds and omits refresh cookie when absent', () => {
    const cookies = upstreamCookies(
      {
        accessToken: 'short-token',
        expiresInSeconds: 90,
      },
      3600,
      false,
    );

    expect(cookies).toHaveLength(1);
    expect(cookies[0]!.options.maxAge).toBe(60);
    expect(cookies[0]!.options.secure).toBe(false);
  });
});
