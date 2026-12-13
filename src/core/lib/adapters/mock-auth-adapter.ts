import type { User, UserRole } from '@/core/types/auth';
import { AuthError, type AuthAdapter, type AuthResult } from '@/core/types/auth-adapter';

async function deterministicUserId(email: string): Promise<string> {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hex = Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Local development adapter: no network, no upstream credentials.
 * Select a real provider with AUTH_PROVIDER (see core/lib/auth-provider.ts).
 */
export class MockAuthAdapter implements AuthAdapter {
  readonly name = 'mock-auth-adapter';

  async signIn(email: string, password: string): Promise<AuthResult> {
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail.includes('@') || password.length < 6) {
      throw new AuthError('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const role: UserRole =
      normalizedEmail.startsWith('admin@') || normalizedEmail.includes('+admin@')
        ? 'admin'
        : 'user';

    const localPart = normalizedEmail.split('@')[0] || 'member';

    const user: User = {
      id: await deterministicUserId(normalizedEmail),
      email: normalizedEmail,
      role,
      name: localPart.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    };

    return { user };
  }

  async signUp(email: string, password: string, name?: string): Promise<AuthResult> {
    const { user } = await this.signIn(email, password);
    return { user: name && name.trim().length > 0 ? { ...user, name: name.trim() } : user };
  }

  async signOut(): Promise<void> {
    // Session cookie revocation is handled by server-auth.
  }

  hasRole(user: User | null, role: UserRole): boolean {
    return user?.role === role;
  }
}

export const mockAuthAdapter: AuthAdapter = new MockAuthAdapter();
