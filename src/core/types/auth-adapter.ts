import type { User, UserRole } from './auth';

/**
 * Port contract for authentication backends.
 * Concrete adapters run on the server and return a verified User;
 * session cookie persistence is handled by the server session layer.
 */
export interface AuthAdapter {
  readonly name: string;
  signIn(email: string, password: string): Promise<User>;
  signUp(email: string, password: string, name?: string): Promise<User>;
  signOut(userId?: string): Promise<void>;
  hasRole(user: User | null, role: UserRole): boolean;
}

export type AuthErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_CREDENTIALS'
  | 'SESSION_EXPIRED';

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly code: AuthErrorCode,
  ) {
    super(message);
    this.name = 'AuthError';
  }
}
