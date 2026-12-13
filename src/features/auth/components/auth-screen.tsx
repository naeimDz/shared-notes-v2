'use client';

import React, { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { preloadGoogleAuth, signInWithGooglePopup } from '@/core/lib/firebase-client';
import {
  authenticateFormAction,
  signInWithTokenAction,
} from '@/features/auth/actions';

export function AuthScreen({ nextPath }: { nextPath?: string }) {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  const [googlePending, setGooglePending] = useState(false);
  const [state, formAction, isPending] = useActionState(authenticateFormAction, null);

  useEffect(() => {
    void preloadGoogleAuth().catch(() => {
      // Errors surface when the user actively initiates Google Sign-In.
    });
  }, []);

  const fieldErrors = state && !state.ok ? state.error.fieldErrors : undefined;
  const formError = state && !state.ok && !fieldErrors ? state.error.message : undefined;

  const handleGoogleSignIn = async () => {
    // Launch popup before toggling React state so transient user activation stays intact.
    const popupPromise = signInWithGooglePopup();
    setGooglePending(true);
    try {
      const { idToken, refreshToken } = await popupPromise;
      const result = await signInWithTokenAction(idToken, refreshToken);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      toast.success('Signed in with Google.');
      router.push(nextPath && nextPath !== '/' ? nextPath : '/dashboard');
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Google sign-in failed.');
    } finally {
      setGooglePending(false);
    }
  };

  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {isLogin ? 'Sign in to shared-notes' : 'Create garden account'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {nextPath
              ? `Sign in to continue to ${nextPath}`
              : 'Authenticate with Firebase to manage private and public notes.'}
          </p>
        </div>

        <div className="space-y-4 rounded-lg border border-border bg-card p-6">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={googlePending || isPending}
            onPointerEnter={() => void preloadGoogleAuth().catch(() => {})}
            onClick={handleGoogleSignIn}
          >
            {googlePending ? 'Connecting to Google...' : 'Continue with Google'}
          </Button>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-card px-2 text-muted-foreground">or email</span>
            </div>
          </div>

          <form action={formAction} className="space-y-4">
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
                placeholder="you@example.com"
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

            <Button type="submit" className="w-full" disabled={isPending || googlePending}>
              {isPending ? 'Authenticating...' : isLogin ? 'Sign in' : 'Create account'}
            </Button>
          </form>
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <button
            type="button"
            onClick={() => setIsLogin((prev) => !prev)}
            className="text-foreground underline underline-offset-4 hover:text-primary"
          >
            {isLogin ? 'Create an account' : 'Sign in instead'}
          </button>
          <span>Firebase + HttpOnly HMAC</span>
        </div>
      </div>
    </main>
  );
}
