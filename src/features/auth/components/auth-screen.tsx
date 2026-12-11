'use client';

import React, { useActionState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authenticateFormAction } from '@/features/auth/actions';

export function AuthScreen({ nextPath }: { nextPath?: string }) {
  const [isLogin, setIsLogin] = React.useState(true);
  const [state, formAction, isPending] = useActionState(authenticateFormAction, null);

  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;
  const formError = state && !state.ok && !fieldErrors ? state.error.message : undefined;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {isLogin ? 'Sign in to workspace' : 'Create workspace account'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {nextPath
              ? `Sign in to continue to ${nextPath}`
              : isLogin
                ? 'Demo accounts: admin@example.com or user@example.com'
                : 'Enter an email and password (6+ characters) to start a session.'}
          </p>
        </div>

        <form
          action={formAction}
          className="space-y-4 rounded-lg border border-border bg-card p-6"
        >
          <input type="hidden" name="mode" value={isLogin ? 'signin' : 'signup'} />
          {nextPath && <input type="hidden" name="nextPath" value={nextPath} />}

          {formError && (
            <p
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-foreground"
            >
              {formError}
            </p>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@example.com"
              aria-invalid={Boolean(fieldErrors?.email)}
              className={fieldErrors?.email ? 'border-destructive' : ''}
            />
            {fieldErrors?.email?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.email[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              required
              minLength={6}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              placeholder="Minimum 6 characters"
              aria-invalid={Boolean(fieldErrors?.password)}
              className={fieldErrors?.password ? 'border-destructive' : ''}
            />
            {fieldErrors?.password?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.password[0]}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Authenticating...' : isLogin ? 'Sign in' : 'Create account'}
          </Button>
        </form>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => setIsLogin((prev) => !prev)}
            className="text-foreground underline underline-offset-4 hover:text-primary"
          >
            {isLogin ? 'Create an account' : 'Sign in instead'}
          </button>
          <span>HttpOnly HMAC session</span>
        </div>
      </div>
    </div>
  );
}
