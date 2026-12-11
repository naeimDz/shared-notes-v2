'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { authAdapter } from '@/core/lib/adapters/mock-auth-adapter';
import { clearSessionCookie, getServerUser, setSessionCookie } from '@/core/lib/server-auth';
import { AuditActions, rateLimiter, RateLimits, recordAuditEvent } from '@/core/saas';
import { actionErr, actionOk, type ActionResult } from '@/core/types/action-result';
import type { User } from '@/core/types/auth';
import { AuthError } from '@/core/types/auth-adapter';
import { signInSchema, signUpSchema, type SignInInput, type SignUpInput } from './schema';

export async function signInAction(input: SignInInput): Promise<ActionResult<User>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      'VALIDATION_ERROR',
      'Invalid sign-in input.',
      parsed.error.flatten().fieldErrors,
    );
  }

  const rate = await rateLimiter.check(`auth:${parsed.data.email.toLowerCase()}`, RateLimits.AUTH);
  if (!rate.allowed) {
    return actionErr('RATE_LIMITED', 'Too many authentication attempts. Please try again shortly.');
  }

  try {
    const user = await authAdapter.signIn(parsed.data.email, parsed.data.password);
    await setSessionCookie(user);
    await recordAuditEvent({
      action: AuditActions.USER_LOGIN,
      actorId: user.id,
      actorEmail: user.email,
      resource: 'session',
      metadata: { adapter: authAdapter.name, role: user.role },
    });
    revalidatePath('/', 'layout');
    return actionOk(user, 'Signed in successfully.');
  } catch (error) {
    if (error instanceof AuthError) {
      return actionErr('UNAUTHORIZED', error.message);
    }
    return actionErr('INTERNAL_ERROR', 'Unable to sign in.');
  }
}

export async function signUpAction(input: SignUpInput): Promise<ActionResult<User>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return actionErr(
      'VALIDATION_ERROR',
      'Invalid registration input.',
      parsed.error.flatten().fieldErrors,
    );
  }

  const rate = await rateLimiter.check(`auth:${parsed.data.email.toLowerCase()}`, RateLimits.AUTH);
  if (!rate.allowed) {
    return actionErr('RATE_LIMITED', 'Too many registration attempts. Please try again shortly.');
  }

  try {
    const user = await authAdapter.signUp(
      parsed.data.email,
      parsed.data.password,
      parsed.data.name,
    );
    await setSessionCookie(user);
    await recordAuditEvent({
      action: AuditActions.USER_SIGNUP,
      actorId: user.id,
      actorEmail: user.email,
      resource: 'session',
      metadata: { adapter: authAdapter.name, role: user.role },
    });
    revalidatePath('/', 'layout');
    return actionOk(user, 'Account created successfully.');
  } catch (error) {
    if (error instanceof AuthError) {
      return actionErr('UNAUTHORIZED', error.message);
    }
    return actionErr('INTERNAL_ERROR', 'Unable to create account.');
  }
}

function sanitizeRedirectTarget(raw: FormDataEntryValue | null): string {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/';
  }
  return raw;
}

/**
 * Progressive-enhancement form handler consumed by React 19 useActionState.
 * Keeps Zod validation strictly on the server so 0 bytes of schema logic enter the client bundle.
 */
export async function authenticateFormAction(
  _prevState: ActionResult<User> | null,
  formData: FormData,
): Promise<ActionResult<User>> {
  const mode = formData.get('mode') === 'signup' ? 'signup' : 'signin';
  const email = String(formData.get('email') ?? '');
  const password = String(formData.get('password') ?? '');
  const nextTarget = sanitizeRedirectTarget(formData.get('nextPath'));

  const result =
    mode === 'signup'
      ? await signUpAction({ email, password })
      : await signInAction({ email, password });

  if (!result.ok) {
    return result;
  }

  redirect(nextTarget);
}

export async function signOutAction(): Promise<ActionResult<null>> {
  const user = await getServerUser();
  await authAdapter.signOut(user?.id);
  await clearSessionCookie();

  if (user) {
    await recordAuditEvent({
      action: AuditActions.USER_LOGOUT,
      actorId: user.id,
      actorEmail: user.email,
      resource: 'session',
    });
  }

  revalidatePath('/', 'layout');
  return actionOk(null, 'Signed out.');
}
