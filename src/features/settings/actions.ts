'use server';

import { revalidatePath } from 'next/cache';
import { clearSessionCookie, requireRole, setSessionCookie } from '@/core/lib/server-auth';
import { AuditActions, rateLimiter, RateLimits, recordAuditEvent } from '@/core/saas';
import { actionErr, actionOk, type ActionResult } from '@/core/types/action-result';
import { AuthError } from '@/core/types/auth-adapter';
import { updateProfileSchema } from './schema';

export async function updateProfile(
  formData: FormData,
): Promise<ActionResult<{ name: string; bio: string }>> {
  let user;
  try {
    user = await requireRole('admin', 'user');
  } catch (error) {
    if (error instanceof AuthError) {
      return actionErr(error.code === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED', error.message);
    }
    return actionErr('UNAUTHORIZED', 'Authentication required.');
  }

  const rate = await rateLimiter.check(`settings:profile:${user.id}`, RateLimits.MUTATION);
  if (!rate.allowed) {
    return actionErr('RATE_LIMITED', 'Too many profile updates. Please wait a moment.');
  }

  const parsed = updateProfileSchema.safeParse({
    name: formData.get('name'),
    bio: formData.get('bio') ?? '',
  });

  if (!parsed.success) {
    return actionErr(
      'VALIDATION_ERROR',
      'Please check the form fields.',
      parsed.error.flatten().fieldErrors,
    );
  }

  await setSessionCookie({ ...user, name: parsed.data.name });

  await recordAuditEvent({
    action: AuditActions.PROFILE_UPDATED,
    actorId: user.id,
    actorEmail: user.email,
    resource: 'profile',
    metadata: { updatedFields: ['name', 'bio'] },
  });

  revalidatePath('/settings');
  revalidatePath('/profile');
  revalidatePath('/', 'layout');

  return actionOk(parsed.data, 'Profile updated successfully.');
}

export async function deleteAccount(): Promise<ActionResult<null>> {
  let user;
  try {
    user = await requireRole('admin', 'user');
  } catch (error) {
    if (error instanceof AuthError) {
      return actionErr(error.code === 'FORBIDDEN' ? 'FORBIDDEN' : 'UNAUTHORIZED', error.message);
    }
    return actionErr('UNAUTHORIZED', 'Authentication required.');
  }

  await recordAuditEvent({
    action: AuditActions.ACCOUNT_DELETED,
    actorId: user.id,
    actorEmail: user.email,
    resource: 'account',
  });

  await clearSessionCookie();
  revalidatePath('/', 'layout');

  return actionOk(null, 'Account session terminated (demo mode).');
}
