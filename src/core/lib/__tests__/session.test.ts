import { describe, expect, it } from 'vitest';
import { signSessionToken, verifySessionToken } from '@/core/lib/session';
import type { User } from '@/core/types/auth';

const TEST_SECRET = 'test-secret-with-at-least-32-characters-long';

const sampleUser: User = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'admin@example.com',
  role: 'admin',
  name: 'Admin User',
};

describe('HMAC Session Tokens', () => {
  it('signs and verifies a valid session token', async () => {
    const token = await signSessionToken(sampleUser, {
      secret: TEST_SECRET,
      nowSeconds: 1_000,
      ttlSeconds: 300,
    });

    const verified = await verifySessionToken(token, {
      secret: TEST_SECRET,
      nowSeconds: 1_100,
    });

    expect(verified).toEqual(sampleUser);
  });

  it('rejects a token with a tampered payload', async () => {
    const token = await signSessionToken(
      { ...sampleUser, role: 'user' },
      { secret: TEST_SECRET, nowSeconds: 1_000 },
    );

    const [, sig] = token.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({
        sub: sampleUser.id,
        email: sampleUser.email,
        role: 'admin',
        name: 'Attacker',
        iat: 1_000,
        exp: 9_999_999,
      }),
    ).toString('base64url');

    const verified = await verifySessionToken(`${forgedPayload}.${sig}`, {
      secret: TEST_SECRET,
      nowSeconds: 1_100,
    });

    expect(verified).toBeNull();
  });

  it('rejects expired tokens', async () => {
    const token = await signSessionToken(sampleUser, {
      secret: TEST_SECRET,
      nowSeconds: 1_000,
      ttlSeconds: 60,
    });

    const verified = await verifySessionToken(token, {
      secret: TEST_SECRET,
      nowSeconds: 1_061,
    });

    expect(verified).toBeNull();
  });

  it('rejects malformed tokens without throwing', async () => {
    expect(await verifySessionToken(undefined, { secret: TEST_SECRET })).toBeNull();
    expect(await verifySessionToken('not-a-valid-token', { secret: TEST_SECRET })).toBeNull();
    expect(await verifySessionToken('a.b.c', { secret: TEST_SECRET })).toBeNull();
  });
});
