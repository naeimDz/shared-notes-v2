import { describe, expect, it } from 'vitest';
import { MockAuthAdapter } from '@/core/lib/adapters/mock-auth-adapter';
import { AuthError, type AuthAdapter } from '@/core/types/auth-adapter';

describe('MockAuthAdapter', () => {
  const adapter: AuthAdapter = new MockAuthAdapter();

  it('assigns admin role only for explicit admin email prefixes', async () => {
    const admin = await adapter.signIn('admin@example.com', 'secret123');
    const badmintonUser = await adapter.signIn('badminton@example.com', 'secret123');

    expect(admin.user.role).toBe('admin');
    expect(badmintonUser.user.role).toBe('user');
  });

  it('produces deterministic user IDs for the same email', async () => {
    const first = await adapter.signIn('user@example.com', 'secret123');
    const second = await adapter.signIn('USER@example.com', 'secret123');

    expect(first.user.id).toBe(second.user.id);
  });

  it('issues no upstream credentials and declares no refresh capability', async () => {
    const result = await adapter.signIn('user@example.com', 'secret123');

    expect(result.upstream).toBeUndefined();
    expect(adapter.refresh).toBeUndefined();
  });

  it('throws AuthError on invalid credentials', async () => {
    await expect(adapter.signIn('invalid-email', 'secret123')).rejects.toBeInstanceOf(AuthError);
    await expect(adapter.signIn('user@example.com', '123')).rejects.toBeInstanceOf(AuthError);
  });
});
