export type UserRole = 'admin' | 'user' | 'guest';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  name: string;
}

export interface SessionPayload {
  sub: string;
  email: string;
  role: UserRole;
  name: string;
  iat: number;
  exp: number;
}

export interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}
