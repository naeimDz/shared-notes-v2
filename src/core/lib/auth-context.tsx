'use client';

import React, { createContext, use, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { ActionResult } from '@/core/types/action-result';
import type { AuthState, User } from '@/core/types/auth';
import { signInAction, signOutAction, signUpAction } from '@/features/auth/actions';

export interface AuthContextActions {
  login: (email: string, password: string) => Promise<ActionResult<User>>;
  signup: (email: string, password: string, name?: string) => Promise<ActionResult<User>>;
  logout: () => Promise<ActionResult<null>>;
}

export interface AuthContextMeta {
  adapter: string;
}

export interface AuthContextValue {
  state: AuthState;
  actions: AuthContextActions;
  meta: AuthContextMeta;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser: User | null;
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(initialUser);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser]);

  const login = async (email: string, password: string): Promise<ActionResult<User>> => {
    const result = await signInAction({ email, password });
    if (result.ok) {
      setUser(result.data);
      startTransition(() => {
        router.refresh();
      });
    }
    return result;
  };

  const signup = async (
    email: string,
    password: string,
    name?: string,
  ): Promise<ActionResult<User>> => {
    const result = await signUpAction({ email, password, name });
    if (result.ok) {
      setUser(result.data);
      startTransition(() => {
        router.refresh();
      });
    }
    return result;
  };

  const logout = async (): Promise<ActionResult<null>> => {
    const result = await signOutAction();
    if (result.ok) {
      setUser(null);
      startTransition(() => {
        router.push('/');
        router.refresh();
      });
    }
    return result;
  };

  const value: AuthContextValue = {
    state: {
      user,
      isLoading: isPending,
      isAuthenticated: user !== null,
    },
    actions: { login, signup, logout },
    meta: { adapter: 'signed-httponly-cookie' },
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const context = use(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return {
    ...context.state,
    ...context.actions,
    meta: context.meta,
  };
}
