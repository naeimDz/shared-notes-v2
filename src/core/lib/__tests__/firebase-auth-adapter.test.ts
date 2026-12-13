import { describe, expect, it, vi } from 'vitest';
import { FirebaseAuthAdapter } from '@/core/lib/adapters/firebase/firebase-auth-adapter';
import { CircuitBreaker } from '@/core/saas/graceful-degradation';
import { AuthError, isAuthOutage } from '@/core/types/auth-adapter';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('FirebaseAuthAdapter', () => {
  it('signs in with email/password and returns User + UpstreamCredentials', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        localId: 'uid-123',
        email: 'member@example.com',
        displayName: 'Nadia Benali',
        idToken: 'id-tok-1',
        refreshToken: 'ref-tok-1',
        expiresIn: '3600',
      }),
    );

    const adapter = new FirebaseAuthAdapter({ apiKey: 'test-key', fetchImpl: fetchMock });
    const result = await adapter.signIn('  Member@Example.com ', 'secret123');

    expect(result.user).toEqual({
      id: 'uid-123',
      email: 'member@example.com',
      role: 'user',
      name: 'Nadia Benali',
    });
    expect(result.upstream).toEqual({
      accessToken: 'id-tok-1',
      refreshToken: 'ref-tok-1',
      expiresInSeconds: 3600,
    });

    const [calledUrl, init] = fetchMock.mock.calls[0]!;
    expect(String(calledUrl)).toContain('accounts:signInWithPassword?key=test-key');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      email: 'member@example.com',
      returnSecureToken: true,
    });
  });

  it('derives admin role for admin@ emails and uses explicit display name on signUp', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        localId: 'uid-admin',
        email: 'admin@example.com',
        idToken: 'id-tok-admin',
        refreshToken: 'ref-tok-admin',
        expiresIn: '1800',
      }),
    );

    const adapter = new FirebaseAuthAdapter({ apiKey: 'test-key', fetchImpl: fetchMock });
    const result = await adapter.signUp('admin@example.com', 'secret123', 'Platform Lead');

    expect(result.user.role).toBe('admin');
    expect(result.user.name).toBe('Platform Lead');
    expect(result.upstream?.expiresInSeconds).toBe(1800);
  });

  it('verifies client-minted ID tokens via accounts:lookup', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse({
        users: [
          {
            localId: 'uid-google',
            email: 'amina.ziani@example.com',
            displayName: 'Amina Ziani',
          },
        ],
      }),
    );

    const adapter = new FirebaseAuthAdapter({ apiKey: 'test-key', fetchImpl: fetchMock });
    const result = await adapter.signInWithToken('google-id-token', 'google-refresh');

    expect(result.user.id).toBe('uid-google');
    expect(result.user.name).toBe('Amina Ziani');
    expect(result.upstream).toEqual({
      accessToken: 'google-id-token',
      refreshToken: 'google-refresh',
      expiresInSeconds: 3600,
    });
  });

  it('refreshes tokens via Secure Token API and returns null for revoked refresh tokens', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          id_token: 'fresh-id-tok',
          refresh_token: 'fresh-ref-tok',
          expires_in: '3600',
        }),
      )
      .mockResolvedValueOnce(jsonResponse({ error: { message: 'TOKEN_EXPIRED' } }, 400));

    const adapter = new FirebaseAuthAdapter({ apiKey: 'test-key', fetchImpl: fetchMock });

    const refreshed = await adapter.refresh('old-ref-tok');
    expect(refreshed).toEqual({
      accessToken: 'fresh-id-tok',
      refreshToken: 'fresh-ref-tok',
      expiresInSeconds: 3600,
    });

    const revoked = await adapter.refresh('revoked-ref-tok');
    expect(revoked).toBeNull();
  });

  it('does NOT retry or trip the circuit breaker on 400 credential errors', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      resetTimeoutMs: 30_000,
      isFailure: isAuthOutage,
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(() =>
        Promise.resolve(jsonResponse({ error: { message: 'INVALID_LOGIN_CREDENTIALS' } }, 400)),
      );

    const adapter = new FirebaseAuthAdapter({ apiKey: 'test-key', fetchImpl: fetchMock, breaker });

    for (let i = 0; i < 4; i++) {
      await expect(adapter.signIn('a@b.com', 'wrong')).rejects.toThrow(AuthError);
    }

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(breaker.getState()).toBe('closed');
  });

  it('retries and trips circuit breaker on upstream 503 outages', async () => {
    const breaker = new CircuitBreaker({
      failureThreshold: 1,
      resetTimeoutMs: 30_000,
      isFailure: isAuthOutage,
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(() =>
        Promise.resolve(jsonResponse({ error: { message: 'SERVICE_UNAVAILABLE' } }, 503)),
      );

    const adapter = new FirebaseAuthAdapter({ apiKey: 'test-key', fetchImpl: fetchMock, breaker });

    await expect(adapter.signIn('a@b.com', 'secret123')).rejects.toMatchObject({
      code: 'UNAVAILABLE',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(breaker.getState()).toBe('open');
  });
});
