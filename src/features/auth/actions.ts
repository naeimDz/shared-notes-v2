'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';
import { getAuthAdapter } from '@/core/lib/auth-provider';
import { clearSessionCookie, getServerUser, setSessionCookie } from '@/core/lib/server-auth';
import { AuditActions, rateLimiter, RateLimits, recordAuditEvent } from '@/core/saas';
import { actionErr, actionOk, type ActionResult } from '@/core/types/action-result';
import type { User } from '@/core/types/auth';
import { AuthError, type AuthResult } from '@/core/types/auth-adapter';
import { signInSchema, signUpSchema, type SignInInput, type SignUpInput } from './schema';

function toActionError<T>(error: unknown, fallback: string): ActionResult<T> {
  if (error instanceof AuthError) {
    return actionErr(error.code === 'UNAVAILABLE' ? 'INTERNAL_ERROR' : 'UNAUTHORIZED', error.message);
  }
  return actionErr('INTERNAL_ERROR', fallback);
}

async function establishSession(
  result: AuthResult,
  event: typeof AuditActions.USER_LOGIN | typeof AuditActions.USER_SIGNUP,
  adapterLabel: string,
): Promise<void> {
  const { user, upstream } = result;
  await setSessionCookie(user, upstream);
  await recordAuditEvent({
    action: event,
    actorId: user.id,
    actorEmail: user.email,
    resource: 'session',
    metadata: { adapter: adapterLabel, role: user.role },
  });
  revalidatePath('/', 'layout');
}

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
    const adapter = getAuthAdapter();
    const result = await adapter.signIn(parsed.data.email, parsed.data.password);
    await establishSession(result, AuditActions.USER_LOGIN, adapter.name);
    return actionOk(result.user, 'Signed in successfully.');
  } catch (error) {
    return toActionError(error, 'Unable to sign in.');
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
    const adapter = getAuthAdapter();
    const result = await adapter.signUp(
      parsed.data.email,
      parsed.data.password,
      parsed.data.name,
    );
    await establishSession(result, AuditActions.USER_SIGNUP, adapter.name);
    return actionOk(result.user, 'Account created successfully.');
  } catch (error) {
    return toActionError(error, 'Unable to create account.');
  }
}

/**
 * Completes a browser-side provider flow (Google popup): hands the ID token to the
 * configured adapter so verification and HttpOnly session issuance remain server-owned.
 */
export async function signInWithTokenAction(
  token: string,
  refreshToken?: string,
): Promise<ActionResult<User>> {
  if (typeof token !== 'string' || token.length < 20) {
    return actionErr('VALIDATION_ERROR', 'Missing provider token.');
  }

  const adapter = getAuthAdapter();
  if (!adapter.signInWithToken) {
    return actionErr('VALIDATION_ERROR', 'The active auth provider does not support token sign-in.');
  }

  const rate = await rateLimiter.check('auth:token-exchange', RateLimits.AUTH);
  if (!rate.allowed) {
    return actionErr('RATE_LIMITED', 'Too many authentication attempts. Please try again shortly.');
  }

  try {
    const result = await adapter.signInWithToken(token, refreshToken);
    await establishSession(result, AuditActions.USER_LOGIN, adapter.name);
    return actionOk(result.user, 'Signed in with Google.');
  } catch (error) {
    return toActionError(error, 'Unable to verify Google session.');
  }
}

function sanitizeRedirectTarget(raw: FormDataEntryValue | null): string {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  return raw === '/' ? '/dashboard' : raw;
}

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
  await getAuthAdapter().signOut(user?.id);
  await clearSessionCookie();

  if (user) {
    revalidateTag(`public-notes:${user.id}`, 'max');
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
